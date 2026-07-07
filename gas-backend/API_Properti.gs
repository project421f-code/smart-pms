/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: API_Properti.gs
 *  Desc: Manajemen Multi-Properti & Kamar
 * ============================================================
 */

/**
 * Menyimpan properti baru atau memperbarui yang sudah ada.
 * Mendukung 3-Step Wizard sesuai PRD:
 *   Step 1: nama_properti, alamat_properti, tipe_kos
 *   Step 2: jumlah_kamar, tipe_kamar, harga_per_bulan (auto-generate kamar)
 *   Step 3: fasilitas (array of string)
 *
 * @param {Object} payload — {
 *   id_properti?,           // jika update
 *   nama_properti,
 *   alamat_properti,
 *   tipe_kos,               // 'Putra' | 'Putri' | 'Campur'
 *   fasilitas,              // array ['Wi-Fi', 'Parkir Mobil', ...]
 *   jumlah_kamar?,          // hanya untuk create baru
 *   tipe_kamar_default?,    // 'AC' | 'Non-AC'
 *   harga_default?          // number
 * }
 */
function handleSaveProperti(payload, currentUser) {
  if (!payload.nama_properti) return errorResponse('Nama properti wajib diisi.');
  if (!payload.alamat_properti) return errorResponse('Alamat properti wajib diisi.');

  var fasilitasStr = Array.isArray(payload.fasilitas)
    ? payload.fasilitas.join(', ')
    : (payload.fasilitas || '');

  var existingRow = payload.id_properti
    ? findRow(CONFIG.SHEETS.PROPERTI, 'id_properti', payload.id_properti)
    : null;

  var id_properti;

  if (existingRow) {
    // UPDATE properti yang ada
    updateRowCells(CONFIG.SHEETS.PROPERTI, existingRow.rowIndex, {
      nama_properti:    payload.nama_properti,
      alamat_properti:  payload.alamat_properti,
      tipe_kos:         payload.tipe_kos || '',
      fasilitas:        fasilitasStr
    });
    id_properti = payload.id_properti;
    writeAuditLog(currentUser.id_user, 'UPDATE PROPERTI: ' + payload.nama_properti + ' (' + id_properti + ')');
    return successResponse({ id_properti: id_properti }, 'Properti "' + payload.nama_properti + '" berhasil diperbarui.');
  } else {
    // CREATE properti baru
    id_properti = payload.id_properti || generateId('PROP'); // gunakan ID dari frontend jika ada
    appendRow(CONFIG.SHEETS.PROPERTI, {
      id_properti:     id_properti,
      nama_properti:   payload.nama_properti,
      alamat_properti: payload.alamat_properti,
      tipe_kos:        payload.tipe_kos || 'Campur',
      fasilitas:       fasilitasStr
    });
    writeAuditLog(currentUser.id_user, 'BUAT PROPERTI BARU: ' + payload.nama_properti);

    var kamarDibuat = 0;
    // Jika frontend mengirimkan array kamar (addProperty), gunakan itu
    if (payload.kamarGenerated && Array.isArray(payload.kamarGenerated)) {
      payload.kamarGenerated.forEach(function(k) {
        appendRow(CONFIG.SHEETS.KAMAR, {
          id_kamar:        k.id_kamar,
          id_properti:     id_properti,
          nomor_kamar:     k.nomor_kamar,
          tipe_kamar:      k.tipe_kamar,
          harga_per_bulan: k.harga_per_bulan,
          status_kamar:    CONFIG.STATUS_KAMAR.KOSONG
        });
      });
      kamarDibuat = payload.kamarGenerated.length;
    }
    // Jika tidak, gunakan auto-generate wizard lama
    else if (payload.jumlah_kamar && parseInt(payload.jumlah_kamar) > 0) {
      kamarDibuat = _generateKamarOtomatis(
        id_properti,
        parseInt(payload.jumlah_kamar),
        payload.tipe_kamar_default || 'Non-AC',
        parseFloat(payload.harga_default) || 0
      );
    }

    return successResponse(
      { id_properti: id_properti, kamar_dibuat: kamarDibuat },
      'Properti "' + payload.nama_properti + '" berhasil dibuat' +
        (kamarDibuat > 0 ? ' dengan ' + kamarDibuat + ' kamar.' : '.')
    );
  }
}

