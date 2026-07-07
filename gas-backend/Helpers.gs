/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: Helpers.gs
 *  Desc: Konfigurasi global, utilitas baca/tulis sheet, session
 *  Versi: 1.0.0
 * ============================================================
 *
 *  ⚠️  WAJIB: Ganti SPREADSHEET_ID di bawah dengan ID Spreadsheet Anda
 *      sebelum melakukan Deploy sebagai Web App.
 *      ID dapat ditemukan di URL spreadsheet:
 *      https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID]/edit
 * ============================================================
 */

// ============================================================
// KONFIGURASI UTAMA — WAJIB DIISI
// ============================================================

var CONFIG = {
  SPREADSHEET_ID: 'GANTI_DENGAN_ID_SPREADSHEET_ANDA', // <<< GANTI INI
  APP_NAME:       'Smart-PMS Super-Lite',
  ORG_NAME:       'Property Management System',
  VERSION:        '1.0.0',
  TIMEZONE:       'Asia/Jakarta',
  WA_PROVIDER:    'fonnte',   // 'fonnte' | 'wablas' | 'watzap'
  WA_API_URL:     'https://api.fonnte.com/send',
  WA_API_TOKEN:   'GANTI_DENGAN_TOKEN_WA_ANDA', // <<< GANTI INI

  SHEETS: {
    USER:      'tb_user',
    PROPERTI:  'tb_properti',
    KAMAR:     'tb_kamar',
    PENYEWA:   'tb_penyewa',
    SEWA:      'tb_sewa',
    TRANSAKSI: 'tb_transaksi',
    PERBAIKAN: 'tb_perbaikan',
    KOMPLAIN:  'tb_komplain',
    AUDIT:     'tb_audit_log'
  },

  ROLES: {
    OWNER: 'owner',
    STAFF: 'staff'
  },

  STATUS_KAMAR: {
    KOSONG:   'Kosong',
    TERPAKAI: 'Terpakai',
    RUSAK:    'Rusak'
  },

  STATUS_PENYEWA: {
    AKTIF:  'Aktif',
    MANTAN: 'Mantan'
  },

  STATUS_PERBAIKAN: {
    PROSES:  'Proses',
    SELESAI: 'Selesai'
  },

  STATUS_KOMPLAIN: {
    PENDING: 'Pending',
    SELESAI: 'Selesai'
  },

  KATEGORI_TRANSAKSI: {
    PEMASUKAN:   'Pemasukan',
    PENGELUARAN: 'Pengeluaran'
  }
};

// ============================================================
// SPREADSHEET ACCESS
// ============================================================

/**
 * Mendapatkan instance Spreadsheet.
 */
function getSpreadsheet() {
  try {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  } catch (e) {
    throw new Error(
      'Gagal membuka Spreadsheet. Pastikan SPREADSHEET_ID sudah benar dan Anda memiliki akses ke file tersebut. Error: ' + e.message
    );
  }
}

/**
 * Mendapatkan Sheet berdasarkan nama.
 * @param {string} sheetName — nama tab sheet
 */
function getSheet(sheetName) {
  var ss    = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet tidak ditemukan: ' + sheetName + '. Pastikan Anda sudah menjalankan initializeDatabase().');
  return sheet;
}

// ============================================================
// DATA READ UTILITIES
// ============================================================

/**
 * Membaca semua data dari sheet dan mengembalikan sebagai array of objects.
 * Key berasal dari nama kolom di baris header pertama.
 * Tanggal dikonversi ke format yyyy-MM-dd (ISO-like).
 * Baris kosong di-skip.
 * @param {string} sheetName
 * @return {Array<Object>}
 */
function getSheetData(sheetName) {
  var sheet = getSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return []; // Hanya header atau kosong

  var headers = values[0];
  var data = [];

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var obj = {};
    var hasContent = false;
    for (var j = 0; j < headers.length; j++) {
      var val = row[j];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, CONFIG.TIMEZONE, 'yyyy-MM-dd');
      }
      obj[headers[j]] = val;
      if (val !== '') hasContent = true;
    }
    if (hasContent) data.push(obj);
  }
  return data;
}

/**
 * Mencari satu baris di sheet berdasarkan nilai kolom tertentu.
 * @param {string} sheetName
 * @param {string} keyColumn — nama kolom pencarian
 * @param {string|number} keyValue — nilai yang dicari
 * @return {{rowIndex: number, data: Object}|null}
 *   rowIndex adalah 1-based (sudah memperhitungkan baris header).
 */
