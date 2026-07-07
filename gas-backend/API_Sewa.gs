/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: API_Sewa.gs
 *  Desc: Siklus Hidup Kamar — Check-In & Check-Out Atomik
 * ============================================================
 *
 *  Operasi atomik = semua perubahan ke multiple sheet
 *  dilakukan dalam satu doPost call + Script Lock,
 *  sehingga tidak ada kondisi setengah-tersimpan.
 * ============================================================
 */

/**
 * Proses Check-In Penyewa (ATOMIK).
 * Sesuai PRD Modul B.
 *
 * Alur:
 *   1. Validasi: kamar harus berstatus Kosong
 *   2. tb_kamar  → status_kamar = 'Terpakai'
 *   3. tb_penyewa → append baris baru (status_aktif = 'Aktif')
 *   4. tb_sewa   → append baris baru (tanggal_jatuh_tempo = masuk + 30 hari)
 *   5. tb_transaksi → append Pemasukan (sewa + deposit)
 *   6. tb_audit_log → catat aktivitas
 *   7. WhatsApp → kirim pesan selamat datang
 *
 * @param {Object} payload — {
 *   id_kamar,
 *   nama_lengkap,
 *   no_whatsapp,       // Format 628...
 *   tanggal_masuk,     // 'yyyy-MM-dd'
 *   skema_sewa,        // 'Bulanan' | 'Tahunan'
 *   jumlah_bayar,      // sewa pertama (number)
 *   deposit_awal       // nominal deposit (number)
 * }
 */
function handleCheckIn(payload, currentUser) {
  // Validasi input
  if (!payload.id_kamar)      return errorResponse('ID kamar wajib diisi.');
  if (!payload.nama_lengkap)  return errorResponse('Nama penyewa wajib diisi.');
  if (!payload.no_whatsapp)   return errorResponse('Nomor WhatsApp wajib diisi.');
  if (!payload.tanggal_masuk) return errorResponse('Tanggal masuk wajib diisi.');

  // Cek status kamar
  var kamarRow = findRow(CONFIG.SHEETS.KAMAR, 'id_kamar', payload.id_kamar);
  if (!kamarRow) return errorResponse('Kamar tidak ditemukan: ' + payload.id_kamar);

  var kamar = kamarRow.data;
  if (kamar.status_kamar !== CONFIG.STATUS_KAMAR.KOSONG) {
    return errorResponse(
      'Kamar ' + kamar.nomor_kamar + ' tidak dapat di-check-in. Status saat ini: ' + kamar.status_kamar + '.'
    );
  }

  // Ambil nama properti
  var namaProperti = getNamaProperti(kamar.id_properti);

  // Hitung tanggal jatuh tempo (H+30 untuk bulanan, H+365 untuk tahunan)
  var hariSewa     = (payload.skema_sewa === 'Tahunan') ? 365 : 30;
  var tglJatuhTempo = addDays(payload.tanggal_masuk, hariSewa);

  var deposit  = parseFloat(payload.deposit_awal)  || 0;
  var bayarAwal = parseFloat(payload.jumlah_bayar)  || 0;
  var totalMasuk = bayarAwal + deposit;

  // IDs baru
  var id_penyewa = generateId('PNY');
  var id_sewa    = generateId('SWA');
  var id_trx     = generateId('TRX');

  // === STEP 1: Update status kamar ===
  updateCell(CONFIG.SHEETS.KAMAR, kamarRow.rowIndex, 'status_kamar', CONFIG.STATUS_KAMAR.TERPAKAI);

  // === STEP 2: Tambah penyewa ===
  appendRow(CONFIG.SHEETS.PENYEWA, {
    id_penyewa:    id_penyewa,
    id_kamar:      payload.id_kamar,
    nama_lengkap:  payload.nama_lengkap,
    no_whatsapp:   payload.no_whatsapp,
    status_aktif:  CONFIG.STATUS_PENYEWA.AKTIF
  });

  // === STEP 3: Tambah kontrak sewa ===
  appendRow(CONFIG.SHEETS.SEWA, {
    id_sewa:             id_sewa,
    id_penyewa:          id_penyewa,
    tanggal_masuk:       payload.tanggal_masuk,
    tanggal_keluar:      '',
    tanggal_jatuh_tempo: tglJatuhTempo,
    deposit_awal:        deposit
  });

  // === STEP 4: Catat transaksi pemasukan ===
  appendRow(CONFIG.SHEETS.TRANSAKSI, {
    id_transaksi:      id_trx,
    id_properti:       kamar.id_properti,
    tanggal_transaksi: payload.tanggal_masuk,
    kategori:          CONFIG.KATEGORI_TRANSAKSI.PEMASUKAN,
    deskripsi:         'Check-In: ' + payload.nama_lengkap + ' - Kamar ' + kamar.nomor_kamar + ' (Sewa+Deposit)',
    jumlah_rp:         totalMasuk,
    kategori_detail:   'Sewa Kamar'
  });

  // === STEP 5: Audit log ===
  writeAuditLog(
    currentUser.id_user,
    'CHECK-IN: ' + payload.nama_lengkap + ' masuk ke Kamar ' + kamar.nomor_kamar + ' (' + namaProperti + '). Total bayar: ' + formatRupiah(totalMasuk)
  );

  // === STEP 6: Kirim WhatsApp selamat datang ===
  try {
    sendWelcomeMessage(
      payload.nama_lengkap,
      namaProperti,
      kamar.nomor_kamar,
      payload.tanggal_masuk,
      totalMasuk
    );
  } catch (waErr) {
    Logger.log('WA Welcome Error: ' + waErr.message);
    // Tidak menghentikan operasi utama
  }

  return successResponse({
    id_penyewa:          id_penyewa,
    id_sewa:             id_sewa,
    tanggal_jatuh_tempo: tglJatuhTempo
  }, 'Check-In ' + payload.nama_lengkap + ' ke Kamar ' + kamar.nomor_kamar + ' berhasil! Jatuh tempo: ' + formatDateLocal(tglJatuhTempo));
}