/**
 * Membuat kamar-kamar baru secara massal untuk properti yang sudah ada.
 * Nomor kamar di-generate otomatis mulai dari 101, 102, dst.
 * (Jika sudah ada kamar 101–103, kamar baru dimulai dari 104.)
 *
 * @param {Object} payload — { id_properti, jumlah_kamar, tipe_kamar, harga_per_bulan }
 */
function handleGenerateKamar(payload, currentUser) {
  if (!payload.id_properti)   return errorResponse('ID properti wajib diisi.');
  if (!payload.jumlah_kamar || payload.jumlah_kamar < 1) return errorResponse('Jumlah kamar tidak valid.');

  var propRow = findRow(CONFIG.SHEETS.PROPERTI, 'id_properti', payload.id_properti);
  if (!propRow) return errorResponse('Properti tidak ditemukan: ' + payload.id_properti);

  var dibuat = _generateKamarOtomatis(
    payload.id_properti,
    parseInt(payload.jumlah_kamar),
    payload.tipe_kamar || 'Non-AC',
    parseFloat(payload.harga_per_bulan) || 0
  );

  writeAuditLog(currentUser.id_user,
    'GENERATE ' + dibuat + ' KAMAR baru untuk properti ' + propRow.data.nama_properti
  );
  return successResponse({ kamar_dibuat: dibuat }, dibuat + ' kamar berhasil ditambahkan.');
}

/**
 * Memperbarui data satu kamar (tipe, harga).
 *
 * @param {Object} payload — { id_kamar, tipe_kamar?, harga_per_bulan? }
 */
function handleUpdateKamar(payload, currentUser) {
  if (!payload.id_kamar) return errorResponse('ID kamar wajib diisi.');

  var kamarRow = findRow(CONFIG.SHEETS.KAMAR, 'id_kamar', payload.id_kamar);
  if (!kamarRow) return errorResponse('Kamar tidak ditemukan: ' + payload.id_kamar);

  var updates = {};
  if (payload.tipe_kamar)     updates.tipe_kamar      = payload.tipe_kamar;
  if (payload.harga_per_bulan !== undefined) updates.harga_per_bulan = payload.harga_per_bulan;

  if (Object.keys(updates).length === 0) return errorResponse('Tidak ada perubahan yang dikirim.');

  updateRowCells(CONFIG.SHEETS.KAMAR, kamarRow.rowIndex, updates);
  writeAuditLog(currentUser.id_user, 'UPDATE KAMAR: ' + kamarRow.data.nomor_kamar + ' (' + payload.id_kamar + ')');
  return successResponse(null, 'Data kamar berhasil diperbarui.');
}

// ============================================================
// INTERNAL HELPERS
// ============================================================

/**
 * Membuat kamar baru secara otomatis dengan nomor urut.
 * @return {number} — jumlah kamar yang berhasil dibuat
 */
function _generateKamarOtomatis(id_properti, jumlah, tipe_kamar, harga) {
  // Cari nomor kamar tertinggi yang ada di properti ini
  var existingKamar = findRows(CONFIG.SHEETS.KAMAR, 'id_properti', id_properti);
  var maxNomor = 100;
  existingKamar.forEach(function (row) {
    var num = parseInt(row.data.nomor_kamar, 10);
    if (!isNaN(num) && num > maxNomor) maxNomor = num;
  });

  var startNomor = maxNomor + 1;
  for (var i = 0; i < jumlah; i++) {
    appendRow(CONFIG.SHEETS.KAMAR, {
      id_kamar:        generateId('KMR'),
      id_properti:     id_properti,
      nomor_kamar:     String(startNomor + i),
      tipe_kamar:      tipe_kamar,
      harga_per_bulan: harga,
      status_kamar:    CONFIG.STATUS_KAMAR.KOSONG
    });
  }
  return jumlah;
}