function findRow(sheetName, keyColumn, keyValue) {
  var sheet = getSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return null;

  var headers = values[0];
  var colIdx  = headers.indexOf(keyColumn);
  if (colIdx === -1) throw new Error('Kolom tidak ditemukan: ' + keyColumn + ' di sheet ' + sheetName);

  for (var i = 1; i < values.length; i++) {
    if (String(values[i][colIdx]).trim() === String(keyValue).trim()) {
      var obj = {};
      headers.forEach(function (h, j) {
        var v = values[i][j];
        obj[h] = (v instanceof Date) ? Utilities.formatDate(v, CONFIG.TIMEZONE, 'yyyy-MM-dd') : v;
      });
      return { rowIndex: i + 1, data: obj }; // i+1 karena sheet 1-based
    }
  }
  return null;
}

/**
 * Mencari semua baris berdasarkan nilai kolom tertentu.
 * @return {Array<{rowIndex: number, data: Object}>}
 */
function findRows(sheetName, keyColumn, keyValue) {
  var sheet = getSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  var headers = values[0];
  var colIdx  = headers.indexOf(keyColumn);
  if (colIdx === -1) throw new Error('Kolom tidak ditemukan: ' + keyColumn);

  var results = [];
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][colIdx]).trim() === String(keyValue).trim()) {
      var obj = {};
      headers.forEach(function (h, j) {
        var v = values[i][j];
        obj[h] = (v instanceof Date) ? Utilities.formatDate(v, CONFIG.TIMEZONE, 'yyyy-MM-dd') : v;
      });
      results.push({ rowIndex: i + 1, data: obj });
    }
  }
  return results;
}

// ============================================================
// DATA WRITE UTILITIES
// ============================================================

/**
 * Menambahkan satu baris baru ke sheet berdasarkan object (key = nama kolom header).
 * Kolom yang tidak ada dalam object akan diisi kosong.
 * @param {string} sheetName
 * @param {Object} obj — data yang akan ditambahkan
 */
function appendRow(sheetName, obj) {
  var sheet   = getSheet(sheetName);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var row     = headers.map(function (h) {
    var key = String(h).trim();
    return obj[key] !== undefined ? obj[key] : '';
  });
  sheet.appendRow(row);
}

/**
 * Memperbarui nilai satu sel berdasarkan rowIndex (1-based) dan nama kolom.
 * @param {string} sheetName
 * @param {number} rowIndex — baris sheet (1-based, sudah termasuk header)
 * @param {string} columnName
 * @param {*}      value
 */
function updateCell(sheetName, rowIndex, columnName, value) {
  var sheet   = getSheet(sheetName);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var colIdx  = headers.indexOf(columnName);
  if (colIdx === -1) throw new Error('Kolom tidak ditemukan: ' + columnName);
  sheet.getRange(rowIndex, colIdx + 1).setValue(value);
}

/**
 * Memperbarui beberapa nilai sekaligus pada satu baris.
 * @param {string} sheetName
 * @param {number} rowIndex
 * @param {Object} updates — { columnName: value, ... }
 */
function updateRowCells(sheetName, rowIndex, updates) {
  var sheet   = getSheet(sheetName);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  Object.keys(updates).forEach(function (col) {
    var colIdx = headers.indexOf(col);
    if (colIdx !== -1) {
      sheet.getRange(rowIndex, colIdx + 1).setValue(updates[col]);
    }
  });
}

// ============================================================
// ID & DATE GENERATORS
// ============================================================

/**
 * Membuat ID unik dengan format PREFIX-YYYYMMDD-XXXX.
 * Contoh: USR-20260705-4521
 */
function generateId(prefix) {
  var now     = new Date();
  var dateStr = Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyyMMdd');
  var random  = Math.floor(Math.random() * 9000) + 1000;
  return prefix + '-' + dateStr + '-' + random;
}

/**
 * Format Date ke string tanggal lokal Indonesia (dd/MM/yyyy).
 */
function formatDateLocal(date) {
  if (!date) return '-';
  var d = (date instanceof Date) ? date : new Date(date);
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'dd/MM/yyyy');
}

/**
 * Mendapatkan tanggal hari ini sebagai string yyyy-MM-dd.
 */
function todayStr() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Menambahkan sejumlah hari ke sebuah tanggal, return yyyy-MM-dd.
 * @param {string|Date} dateInput
 * @param {number} days
 */
