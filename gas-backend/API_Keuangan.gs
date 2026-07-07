/**
 * ============================================================
 *  SMART-PMS SUPER-LITE
 *  File: API_Keuangan.gs
 *  Desc: Buku Kas, Dashboard KPI, & Statistik Grafik
 * ============================================================
 */

/**
 * Mencatat transaksi manual ke Buku Kas (tb_transaksi).
 *
 * @param {Object} payload — {
 *   id_properti,
 *   tanggal_transaksi,   // 'yyyy-MM-dd'
 *   kategori,            // 'Pemasukan' | 'Pengeluaran'
 *   deskripsi,
 *   jumlah_rp,
 *   kategori_detail?     // 'Token Listrik' | 'Gaji Karyawan' | 'Wi-Fi' | dll
 * }
 */
function handleSaveTransaksi(payload, currentUser) {
  if (!payload.id_properti)         return errorResponse('ID properti wajib diisi.');
  if (!payload.tanggal_transaksi)   return errorResponse('Tanggal transaksi wajib diisi.');
  if (!payload.kategori)            return errorResponse('Kategori wajib diisi.');
  if (!payload.deskripsi)           return errorResponse('Deskripsi wajib diisi.');
  if (!payload.jumlah_rp || payload.jumlah_rp <= 0) return errorResponse('Jumlah harus lebih dari 0.');

  // Validasi: Staff hanya bisa input ke propertinya sendiri
  if (currentUser.role === CONFIG.ROLES.STAFF && currentUser.id_properti !== payload.id_properti) {
    return errorResponse('Akses ditolak: Anda hanya bisa mencatat transaksi untuk properti Anda.');
  }

  var newId = generateId('TRX');
  appendRow(CONFIG.SHEETS.TRANSAKSI, {
    id_transaksi:      newId,
    id_properti:       payload.id_properti,
    tanggal_transaksi: payload.tanggal_transaksi,
    kategori:          payload.kategori,
    deskripsi:         payload.deskripsi,
    jumlah_rp:         parseFloat(payload.jumlah_rp),
    kategori_detail:   payload.kategori_detail || ''
  });

  writeAuditLog(
    currentUser.id_user,
    'INPUT TRANSAKSI: ' + payload.kategori + ' ' + formatRupiah(payload.jumlah_rp) + ' - ' + payload.deskripsi
  );

  return successResponse({ id_transaksi: newId }, 'Transaksi berhasil dicatat.');
}

/**
 * Mengkalkulasi semua KPI dan data grafik untuk Dashboard.
 * Jika id_properti null dan role = owner → agregat semua properti.
 *
 * @param {string|null} id_properti
 * @param {Object}      currentUser
 * @return {Object} successResponse dengan data statistik
 */
function handleGetDashboardStats(id_properti, currentUser) {
  // Ambil data yang relevan
  var allKamar      = getSheetData(CONFIG.SHEETS.KAMAR);
  var allSewa       = getSheetData(CONFIG.SHEETS.SEWA);
  var allTransaksi  = getSheetData(CONFIG.SHEETS.TRANSAKSI);
  var allPerbaikan  = getSheetData(CONFIG.SHEETS.PERBAIKAN);
  var allProperti   = getSheetData(CONFIG.SHEETS.PROPERTI);

  // Filter berdasarkan properti dan role
  var filterPropId = id_properti || (currentUser.role === CONFIG.ROLES.STAFF ? currentUser.id_properti : null);

  var kamarFilter     = filterPropId ? allKamar.filter(function(k)    { return k.id_properti === filterPropId; }) : allKamar;
  var transaksiFilter = filterPropId ? allTransaksi.filter(function(t){ return t.id_properti === filterPropId; }) : allTransaksi;
  var kamarIds        = kamarFilter.map(function(k) { return k.id_kamar; });
  var perbaikanFilter = allPerbaikan.filter(function(r) { return kamarIds.indexOf(r.id_kamar) !== -1; });

  // ── 1. Kapasitas Kamar (3 Status) ──────────────────────
  var totalKamar   = kamarFilter.length;
  var kamarKosong  = kamarFilter.filter(function(k) { return k.status_kamar === CONFIG.STATUS_KAMAR.KOSONG;   }).length;
  var kamarTerpakai= kamarFilter.filter(function(k) { return k.status_kamar === CONFIG.STATUS_KAMAR.TERPAKAI; }).length;
  var kamarRusak   = kamarFilter.filter(function(k) { return k.status_kamar === CONFIG.STATUS_KAMAR.RUSAK;    }).length;
  var occupancyRate = totalKamar > 0 ? Math.round((kamarTerpakai / totalKamar) * 100) : 0;

  // ── 2. KPI Keuangan Bulan Ini ───────────────────────────
  var now         = new Date();
  var bulanIni    = Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy-MM');

  var trxBulanIni = transaksiFilter.filter(function(t) {
    return t.tanggal_transaksi && String(t.tanggal_transaksi).substring(0, 7) === bulanIni;
  });

  var pemasukanBulanIni = 0;
  var pengeluaranBulanIni = 0;
  trxBulanIni.forEach(function(t) {
    var jumlah = parseFloat(t.jumlah_rp) || 0;
    if (t.kategori === CONFIG.KATEGORI_TRANSAKSI.PEMASUKAN)   pemasukanBulanIni   += jumlah;
    if (t.kategori === CONFIG.KATEGORI_TRANSAKSI.PENGELUARAN) pengeluaranBulanIni += jumlah;
  });
  var netProfit = pemasukanBulanIni - pengeluaranBulanIni;

  // ── 3. Proyeksi Piutang (kamar terpakai tanpa bayar bulan ini) ──
  // Kalkulasi sederhana: kamar terisi × harga — pemasukan aktual
  var totalPotensiSewa = 0;
  var allPenyewa = getSheetData(CONFIG.SHEETS.PENYEWA);
  kamarFilter.forEach(function(k) {
    if (k.status_kamar === CONFIG.STATUS_KAMAR.TERPAKAI) {
      totalPotensiSewa += parseFloat(k.harga_per_bulan) || 0;
    }
  });
  var proyeksiPiutang = Math.max(0, totalPotensiSewa - pemasukanBulanIni);

  // ── 4. Tren Laba/Rugi 6 Bulan Terakhir (Bar Chart) ─────
  var tren6Bulan = _getTren6Bulan(transaksiFilter);

  // ── 5. Alokasi Pengeluaran per Kategori (Donut Chart) ───
  var alokasiPengeluaran = _getAlokasiPengeluaran(trxBulanIni);

  // ── 6. Biaya Perawatan per Properti (Horizontal Bar) ────
  var biayaPerawatan = [];
  if (!filterPropId) {
    biayaPerawatan = _getBiayaPerawatanPerProperti(allPerbaikan, allProperti, allKamar);
  }

  return successResponse({
    kapasitas: {
      total:       totalKamar,
      kosong:      kamarKosong,
      terpakai:    kamarTerpakai,
      rusak:       kamarRusak,
      occupancy:   occupancyRate
    },
    keuangan: {
      pemasukan:   pemasukanBulanIni,
      pengeluaran: pengeluaranBulanIni,
      net_profit:  netProfit
    },
    proyeksi: {
      piutang:     proyeksiPiutang,
      potensi:     totalPotensiSewa
    },
    chart: {
      tren6Bulan:          tren6Bulan,
      alokasiPengeluaran:  alokasiPengeluaran,
      biayaPerawatan:      biayaPerawatan
    }
  });
}

