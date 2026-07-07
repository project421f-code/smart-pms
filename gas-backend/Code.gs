/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: Code.gs
 *  Desc: Entry point Web App — doGet() & doPost() dengan routing
 * ============================================================
 *
 *  ARSITEKTUR API:
 *  - GET  ?action=ping          → health check
 *  - GET  ?action=loadAll       → single-trip load semua data (requires token)
 *  - POST { action, payload, token } → semua operasi tulis data
 *
 *  Kelebihan single-trip GET:
 *  - Satu HTTP call = ambil semua 9 tabel → latency minimal
 *  - POST dengan Script Lock → mencegah race condition
 * ============================================================
 */

/**
 * Entry point GET — dipanggil saat URL Web App diakses (browser atau fetch).
 */
function doGet(e) {
  var action = (e && e.parameter) ? (e.parameter.action || '') : '';

  // Health check — digunakan oleh React app untuk test koneksi
  if (action === 'ping') {
    return jsonOutput({ success: true, message: 'PONG! Smart-PMS Super-Lite online dan siap digunakan.' });
  }

  // Single-trip loader — ambil semua data sekaligus setelah login
  if (action === 'loadAll') {
    var token = (e && e.parameter) ? e.parameter.token : null;
    try {
      var currentUser = requireAuth(token);
      var allData = loadAllData(currentUser);
      return jsonOutput(successResponse(allData));
    } catch (err) {
      return jsonOutput(errorResponse(err.message));
    }
  }

  // Default: tampilkan pesan informatif (bukan halaman HTML)
  return jsonOutput({
    success: true,
    message: 'Smart-PMS Super-Lite API v' + CONFIG.VERSION + ' siap.',
    docs: 'Gunakan parameter ?action=ping untuk health check, atau POST dengan payload JSON untuk operasi data.'
  });
}

/**
 * Memuat semua data relational dalam satu fungsi (single-trip).
 * Staff hanya melihat data propertinya sendiri.
 */
function loadAllData(currentUser) {
  var isOwner = currentUser.role === CONFIG.ROLES.OWNER;
  var id_prop = currentUser.id_properti || null;

  // Ambil semua data dari 9 sheet
  var allUsers      = isOwner ? getSheetData(CONFIG.SHEETS.USER) : [];
  var allProperti   = getSheetData(CONFIG.SHEETS.PROPERTI);
  var allKamar      = getSheetData(CONFIG.SHEETS.KAMAR);
  var allPenyewa    = getSheetData(CONFIG.SHEETS.PENYEWA);
  var allSewa       = getSheetData(CONFIG.SHEETS.SEWA);
  var allTransaksi  = getSheetData(CONFIG.SHEETS.TRANSAKSI);
  var allPerbaikan  = getSheetData(CONFIG.SHEETS.PERBAIKAN);
  var allKomplain   = getSheetData(CONFIG.SHEETS.KOMPLAIN);
  var allAuditLogs  = isOwner ? getSheetData(CONFIG.SHEETS.AUDIT) : [];

  // Filter data berdasarkan role (Staff hanya bisa lihat propertinya)
  if (!isOwner && id_prop) {
    allProperti  = allProperti.filter(function(p) { return p.id_properti === id_prop; });
    allKamar     = allKamar.filter(function(k)    { return k.id_properti === id_prop; });
    var kamarIds = allKamar.map(function(k) { return k.id_kamar; });
    allPenyewa   = allPenyewa.filter(function(p)  { return kamarIds.indexOf(p.id_kamar) !== -1; });
    var penyewaIds = allPenyewa.map(function(p) { return p.id_penyewa; });
    allSewa      = allSewa.filter(function(s)     { return penyewaIds.indexOf(s.id_penyewa) !== -1; });
    allTransaksi = allTransaksi.filter(function(t){ return t.id_properti === id_prop; });
    allPerbaikan = allPerbaikan.filter(function(r){ return kamarIds.indexOf(r.id_kamar) !== -1; });
    allKomplain  = allKomplain.filter(function(c) { return penyewaIds.indexOf(c.id_penyewa) !== -1; });
  }

  return {
    currentUser:   { id_user: currentUser.id_user, nama_lengkap: currentUser.nama_lengkap, role: currentUser.role, id_properti: currentUser.id_properti || '' },
    users:         allUsers,
    propertiList:  allProperti,
    kamarList:     allKamar,
    penyewaList:   allPenyewa,
    sewaList:      allSewa,
    transaksiList: allTransaksi,
    perbaikanList: allPerbaikan,
    komplainList:  allKomplain,
    auditLogs:     allAuditLogs
  };
}

