/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: initDatabase.gs
 *  Desc: Setup otomatis struktur Google Sheets (9 tab + header)
 *        Jalankan fungsi ini SEKALI melalui menu Google Sheets
 *        sebelum men-deploy Web App.
 * ============================================================
 */

/**
 * Menambahkan menu "Smart-PMS ⚙️" ke menu bar Google Sheets.
 * Dipanggil otomatis saat Spreadsheet dibuka.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Smart-PMS ⚙️')
    .addItem('🗄️ Setup Database (Jalankan Pertama Kali)', 'initializeDatabase')
    .addSeparator()
    .addItem('🔄 Reset & Bangun Ulang Database', 'resetAndRebuildDatabase')
    .addSeparator()
    .addItem('👤 Buat Akun Owner Demo', 'seedInitialData')
    .addToUi();
}

// ============================================================
// DEFINISI SCHEMA — 9 TAB SESUAI PRD
// ============================================================
var DB_SCHEMA = [
  {
    name: 'tb_user',
    headers: ['id_user', 'nama_lengkap', 'username_email', 'password_hash', 'role', 'id_properti']
  },
  {
    name: 'tb_properti',
    headers: ['id_properti', 'nama_properti', 'alamat_properti', 'tipe_kos', 'fasilitas']
  },
  {
    name: 'tb_kamar',
    headers: ['id_kamar', 'id_properti', 'nomor_kamar', 'tipe_kamar', 'harga_per_bulan', 'status_kamar']
  },
  {
    name: 'tb_penyewa',
    headers: ['id_penyewa', 'id_kamar', 'nama_lengkap', 'no_whatsapp', 'status_aktif']
  },
  {
    name: 'tb_sewa',
    headers: ['id_sewa', 'id_penyewa', 'tanggal_masuk', 'tanggal_keluar', 'tanggal_jatuh_tempo', 'deposit_awal']
  },
  {
    name: 'tb_transaksi',
    headers: ['id_transaksi', 'id_properti', 'tanggal_transaksi', 'kategori', 'deskripsi', 'jumlah_rp', 'kategori_detail']
  },
  {
    name: 'tb_perbaikan',
    headers: ['id_perbaikan', 'id_kamar', 'tanggal_mulai', 'deskripsi_kerusakan', 'biaya_akhir_rp', 'status_perbaikan', 'tanggal_selesai']
  },
  {
    name: 'tb_komplain',
    headers: ['id_komplain', 'id_penyewa', 'tanggal_komplain', 'deskripsi_masalah', 'status_penanganan']
  },
  {
    name: 'tb_audit_log',
    headers: ['id_log', 'timestamp', 'id_user_pelaksana', 'aktivitas_detail']
  }
];

// ============================================================
// FUNGSI UTAMA
// ============================================================

/**
 * Setup database: membuat tab yang belum ada, tidak menghapus data yang sudah ada.
 * AMAN dijalankan berulang kali.
 */