function addDays(dateInput, days) {
  var d = (dateInput instanceof Date) ? dateInput : new Date(dateInput);
  d.setDate(d.getDate() + days);
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Menghitung selisih hari antara dua tanggal.
 * @return {number} — positif jika date2 > date1
 */
function daysBetween(date1Str, date2Str) {
  var d1 = new Date(date1Str);
  var d2 = new Date(date2Str);
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

// ============================================================
// PASSWORD HASHING
// ============================================================

/**
 * Hash password menggunakan SHA-256.
 * @param {string} password — password plaintext
 * @return {string} — hash hex string
 */
function hashPassword(password) {
  var rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password);
  var hex = '';
  for (var i = 0; i < rawHash.length; i++) {
    var b = rawHash[i] < 0 ? rawHash[i] + 256 : rawHash[i];
    var h = b.toString(16);
    hex += (h.length === 1 ? '0' : '') + h;
  }
  return hex;
}

// ============================================================
// SESSION MANAGEMENT (CacheService)
// ============================================================

/**
 * Menyimpan session token ke CacheService (TTL 7200 detik = 2 jam).
 * @param {string} token
 * @param {string} id_user
 */
function saveSession(token, id_user) {
  CacheService.getScriptCache().put('sess_' + token, id_user, 7200);
}

/**
 * Mengambil id_user dari session token.
 * @return {string|null}
 */
function getSession(token) {
  return token ? CacheService.getScriptCache().get('sess_' + token) : null;
}

/**
 * Menghapus session token.
 */
function deleteSession(token) {
  if (token) CacheService.getScriptCache().remove('sess_' + token);
}

/**
 * Mendapatkan data user aktif berdasarkan id_user.
 * @param {string} id_user
 * @return {Object} — { id_user, nama_lengkap, role, id_properti }
 */
function getUserById(id_user) {
  var userRow = findRow(CONFIG.SHEETS.USER, 'id_user', id_user);
  if (!userRow) throw new Error('User tidak ditemukan: ' + id_user);
  return userRow.data;
}

/**
 * Memvalidasi session token dan mengembalikan data user.
 * Melempar Error jika token invalid/expired.
 */
function requireAuth(token) {
  var id_user = getSession(token);
  if (!id_user) throw new Error('Sesi tidak valid atau sudah kedaluwarsa. Silakan login kembali.');
  return getUserById(id_user);
}

/**
 * Memvalidasi role user.
 * Melempar Error jika role tidak diizinkan.
 */
function requireRole(userRole, allowedRoles) {
  if (allowedRoles.indexOf(userRole) === -1) {
    throw new Error('Akses ditolak. Fitur ini hanya tersedia untuk: ' + allowedRoles.join(', '));
  }
}

// ============================================================
// AUDIT LOG
// ============================================================

/**
 * Menulis satu baris ke tb_audit_log.
 * @param {string} id_user_pelaksana
 * @param {string} aktivitas_detail
 */
function writeAuditLog(id_user_pelaksana, aktivitas_detail) {
  try {
    appendRow(CONFIG.SHEETS.AUDIT, {
      id_log:            generateId('LOG'),
      timestamp:         todayStr(),
      id_user_pelaksana: id_user_pelaksana,
      aktivitas_detail:  aktivitas_detail
    });
  } catch (e) {
    // Jangan biarkan gagal audit log menghentikan operasi utama
    Logger.log('Audit log error: ' + e.message);
  }
}

// ============================================================
// RESPONSE HELPERS
// ============================================================

/**
 * Format respons sukses standar untuk REST API (doGet/doPost).
 */
function successResponse(data, message) {
  return { success: true, data: data || null, message: message || 'Berhasil' };
}

/**
 * Format respons error standar untuk REST API.
 */
function errorResponse(message) {
  return { success: false, data: null, error: String(message) };
}

/**
 * Mengeluarkan objek sebagai JSON response (untuk doGet/doPost).
 */
function jsonOutput(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================
// LOCK SERVICE WRAPPER
// ============================================================

/**
 * Menjalankan fungsi di dalam Script Lock (mencegah race condition).
 * @param {Function} fn
 * @param {number}   timeoutMs — default 10000 ms
 */
function withLock(fn, timeoutMs) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(timeoutMs || 10000);
    return fn();
  } finally {
    lock.releaseLock();
  }
}

// ============================================================
// PROPERTI HELPERS
// ============================================================

/**
 * Mendapatkan nama properti berdasarkan ID.
 * @return {string}
 */
function getNamaProperti(id_properti) {
  var found = findRow(CONFIG.SHEETS.PROPERTI, 'id_properti', id_properti);
  return found ? found.data.nama_properti : id_properti;
}

/**
 * Mendapatkan nomor kamar berdasarkan ID kamar.
 * @return {string}
 */
function getNomorKamar(id_kamar) {
  var found = findRow(CONFIG.SHEETS.KAMAR, 'id_kamar', id_kamar);
  return found ? found.data.nomor_kamar : id_kamar;
}

/**
 * Format angka ke format Rupiah.
 * @param {number} angka
 * @return {string}
 */
function formatRupiah(angka) {
  return 'Rp ' + Number(angka || 0).toLocaleString('id-ID');
}
