/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: API_WhatsApp.gs
 *  Desc: Integrasi WhatsApp Gateway & Time-Driven Trigger
 * ============================================================
 *
 *  Provider default: Fonnte (https://fonnte.com)
 *  Ganti WA_API_URL dan WA_API_TOKEN di Helpers.gs untuk
 *  menyesuaikan dengan provider lain (Wablas, Watzap, dll).
 *
 *  SETUP TRIGGER OTOMATIS:
 *    Jalankan fungsi createDailyTrigger() sekali dari Apps Script Editor
 *    untuk membuat trigger harian yang mengirim pengingat jatuh tempo.
 * ============================================================
 */

// ============================================================
// FUNGSI PENGIRIMAN UTAMA
// ============================================================

/**
 * Mengirim pesan WhatsApp ke nomor tertentu via API Gateway.
 * Nomor harus dalam format internasional tanpa '+' (628xx...).
 *
 * @param {string} no_wa     — nomor WA tujuan, contoh: '628123456789'
 * @param {string} pesan     — teks pesan (bisa mengandung *bold*)
 * @return {boolean}         — true jika berhasil
 */
function sendWhatsApp(no_wa, pesan) {
  if (!no_wa || !pesan) return false;
  if (!CONFIG.WA_API_TOKEN || CONFIG.WA_API_TOKEN === 'GANTI_DENGAN_TOKEN_WA_ANDA') {
    Logger.log('⚠️ WA API Token belum diisi di Helpers.gs. Pesan tidak dikirim.');
    return false;
  }

  var payload = {
    target:  String(no_wa).replace(/[^0-9]/g, ''), // bersihkan non-numerik
    message: pesan,
    delay:   '2',      // delay antar pesan (detik) - opsi Fonnte
    typing:  'true'    // simulasi mengetik (Fonnte)
  };

  var options = {
    method:  'POST',
    headers: { 'Authorization': CONFIG.WA_API_TOKEN },
    payload: JSON.stringify(payload),
    contentType: 'application/json',
    muteHttpExceptions: true
  };

  try {
    var response = UrlFetchApp.fetch(CONFIG.WA_API_URL, options);
    var resCode  = response.getResponseCode();
    var resBody  = response.getContentText();
    Logger.log('WA [' + no_wa + '] HTTP ' + resCode + ': ' + resBody);
    return resCode === 200;
  } catch (e) {
    Logger.log('WA Error [' + no_wa + ']: ' + e.message);
    return false;
  }
}

// ============================================================
// TEMPLATE PESAN DINAMIS
// ============================================================

/**
 * Template: Selamat Datang & Kuitansi Digital (saat Check-In).
 */
function sendWelcomeMessage(nama_penyewa, nama_properti, nomor_kamar, tanggal_masuk, jumlah_bayar) {
  // Cari no_wa penyewa dari nama
  var penyewaList = getSheetData(CONFIG.SHEETS.PENYEWA);
  var penyewa = penyewaList.filter(function(p) {
    return p.nama_lengkap === nama_penyewa && p.status_aktif === 'Aktif';
  })[0];

  if (!penyewa || !penyewa.no_whatsapp) {
    Logger.log('sendWelcomeMessage: Penyewa tidak ditemukan atau tidak ada nomor WA — ' + nama_penyewa);
    return false;
  }

  var pesan =
    '🏠 *Selamat Datang di ' + nama_properti + '!*\n\n' +
    'Halo *' + nama_penyewa + '*,\n\n' +
    'Pembayaran pertama sebesar *' + formatRupiah(jumlah_bayar) + '* (Sewa + Deposit) telah kami terima. ' +
    'Anda resmi menempati *Kamar ' + nomor_kamar + '* mulai tanggal *' + formatDateLocal(tanggal_masuk) + '*.\n\n' +
    'Semoga betah dan nyaman ya! 😊\n\n' +
    '_Smart-PMS Super-Lite_';

  return sendWhatsApp(penyewa.no_whatsapp, pesan);
}

/**
 * Template: Komplain Berhasil Diselesaikan.
 */
function sendKomplainResolvedMessage(nama_penyewa, deskripsi_masalah, no_wa) {
  var pesan =
    '✅ *Komplain Anda Telah Diselesaikan*\n\n' +
    'Halo *' + nama_penyewa + '*,\n\n' +
    'Kami ingin mengabarkan bahwa laporan komplain Anda mengenai:\n' +
    '*"' + deskripsi_masalah + '"*\n\n' +
    'telah selesai kami tangani. Mohon maaf atas ketidaknyamanannya.\n\n' +
    'Jika masih ada masalah, silakan laporkan kembali kepada kami. 🙏\n\n' +
    '_Smart-PMS Super-Lite_';

  return sendWhatsApp(no_wa, pesan);
}

/**
 * Template: Pengingat Jatuh Tempo (H-3, H-1, H-0).
 */
function sendReminderMessage(nama_penyewa, nama_properti, nomor_kamar, tgl_jatuh_tempo, harga_kamar, no_wa, hariSisa) {
  var labelHari = '';
  if      (hariSisa === 3)  labelHari = '3 hari lagi';
  else if (hariSisa === 1)  labelHari = 'besok';
  else if (hariSisa === 0)  labelHari = 'HARI INI';
  else                      labelHari = hariSisa + ' hari lagi';

  var emoji = hariSisa === 0 ? '🔴' : (hariSisa <= 1 ? '🟡' : '🟢');

  var pesan =
    emoji + ' *Pengingat Jatuh Tempo Sewa*\n\n' +
    'Halo *' + nama_penyewa + '*,\n\n' +
    'Masa sewa *Kamar ' + nomor_kamar + '* di *' + nama_properti + '* akan jatuh tempo ' +
    '*' + labelHari + '* pada tanggal *' + formatDateLocal(tgl_jatuh_tempo) + '*.\n\n' +
    'Mohon siapkan pembayaran sebesar *' + formatRupiah(harga_kamar) + '*.\n\n' +
    'Terima kasih atas kepercayaan Anda. 🙏\n\n' +
    '_Smart-PMS Super-Lite_';

  return sendWhatsApp(no_wa, pesan);
}

// ============================================================
// TIME-DRIVEN TRIGGER: PENGINGAT JATUH TEMPO OTOMATIS
// ============================================================

/**
 * Fungsi utama trigger harian.
 * Scan semua kontrak sewa aktif dan kirim pesan pada H-3, H-1, dan H-0.
 *
 * Jadwal: Dijalankan otomatis antara jam 08:00–09:00 pagi setiap hari
 * (diatur via fungsi createDailyTrigger() di bawah).
 */
function triggerPengingatJatuhTempo() {
  Logger.log('=== Mulai Trigger Pengingat Jatuh Tempo: ' + new Date() + ' ===');

  var today = todayStr();
  var allSewa    = getSheetData(CONFIG.SHEETS.SEWA);
  var allPenyewa = getSheetData(CONFIG.SHEETS.PENYEWA);
  var allKamar   = getSheetData(CONFIG.SHEETS.KAMAR);
  var allProperti= getSheetData(CONFIG.SHEETS.PROPERTI);

  // Buat lookup maps
  var penyewaMap  = {};
  var kamarMap    = {};
  var propertiMap = {};
  allPenyewa.forEach(function(p)  { penyewaMap[p.id_penyewa]   = p; });
  allKamar.forEach(function(k)    { kamarMap[k.id_kamar]        = k; });
  allProperti.forEach(function(p) { propertiMap[p.id_properti]  = p; });

  var totalKirim  = 0;
  var targetHari  = [3, 1, 0]; // H-3, H-1, H-0

  allSewa.forEach(function(sewa) {
    // Lewati sewa yang sudah check-out
    if (sewa.tanggal_keluar) return;

    var hariSisa = daysBetween(today, sewa.tanggal_jatuh_tempo);
    if (targetHari.indexOf(hariSisa) === -1) return;

    var penyewa = penyewaMap[sewa.id_penyewa];
    if (!penyewa || penyewa.status_aktif !== 'Aktif' || !penyewa.no_whatsapp) return;

    var kamar   = kamarMap[penyewa.id_kamar];
    if (!kamar) return;

    var properti = propertiMap[kamar.id_properti];
    var namaProperti = properti ? properti.nama_properti : 'Properti';

    var ok = sendReminderMessage(
      penyewa.nama_lengkap,
      namaProperti,
      kamar.nomor_kamar,
      sewa.tanggal_jatuh_tempo,
      kamar.harga_per_bulan,
      penyewa.no_whatsapp,
      hariSisa
    );

    if (ok) {
      Logger.log('✅ Pengingat H-' + hariSisa + ' terkirim ke ' + penyewa.nama_lengkap + ' (' + penyewa.no_whatsapp + ')');
      totalKirim++;
    } else {
      Logger.log('❌ Gagal kirim ke ' + penyewa.nama_lengkap + ' (' + penyewa.no_whatsapp + ')');
    }
  });

  Logger.log('=== Selesai. Total pesan terkirim: ' + totalKirim + ' ===');
}

// ============================================================
// SETUP TRIGGER
// ============================================================

/**
 * Membuat Time-Driven Trigger harian untuk triggerPengingatJatuhTempo().
 * Jalankan fungsi ini SEKALI SAJA dari Apps Script Editor (bukan dari aplikasi).
 * Trigger akan otomatis berjalan setiap hari antara jam 08:00–09:00.
 */
function createDailyTrigger() {
  // Hapus trigger lama yang mungkin sudah ada (hindari duplikat)
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (t.getHandlerFunction() === 'triggerPengingatJatuhTempo') {
      ScriptApp.deleteTrigger(t);
    }
  });

  // Buat trigger baru
  ScriptApp.newTrigger('triggerPengingatJatuhTempo')
    .timeBased()
    .everyDays(1)
    .atHour(8) // Jam 08:00 WIB
    .create();

  Logger.log('✅ Daily trigger berhasil dibuat. Pengingat akan dikirim setiap hari jam 08:00.');
  SpreadsheetApp.getUi().alert(
    '✅ Trigger Berhasil Dibuat',
    'Pengingat jatuh tempo akan otomatis terkirim setiap hari antara jam 08:00–09:00.\n\nPastikan WA_API_TOKEN sudah diisi di Helpers.gs.',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

/**
 * Menghapus semua trigger Smart-PMS.
 */
function deleteAllTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (t.getHandlerFunction() === 'triggerPengingatJatuhTempo') {
      ScriptApp.deleteTrigger(t);
    }
  });
  Logger.log('Semua trigger Smart-PMS telah dihapus.');
}