/**
 * Entry point POST — semua operasi tulis data.
 * Menggunakan Script Lock untuk mencegah race condition.
 */
function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return jsonOutput(errorResponse('Payload POST kosong atau tidak valid.'));
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (lockErr) {
    return jsonOutput(errorResponse('Server sedang memproses permintaan lain. Silakan coba beberapa saat lagi.'));
  }

  try {
    var body     = JSON.parse(e.postData.contents);
    var action   = body.action   || '';
    var payload  = body.payload  || {};
    var token    = body.token    || null;

    // Auth: semua endpoint POST memerlukan token KECUALI login
    var currentUser = null;
    if (action !== 'login') {
      currentUser = requireAuth(token);
    }

    var result;

    switch (action) {
      // ── AUTH ──────────────────────────────────────────────
      case 'login':
        result = handleLogin(payload);
        break;
      case 'logout':
        result = handleLogout(token);
        break;

      // ── USER MANAGEMENT ───────────────────────────────────
      case 'getAllUsers':
        requireRole(currentUser.role, [CONFIG.ROLES.OWNER]);
        result = handleGetAllUsers();
        break;
      case 'saveUser':
        requireRole(currentUser.role, [CONFIG.ROLES.OWNER]);
        result = handleSaveUser(payload, currentUser);
        break;
      case 'toggleUserStatus':
        requireRole(currentUser.role, [CONFIG.ROLES.OWNER]);
        result = handleToggleUserStatus(payload.id_user, currentUser);
        break;

      // ── PROPERTI & KAMAR ──────────────────────────────────
      case 'addProperty':
      case 'saveProperti':
        requireRole(currentUser.role, [CONFIG.ROLES.OWNER]);
        result = handleSaveProperti(payload, currentUser);
        break;
      case 'generateKamar':
        requireRole(currentUser.role, [CONFIG.ROLES.OWNER]);
        result = handleGenerateKamar(payload, currentUser);
        break;
      case 'updateKamar':
        requireRole(currentUser.role, [CONFIG.ROLES.OWNER]);
        result = handleUpdateKamar(payload, currentUser);
        break;

      // ── SEWA (CHECK-IN & CHECK-OUT) ───────────────────────
      case 'checkIn':
        result = handleCheckIn(payload, currentUser);
        break;
      case 'checkOut':
        result = handleCheckOut(payload, currentUser);
        break;

      // ── KEUANGAN ──────────────────────────────────────────
      case 'saveTransaksi':
        result = handleSaveTransaksi(payload, currentUser);
        break;
      case 'getDashboardStats':
        result = handleGetDashboardStats(payload.id_properti, currentUser);
        break;

      // ── FASILITAS ─────────────────────────────────────────
      case 'initRepair':
        result = handleInitRepair(payload, currentUser);
        break;
      case 'completeRepair':
        result = handleCompleteRepair(payload, currentUser);
        break;
      case 'saveKomplain':
        result = handleSaveKomplain(payload, currentUser);
        break;
      case 'completeKomplain':
        result = handleCompleteKomplain(payload, currentUser);
        break;

      default:
        result = errorResponse('Action tidak dikenal: ' + action);
    }

    return jsonOutput(result);

  } catch (err) {
    Logger.log('doPost error [' + (body && body.action) + ']: ' + err.message + '\n' + err.stack);
    return jsonOutput(errorResponse(err.message));
  } finally {
    lock.releaseLock();
  }
}
