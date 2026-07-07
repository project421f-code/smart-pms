/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: API_Fasilitas.gs
 *  Desc: Manajemen Perbaikan Aset & Komplain Penyewa
 * ============================================================
 */

// ============================================================
// MODUL C: PERBAIKAN ASET (Log Kerusakan Fasilitas)
// ============================================================

/**
 * Fase Inisiasi Kerusakan: Set kamar ke status Rusak + buat log perbaikan.
 * Kamar yang Rusak dikunci dari proses Check-In.
 *
 * Alur:
 *   1. Validasi: kamar tidak boleh berstatus Terpakai
 *   2. tb_kamar     → status_kamar = 'Rusak'
 *   3. tb_perbaikan → append baris baru (status = 'Proses')
 *   4. tb_audit_log → catat
 *
 * @param {Object} payload — {
 *   id_kamar,
 *   deskripsi_kerusakan,
 *   estimasi_biaya?   // number (opsional)
 * }
 */
function handleInitRepair(payload, currentUser) {
  if (!payload.id_kamar)             return errorResponse('ID kamar wajib diisi.');
  if (!payload.deskripsi_kerusakan)  return errorResponse('Deskripsi kerusakan wajib diisi.');

  var kamarRow = findRow(CONFIG.SHEETS.KAMAR, 'id_kamar', payload.id_kamar);
  if (!kamarRow) return errorResponse('Kamar tidak ditemukan: ' + payload.id_kamar);

  var kamar = kamarRow.data;

  // Kamar tidak bisa diset Rusak jika masih ada penyewa aktif
  if (kamar.status_kamar === CONFIG.STATUS_KAMAR.TERPAKAI) {
    return errorResponse(
      'Kamar ' + kamar.nomor_kamar + ' masih berstatus Terpakai. Lakukan Check-Out penyewa terlebih dahulu sebelum menetapkan status Rusak.'
    );
  }
  if (kamar.status_kamar === CONFIG.STATUS_KAMAR.RUSAK) {
    return errorResponse('Kamar ' + kamar.nomor_kamar + ' sudah berstatus Rusak/dalam perbaikan.');
  }

  var newId = generateId('PRB');

  // Update status kamar
  updateCell(CONFIG.SHEETS.KAMAR, kamarRow.rowIndex, 'status_kamar', CONFIG.STATUS_KAMAR.RUSAK);

  // Buat log perbaikan
  appendRow(CONFIG.SHEETS.PERBAIKAN, {
    id_perbaikan:       newId,
    id_kamar:           payload.id_kamar,
    tanggal_mulai:      todayStr(),
    deskripsi_kerusakan: payload.deskripsi_kerusakan,
    biaya_akhir_rp:     parseFloat(payload.estimasi_biaya) || 0,
    status_perbaikan:   CONFIG.STATUS_PERBAIKAN.PROSES,
    tanggal_selesai:    ''
  });

  writeAuditLog(
    currentUser.id_user,
    'SET RUSAK: Kamar ' + kamar.nomor_kamar + ' (' + payload.id_kamar + '). Masalah: ' + payload.deskripsi_kerusakan
  );

  return successResponse(
    { id_perbaikan: newId },
    'Kamar ' + kamar.nomor_kamar + ' berhasil diset ke status Rusak. Log perbaikan dibuat.'
  );
}

/**
 * Fase Penyelesaian Perbaikan: Kembalikan kamar ke Kosong + posting biaya ke Buku Kas.
 *
 * Alur:
 *   1. tb_perbaikan → status = 'Selesai', set biaya_akhir_rp, set tanggal_selesai
 *   2. tb_kamar     → status_kamar = 'Kosong'
 *   3. tb_transaksi → append Pengeluaran (biaya perbaikan)
 *   4. tb_audit_log → catat
 *
 * @param {Object} payload — {
 *   id_perbaikan,
 *   biaya_akhir_rp    // number — biaya riil yang dikeluarkan
 * }
 */
