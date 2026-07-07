/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: API_Auth.gs
 *  Desc: Autentikasi — Login, Logout, Manajemen User
 * ============================================================
 */

/**
 * Login dengan username_email dan password.
 * Mengembalikan session token yang disimpan di CacheService (2 jam).
 *
 * @param {Object} payload — { username_email, password }
 * @return {Object} successResponse dengan data { token, id_user, nama_lengkap, role, id_properti }
 */
function handleLogin(payload) {
  var email    = (payload.username_email || '').trim().toLowerCase();
  var password = (payload.password       || '').trim();

  if (!email || !password) {
    return errorResponse('Email dan password wajib diisi.');
  }

  // Cari user berdasarkan email
  var userRow = findRow(CONFIG.SHEETS.USER, 'username_email', email);
  if (!userRow) {
    return errorResponse('Email tidak terdaftar dalam sistem. Hubungi Owner untuk membuat akun.');
  }

  var user = userRow.data;

  // Verifikasi password
  var hashedInput = hashPassword(password);
  if (hashedInput !== user.password_hash) {
    writeAuditLog(user.id_user, 'LOGIN GAGAL: Password salah untuk email ' + email);
    return errorResponse('Password salah. Silakan coba kembali.');
  }

  // Generate dan simpan session token
  var token = Utilities.getUuid();
  saveSession(token, user.id_user);

  // Ambil nama properti jika staff
  var nama_properti = '';
  if (user.id_properti) {
    nama_properti = getNamaProperti(user.id_properti);
  }

  writeAuditLog(user.id_user, 'LOGIN BERHASIL: ' + user.nama_lengkap + ' (' + user.role + ')');

  return successResponse({
    token:         token,
    id_user:       user.id_user,
    nama_lengkap:  user.nama_lengkap,
    role:          user.role,
    id_properti:   user.id_properti || '',
    nama_properti: nama_properti
  }, 'Login berhasil! Selamat datang, ' + user.nama_lengkap + '.');
}

/**
 * Logout — menghapus session token dari CacheService.
 *
 * @param {string} token — session token
 */
function handleLogout(token) {
  if (token) {
    var id_user = getSession(token);
    deleteSession(token);
    if (id_user) {
      writeAuditLog(id_user, 'LOGOUT');
    }
  }
  return successResponse(null, 'Logout berhasil.');
}

/**
 * Mendapatkan daftar semua user (hanya Owner yang bisa memanggil ini).
 * Kolom password_hash tidak dikembalikan ke client.
 */
function handleGetAllUsers() {
  var users = getSheetData(CONFIG.SHEETS.USER);
  // Hapus password_hash dari response
  return successResponse(
    users.map(function (u) {
      return {
        id_user:        u.id_user,
        nama_lengkap:   u.nama_lengkap,
        username_email: u.username_email,
        role:           u.role,
        id_properti:    u.id_properti || ''
      };
    })
  );
}

/**
 * Membuat atau memperbarui user.
 * Jika payload.id_user ada dan ditemukan → update. Jika tidak → create baru.
 *
 * @param {Object} payload — { id_user?, nama_lengkap, username_email, password?, role, id_properti }
 * @param {Object} currentUser — user yang melakukan aksi (untuk audit log)
 */
function handleSaveUser(payload, currentUser) {
  var email = (payload.username_email || '').trim().toLowerCase();
  if (!email) return errorResponse('Email wajib diisi.');
  if (!payload.nama_lengkap) return errorResponse('Nama lengkap wajib diisi.');
  if (!payload.role) return errorResponse('Role wajib diisi.');

  var existingRow = payload.id_user ? findRow(CONFIG.SHEETS.USER, 'id_user', payload.id_user) : null;

  if (existingRow) {
    // UPDATE user yang ada
    var updates = {
      nama_lengkap:   payload.nama_lengkap,
      username_email: email,
      role:           payload.role,
      id_properti:    payload.id_properti || ''
    };
    // Hanya update password jika disediakan
    if (payload.password && payload.password.trim() !== '') {
      updates.password_hash = hashPassword(payload.password.trim());
    }
    updateRowCells(CONFIG.SHEETS.USER, existingRow.rowIndex, updates);
    writeAuditLog(currentUser.id_user, 'UPDATE USER: ' + email + ' (role: ' + payload.role + ')');
    return successResponse({ id_user: payload.id_user }, 'Data user berhasil diperbarui.');
  } else {
    // CREATE user baru — email harus unik
    var dupCheck = findRow(CONFIG.SHEETS.USER, 'username_email', email);
    if (dupCheck) return errorResponse('Email ' + email + ' sudah terdaftar. Gunakan email lain.');
    if (!payload.password || payload.password.trim() === '') {
      return errorResponse('Password wajib diisi untuk user baru.');
    }

    var newId = generateId('USR');
    appendRow(CONFIG.SHEETS.USER, {
      id_user:         newId,
      nama_lengkap:    payload.nama_lengkap,
      username_email:  email,
      password_hash:   hashPassword(payload.password.trim()),
      role:            payload.role,
      id_properti:     payload.id_properti || ''
    });
    writeAuditLog(currentUser.id_user, 'BUAT USER BARU: ' + email + ' (role: ' + payload.role + ')');
    return successResponse({ id_user: newId }, 'User ' + payload.nama_lengkap + ' berhasil dibuat.');
  }
}

/**
 * Menghapus user berdasarkan id_user.
 * Tidak bisa menghapus diri sendiri.
 *
 * @param {string} id_user
 * @param {Object} currentUser
 */
function handleToggleUserStatus(id_user, currentUser) {
  if (id_user === currentUser.id_user) {
    return errorResponse('Anda tidak dapat menonaktifkan akun Anda sendiri.');
  }

  var userRow = findRow(CONFIG.SHEETS.USER, 'id_user', id_user);
  if (!userRow) return errorResponse('User tidak ditemukan.');

  // Hapus user (soft delete: hapus dari sheet)
  // Untuk simplisitas PRD-lite, kita hapus baris langsung
  var sheet = getSheet(CONFIG.SHEETS.USER);
  sheet.deleteRow(userRow.rowIndex);

  writeAuditLog(currentUser.id_user, 'HAPUS USER: ' + userRow.data.username_email);
  return successResponse(null, 'Akun ' + userRow.data.nama_lengkap + ' berhasil dihapus.');
}