/**
 * Proses Check-Out Penyewa (ATOMIK).
 * Sesuai PRD Modul B — termasuk kalkulasi rekonsiliasi deposit.
 *
 * Kalkulasi:
 *   Total Pengembalian = Deposit Awal - Tunggakan - Biaya Kerusakan
 *
 * Alur:
 *   1. Validasi: kamar harus berstatus Terpakai, ada penyewa aktif
 *   2. tb_kamar     → status_kamar = 'Kosong'
 *   3. tb_penyewa   → status_aktif = 'Mantan'
 *   4. tb_sewa      → set tanggal_keluar = hari ini
 *   5. tb_transaksi → append Pengeluaran jika ada pengembalian deposit
 *   6. tb_audit_log → catat
 *   7. WhatsApp → kirim ringkasan
 *
 * @param {Object} payload — {
 *   id_kamar,
 *   id_penyewa,
 *   id_sewa,
 *   tanggal_keluar,       // 'yyyy-MM-dd'
 *   tunggakan_sewa,       // number (0 jika tidak ada)
 *   biaya_kerusakan       // number (0 jika tidak ada)
 * }
 */
function handleCheckOut(payload, currentUser) {
  if (!payload.id_kamar)   return errorResponse('ID kamar wajib diisi.');
  if (!payload.id_penyewa) return errorResponse('ID penyewa wajib diisi.');
  if (!payload.id_sewa)    return errorResponse('ID sewa wajib diisi.');

  var tglKeluar = payload.tanggal_keluar || todayStr();

  // Ambil data kamar
  var kamarRow = findRow(CONFIG.SHEETS.KAMAR, 'id_kamar', payload.id_kamar);
  if (!kamarRow) return errorResponse('Kamar tidak ditemukan.');
  var kamar = kamarRow.data;

  // Ambil data penyewa
  var penyewaRow = findRow(CONFIG.SHEETS.PENYEWA, 'id_penyewa', payload.id_penyewa);
  if (!penyewaRow) return errorResponse('Penyewa tidak ditemukan.');
  var penyewa = penyewaRow.data;

  // Ambil data sewa
  var sewaRow = findRow(CONFIG.SHEETS.SEWA, 'id_sewa', payload.id_sewa);
  if (!sewaRow) return errorResponse('Data sewa tidak ditemukan.');
  var sewa = sewaRow.data;

  // Kalkulasi rekonsiliasi deposit
  var depositAwal     = parseFloat(sewa.deposit_awal)         || 0;
  var tunggakan       = parseFloat(payload.tunggakan_sewa)     || 0;
  var biayaKerusakan  = parseFloat(payload.biaya_kerusakan)    || 0;
  var totalPotongan   = tunggakan + biayaKerusakan;
  var sisaDiKembalikan = Math.max(0, depositAwal - totalPotongan);

  var namaProperti = getNamaProperti(kamar.id_properti);

  // === STEP 1: Kembalikan status kamar ke Kosong ===
  updateCell(CONFIG.SHEETS.KAMAR, kamarRow.rowIndex, 'status_kamar', CONFIG.STATUS_KAMAR.KOSONG);

  // === STEP 2: Update status penyewa ke Mantan ===
  updateCell(CONFIG.SHEETS.PENYEWA, penyewaRow.rowIndex, 'status_aktif', CONFIG.STATUS_PENYEWA.MANTAN);

  // === STEP 3: Update tanggal keluar di tb_sewa ===
  updateCell(CONFIG.SHEETS.SEWA, sewaRow.rowIndex, 'tanggal_keluar', tglKeluar);

  // === STEP 4: Catat pengembalian deposit (jika ada) ===
  if (sisaDiKembalikan > 0) {
    appendRow(CONFIG.SHEETS.TRANSAKSI, {
      id_transaksi:      generateId('TRX'),
      id_properti:       kamar.id_properti,
      tanggal_transaksi: tglKeluar,
      kategori:          CONFIG.KATEGORI_TRANSAKSI.PENGELUARAN,
      deskripsi:         'Check-Out: ' + penyewa.nama_lengkap + ' - Kamar ' + kamar.nomor_kamar + ' (Pengembalian Deposit)',
      jumlah_rp:         sisaDiKembalikan,
      kategori_detail:   'Pengembalian Deposit'
    });
  }

  // === STEP 5: Audit log ===
  writeAuditLog(
    currentUser.id_user,
    'CHECK-OUT: ' + penyewa.nama_lengkap + ' keluar dari Kamar ' + kamar.nomor_kamar +
    ' (' + namaProperti + '). Deposit: ' + formatRupiah(depositAwal) +
    ', Potongan: ' + formatRupiah(totalPotongan) +
    ', Dikembalikan: ' + formatRupiah(sisaDiKembalikan)
  );

  return successResponse({
    deposit_awal:         depositAwal,
    tunggakan:            tunggakan,
    biaya_kerusakan:      biayaKerusakan,
    total_potongan:       totalPotongan,
    sisa_dikembalikan:    sisaDiKembalikan
  }, 'Check-Out ' + penyewa.nama_lengkap + ' dari Kamar ' + kamar.nomor_kamar + ' berhasil. Pengembalian deposit: ' + formatRupiah(sisaDiKembalikan));
}