function handleCompleteRepair(payload, currentUser) {
  if (!payload.id_perbaikan)                  return errorResponse('ID perbaikan wajib diisi.');
  if (payload.biaya_akhir_rp === undefined)   return errorResponse('Biaya akhir wajib diisi (boleh 0).');

  var perbaikanRow = findRow(CONFIG.SHEETS.PERBAIKAN, 'id_perbaikan', payload.id_perbaikan);
  if (!perbaikanRow) return errorResponse('Data perbaikan tidak ditemukan: ' + payload.id_perbaikan);

  var perbaikan = perbaikanRow.data;
  if (perbaikan.status_perbaikan === CONFIG.STATUS_PERBAIKAN.SELESAI) {
    return errorResponse('Perbaikan ini sudah ditandai Selesai sebelumnya.');
  }

  var kamarRow = findRow(CONFIG.SHEETS.KAMAR, 'id_kamar', perbaikan.id_kamar);
  if (!kamarRow) return errorResponse('Kamar terkait tidak ditemukan.');
  var kamar = kamarRow.data;

  var biayaAkhir = parseFloat(payload.biaya_akhir_rp) || 0;
  var tglSelesai = todayStr();

  // Update log perbaikan
  updateRowCells(CONFIG.SHEETS.PERBAIKAN, perbaikanRow.rowIndex, {
    biaya_akhir_rp:   biayaAkhir,
    status_perbaikan: CONFIG.STATUS_PERBAIKAN.SELESAI,
    tanggal_selesai:  tglSelesai
  });

  // Kembalikan status kamar ke Kosong
  updateCell(CONFIG.SHEETS.KAMAR, kamarRow.rowIndex, 'status_kamar', CONFIG.STATUS_KAMAR.KOSONG);

  // Posting ke Buku Kas jika ada biaya
  if (biayaAkhir > 0) {
    appendRow(CONFIG.SHEETS.TRANSAKSI, {
      id_transaksi:      generateId('TRX'),
      id_properti:       kamar.id_properti,
      tanggal_transaksi: tglSelesai,
      kategori:          CONFIG.KATEGORI_TRANSAKSI.PENGELUARAN,
      deskripsi:         'Biaya Perbaikan Kamar ' + kamar.nomor_kamar + ': ' + perbaikan.deskripsi_kerusakan,
      jumlah_rp:         biayaAkhir,
      kategori_detail:   'Biaya Perbaikan/Maintenance'
    });
  }

  writeAuditLog(
    currentUser.id_user,
    'SELESAI PERBAIKAN: Kamar ' + kamar.nomor_kamar + '. Biaya: ' + formatRupiah(biayaAkhir) + '. Kamar kembali Kosong.'
  );

  return successResponse(
    { biaya_akhir_rp: biayaAkhir },
    'Perbaikan Kamar ' + kamar.nomor_kamar + ' selesai. Kamar kembali Kosong.' +
    (biayaAkhir > 0 ? ' Biaya ' + formatRupiah(biayaAkhir) + ' dicatat ke Buku Kas.' : '')
  );
}

// ============================================================
// MODUL D: KOMPLAIN FASILITAS
// ============================================================

/**
 * Mencatat komplain baru dari penyewa.
 *
 * @param {Object} payload — {
 *   id_penyewa,
 *   deskripsi_masalah
 * }
 */
function handleSaveKomplain(payload, currentUser) {
  if (!payload.id_penyewa)       return errorResponse('ID penyewa wajib diisi.');
  if (!payload.deskripsi_masalah) return errorResponse('Deskripsi masalah wajib diisi.');

  // Verifikasi penyewa ada
  var penyewaRow = findRow(CONFIG.SHEETS.PENYEWA, 'id_penyewa', payload.id_penyewa);
  if (!penyewaRow) return errorResponse('Penyewa tidak ditemukan: ' + payload.id_penyewa);

  var newId = generateId('KMP');
  appendRow(CONFIG.SHEETS.KOMPLAIN, {
    id_komplain:       newId,
    id_penyewa:        payload.id_penyewa,
    tanggal_komplain:  todayStr(),
    deskripsi_masalah: payload.deskripsi_masalah,
    status_penanganan: CONFIG.STATUS_KOMPLAIN.PENDING
  });

  writeAuditLog(
    currentUser.id_user,
    'KOMPLAIN BARU dari ' + penyewaRow.data.nama_lengkap + ': ' + payload.deskripsi_masalah
  );

  return successResponse({ id_komplain: newId }, 'Komplain berhasil dicatat dengan status Pending.');
}

/**
 * Menyelesaikan komplain + kirim notifikasi WhatsApp ke penyewa.
 *
 * @param {Object} payload — { id_komplain }
 */
function handleCompleteKomplain(payload, currentUser) {
  if (!payload.id_komplain) return errorResponse('ID komplain wajib diisi.');

  var komplainRow = findRow(CONFIG.SHEETS.KOMPLAIN, 'id_komplain', payload.id_komplain);
  if (!komplainRow) return errorResponse('Komplain tidak ditemukan: ' + payload.id_komplain);

  var komplain = komplainRow.data;
  if (komplain.status_penanganan === CONFIG.STATUS_KOMPLAIN.SELESAI) {
    return errorResponse('Komplain ini sudah ditandai Selesai sebelumnya.');
  }

  // Update status komplain
  updateCell(CONFIG.SHEETS.KOMPLAIN, komplainRow.rowIndex, 'status_penanganan', CONFIG.STATUS_KOMPLAIN.SELESAI);

  // Kirim notifikasi WA ke penyewa
  var penyewaRow = findRow(CONFIG.SHEETS.PENYEWA, 'id_penyewa', komplain.id_penyewa);
  if (penyewaRow && penyewaRow.data.no_whatsapp) {
    try {
      sendKomplainResolvedMessage(
        penyewaRow.data.nama_lengkap,
        komplain.deskripsi_masalah,
        penyewaRow.data.no_whatsapp
      );
    } catch (waErr) {
      Logger.log('WA Komplain Error: ' + waErr.message);
    }
  }

  writeAuditLog(
    currentUser.id_user,
    'SELESAI KOMPLAIN #' + payload.id_komplain + ': ' + komplain.deskripsi_masalah
  );

  return successResponse(null, 'Komplain berhasil diselesaikan.' + (penyewaRow ? ' Notifikasi WhatsApp telah dikirim ke penyewa.' : ''));
}