// ============================================================
// INTERNAL CHART DATA HELPERS
// ============================================================

/**
 * Menghitung total Pemasukan dan Pengeluaran per bulan untuk 6 bulan terakhir.
 * @return {Array} — [{ bulan: 'Jan 2026', pemasukan: n, pengeluaran: n }, ...]
 */
function _getTren6Bulan(transaksiFilter) {
  var now    = new Date();
  var result = [];

  for (var i = 5; i >= 0; i--) {
    var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var bulanStr = Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM');
    var label    = Utilities.formatDate(d, CONFIG.TIMEZONE, 'MMM yyyy');

    var pemasukan    = 0;
    var pengeluaran  = 0;
    transaksiFilter.forEach(function(t) {
      if (t.tanggal_transaksi && String(t.tanggal_transaksi).substring(0, 7) === bulanStr) {
        var jumlah = parseFloat(t.jumlah_rp) || 0;
        if (t.kategori === CONFIG.KATEGORI_TRANSAKSI.PEMASUKAN)   pemasukan   += jumlah;
        if (t.kategori === CONFIG.KATEGORI_TRANSAKSI.PENGELUARAN) pengeluaran += jumlah;
      }
    });

    result.push({ bulan: label, pemasukan: pemasukan, pengeluaran: pengeluaran, profit: pemasukan - pengeluaran });
  }
  return result;
}

/**
 * Menghitung alokasi pengeluaran berdasarkan kategori_detail bulan ini.
 * @return {Array} — [{ kategori: 'Token Listrik', jumlah: n, persen: n }, ...]
 */
function _getAlokasiPengeluaran(trxBulanIni) {
  var totalPengeluaran = 0;
  var alokasi = {};

  trxBulanIni.forEach(function(t) {
    if (t.kategori !== CONFIG.KATEGORI_TRANSAKSI.PENGELUARAN) return;
    var jumlah = parseFloat(t.jumlah_rp) || 0;
    var kat    = t.kategori_detail || 'Lainnya';
    alokasi[kat]     = (alokasi[kat] || 0) + jumlah;
    totalPengeluaran += jumlah;
  });

  return Object.keys(alokasi).map(function(k) {
    return {
      kategori: k,
      jumlah:   alokasi[k],
      persen:   totalPengeluaran > 0 ? Math.round((alokasi[k] / totalPengeluaran) * 100) : 0
    };
  }).sort(function(a, b) { return b.jumlah - a.jumlah; });
}

/**
 * Menghitung total biaya perbaikan per properti.
 * @return {Array} — [{ nama_properti: '...', total_biaya: n }, ...]
 */
function _getBiayaPerawatanPerProperti(allPerbaikan, allProperti, allKamar) {
  var kamarProperti = {};
  allKamar.forEach(function(k) { kamarProperti[k.id_kamar] = k.id_properti; });

  var biayaPerProp = {};
  allPerbaikan.forEach(function(p) {
    var id_prop = kamarProperti[p.id_kamar] || 'unknown';
    biayaPerProp[id_prop] = (biayaPerProp[id_prop] || 0) + (parseFloat(p.biaya_akhir_rp) || 0);
  });

  var propNama = {};
  allProperti.forEach(function(p) { propNama[p.id_properti] = p.nama_properti; });

  return Object.keys(biayaPerProp).map(function(id) {
    return {
      id_properti:   id,
      nama_properti: propNama[id] || id,
      total_biaya:   biayaPerProp[id]
    };
  }).sort(function(a, b) { return b.total_biaya - a.total_biaya; });
}