function initializeDatabase() {
  var ui = SpreadsheetApp.getUi();
  try {
    var ss = getSpreadsheet();
    var created = [];
    var skipped = [];

    DB_SCHEMA.forEach(function (tableDef) {
      var sheet = ss.getSheetByName(tableDef.name);
      if (!sheet) {
        sheet = ss.insertSheet(tableDef.name);
        _writeHeader(sheet, tableDef.headers);
        _styleHeader(sheet, tableDef.headers.length);
        created.push(tableDef.name);
      } else {
        skipped.push(tableDef.name);
      }
    });

    var msg = '✅ Setup Database Selesai!\n\n';
    if (created.length > 0) msg += '📋 Tab baru dibuat: ' + created.join(', ') + '\n';
    if (skipped.length > 0) msg += '⏭️  Tab sudah ada (dilewati): ' + skipped.join(', ') + '\n';
    msg += '\nLangkah selanjutnya:\n';
    msg += '1. Jalankan "Buat Akun Owner Demo" dari menu Smart-PMS ⚙️\n';
    msg += '2. Deploy sebagai Web App di Apps Script\n';
    msg += '3. Masukkan URL Web App ke panel Integrasi di aplikasi React';

    ui.alert('Smart-PMS: Setup Database', msg, ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('❌ Error Setup Database', e.message + '\n\nPastikan SPREADSHEET_ID di Helpers.gs sudah benar.', ui.ButtonSet.OK);
  }
}

/**
 * Reset & bangun ulang database: HAPUS semua tab lama, buat 9 tab baru.
 * ⚠️ SEMUA DATA AKAN HILANG! Gunakan hanya untuk testing.
 */
function resetAndRebuildDatabase() {
  var ui = SpreadsheetApp.getUi();
  var confirm = ui.alert(
    '⚠️ PERINGATAN: Reset Database',
    'Tindakan ini akan MENGHAPUS SEMUA DATA di 9 tab Smart-PMS dan membuatnya ulang dari awal.\n\nApakah Anda yakin?',
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  try {
    var ss = getSpreadsheet();
    var sheetNames = DB_SCHEMA.map(function(t) { return t.name; });

    // Hapus tab lama jika ada
    sheetNames.forEach(function (name) {
      var sheet = ss.getSheetByName(name);
      if (sheet) ss.deleteSheet(sheet);
    });

    // Buat tab baru
    DB_SCHEMA.forEach(function (tableDef) {
      var sheet = ss.insertSheet(tableDef.name);
      _writeHeader(sheet, tableDef.headers);
      _styleHeader(sheet, tableDef.headers.length);
    });

    ui.alert('✅ Database berhasil di-reset!', '9 tab baru telah dibuat. Jalankan "Buat Akun Owner Demo" sebelum login.', ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('❌ Error Reset', e.message, ui.ButtonSet.OK);
  }
}

/**
 * Membuat 1 akun Owner demo untuk pertama kali login.
 * Password default: pms123
 */
function seedInitialData() {
  var ui = SpreadsheetApp.getUi();
  try {
    // Cek apakah sudah ada user
    var existingUsers = getSheetData(CONFIG.SHEETS.USER);
    if (existingUsers.length > 0) {
      var cont = ui.alert(
        'ℹ️ Data sudah ada',
        'Sudah ada ' + existingUsers.length + ' user terdaftar. Ingin menambahkan akun Owner demo baru?',
        ui.ButtonSet.YES_NO
      );
      if (cont !== ui.Button.YES) return;
    }

    var ownerEmail = Session.getActiveUser().getEmail();
    if (!ownerEmail) ownerEmail = 'owner@smartpms.id';

    // Cek duplikat email
    var existingEmail = findRow(CONFIG.SHEETS.USER, 'username_email', ownerEmail);
    if (existingEmail) {
      ui.alert('ℹ️ Info', 'Akun dengan email ' + ownerEmail + ' sudah terdaftar.', ui.ButtonSet.OK);
      return;
    }

    appendRow(CONFIG.SHEETS.USER, {
      id_user:         generateId('USR'),
      nama_lengkap:    'Owner (Admin)',
      username_email:  ownerEmail,
      password_hash:   hashPassword('pms123'),
      role:            CONFIG.ROLES.OWNER,
      id_properti:     ''
    });

    ui.alert(
      '✅ Akun Owner Berhasil Dibuat!',
      'Email    : ' + ownerEmail + '\nPassword : pms123\n\nSilakan login ke aplikasi menggunakan kredensial di atas.\n⚠️ Ganti password setelah login pertama.',
      ui.ButtonSet.OK
    );
  } catch (e) {
    ui.alert('❌ Error', e.message, ui.ButtonSet.OK);
  }
}

// ============================================================
// INTERNAL HELPERS
// ============================================================

/**
 * Menulis baris header ke sheet.
 */
function _writeHeader(sheet, headers) {
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
}

/**
 * Memberi style (bold, warna bg, freeze row) pada baris header.
 */
function _styleHeader(sheet, numCols) {
  var headerRange = sheet.getRange(1, 1, 1, numCols);
  headerRange
    .setBackground('#1e293b')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  sheet.setFrozenRows(1);
  sheet.setColumnWidths(1, numCols, 160);
}
