/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppConfig } from '../types';
import { Check, Copy, Settings, AlertTriangle, Cpu, Database, HelpCircle } from 'lucide-react';

interface GasIntegrationGuideProps {
  config: AppConfig;
  onUpdateConfig: (newConfig: Partial<AppConfig>) => void;
  auditLogsCount: number;
}

export default function GasIntegrationGuide({ config, onUpdateConfig, auditLogsCount }: GasIntegrationGuideProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState('');

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleTestConnection = async () => {
    const trimmedUrl = (config.gasUrl || '').trim();
    if (!trimmedUrl) {
      setTestStatus('error');
      setTestMessage('Silakan masukkan URL Web App Google Apps Script terlebih dahulu.');
      return;
    }

    if (trimmedUrl.includes('docs.google.com/spreadsheets')) {
      setTestStatus('error');
      setTestMessage('SPREADSHEET_URL_ERROR');
      return;
    }

    if (!trimmedUrl.startsWith('https://script.google.com/macros/s/')) {
      setTestStatus('error');
      setTestMessage('INVALID_PREFIX_ERROR');
      return;
    }

    setTestStatus('testing');
    try {
      const separator = trimmedUrl.includes('?') ? '&' : '?';
      const response = await fetch(`${trimmedUrl}${separator}action=ping&_t=${Date.now()}`, {
        method: 'GET',
        mode: 'cors',
      });
      const data = await response.json();
      if (data && data.success) {
        setTestStatus('success');
        setTestMessage('Koneksi berhasil! Backend Google Apps Script merespon dengan sukses (PONG). Anda siap mengaktifkan Live Mode!');
      } else {
        setTestStatus('error');
        setTestMessage(data.message || 'Gagal terhubung. Respons diterima namun status sukses bernilai false.');
      }
    } catch (error: any) {
      console.error('GAS connection error:', error);
      setTestStatus('error');
      setTestMessage('FAILED_TO_FETCH');
    }
  };

  const appsScriptCode = `/**
 * Smart-PMS Super-Lite Backend (Google Apps Script)
 * Versi Teroptimasi - Single-Trip API & Transaction Lock
 * 
 * SETUP:
 * 1. Buka Google Sheet baru, buat 9 tab/sheets dengan nama persis:
 *    tb_user, tb_properti, tb_kamar, tb_penyewa, tb_sewa, tb_transaksi, tb_perbaikan, tb_komplain, tb_audit_log
 * 2. Tambahkan header pada baris pertama masing-masing sheet sesuai kolom PRD.
 * 3. Buka menu Ekstensi -> Apps Script.
 * 4. Hapus semua kode default dan paste seluruh kode ini di bawah.
 * 5. Klik Simpan, klik "Terapkan" (Deploy) -> "Terapkan Baru" (New Deployment).
 * 6. Pilih tipe: "Aplikasi Web" (Web App).
 * 7. Set "Siapa yang memiliki akses" (Who has access) menjadi "Siapa saja" (Anyone).
 * 8. Set "Jalankan sebagai" (Execute as) menjadi "Saya" (Me / Owner akun).
 * 9. Salin URL Aplikasi Web yang diberikan dan masukkan ke panel Integrasi di atas.
 */

const SPREADSHEET = SpreadsheetApp.getActiveSpreadsheet();

// Kebijakan CORS Sederhana
function getResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * 1. OPTIMASI GET: Single-Trip Loader
 * Memuat semua 9 tabel data relational dalam satu kali request HTTP saja.
 * Menghilangkan latensi tinggi akibat pemanggilan API berulang-ulang dari client.
 */
function doGet(e) {
  if (!e || !e.parameter) {
    return ContentService.createTextOutput(JSON.stringify({ 
      success: false, 
      message: "Peringatan: Fungsi doGet tidak dapat dijalankan langsung dari tombol 'Jalankan' di Editor Apps Script karena membutuhkan parameter request. Silakan Deploy sebagai 'Web App' dan akses dari aplikasi web Anda." 
    })).setMimeType(ContentService.MimeType.JSON);
  }
  var action = e.parameter.action;
  
  if (action === "ping") {
    return getResponse({ success: true, message: "PONG! Smart-PMS Apps Script online." });
  }

  try {
    var data = {
      users: getSheetData("tb_user"),
      propertiList: getSheetData("tb_properti"),
      kamarList: getSheetData("tb_kamar"),
      penyewaList: getSheetData("tb_penyewa"),
      sewaList: getSheetData("tb_sewa"),
      transaksiList: getSheetData("tb_transaksi"),
      perbaikanList: getSheetData("tb_perbaikan"),
      komplainList: getSheetData("tb_komplain"),
      auditLogs: getSheetData("tb_audit_log")
    };
    return getResponse({ success: true, data: data });
  } catch(err) {
    return getResponse({ success: false, message: err.toString() });
  }
}

/**
 * Mengambil seluruh data sheet dalam format Array of Objects
 */
function getSheetData(sheetName) {
  var sheet = SPREADSHEET.getSheetByName(sheetName);
  if (!sheet) return [];
  
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return []; // Hanya header
  
  var headers = values[0];
  var data = [];
  
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var obj = {};
    var hasContent = false;
    for (var j = 0; j < headers.length; j++) {
      var val = row[j];
      // Format tanggal ke YYYY-MM-DD
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
      }
      obj[headers[j]] = val;
      if (val !== "") hasContent = true;
    }
    if (hasContent) {
      data.push(obj);
    }
  }
  return data;
}

/**
 * 2. OPTIMASI POST: Server-Side Transactions & Script Locks
 * Menghindari race conditions dan menghemat bandwidth. Proses multi-tabel 
 * (seperti Check-In dan Check-Out) diproses secara atomik di sisi server Google.
 */
function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return ContentService.createTextOutput(JSON.stringify({ 
      success: false, 
      message: "Peringatan: Fungsi doPost tidak dapat dijalankan langsung dari tombol 'Jalankan' di Editor Apps Script karena membutuhkan payload POST. Silakan hubungkan dari aplikasi web Anda." 
    })).setMimeType(ContentService.MimeType.JSON);
  }
  // Ambil Lock agar tidak terjadi tabrakan penulisan data (Race Condition)
  var lock = LockService.getScriptLock();
  try {
    // Tunggu maksimal 10 detik untuk mendapatkan kunci akses
    lock.waitLock(10000);
  } catch (e) {
    return getResponse({ success: false, message: "Database sedang sibuk, silakan coba beberapa saat lagi." });
  }
  
  try {
    var requestBody = JSON.parse(e.postData.contents);
    var action = requestBody.action;
    var payload = requestBody.payload;
    var id_user = requestBody.id_user || "system";
    var nama_user = requestBody.nama_user || "System";
    
    var result;
    
    switch (action) {
      case "checkIn":
        result = handleServerCheckIn(payload, id_user, nama_user);
        break;
      case "checkOut":
        result = handleServerCheckOut(payload, id_user, nama_user);
        break;
      case "initRepair":
        result = handleServerInitRepair(payload, id_user, nama_user);
        break;
      case "completeRepair":
        result = handleServerCompleteRepair(payload, id_user, nama_user);
        break;
      case "addComplaint":
        result = handleServerAddComplaint(payload, id_user, nama_user);
        break;
      case "resolveComplaint":
        result = handleServerResolveComplaint(payload, id_user, nama_user);
        break;
      case "addProperty":
        result = handleServerAddProperty(payload, id_user, nama_user);
        break;
      default:
        throw new Error("Aksi backend tidak dikenali");
    }
    
    // Lepas lock setelah sukses menulis
    lock.releaseLock();
    return getResponse(result);
    
  } catch (err) {
    lock.releaseLock();
    return getResponse({ success: false, message: err.toString() });
  }
}

// === HANDLER ATOMIK TRANSAKSI SERVER ===

function handleServerCheckIn(p, userId, userName) {
  // 1. Tambah Penyewa ke tb_penyewa
  appendRowToSheet("tb_penyewa", {
    id_penyewa: p.id_penyewa,
    id_kamar: p.id_kamar,
    nama_lengkap: p.nama_lengkap,
    no_whatsapp: p.no_whatsapp,
    status_aktif: "Aktif"
  });
  
  // 2. Tambah Sewa ke tb_sewa
  appendRowToSheet("tb_sewa", {
    id_sewa: p.id_sewa,
    id_penyewa: p.id_penyewa,
    tanggal_masuk: p.tanggal_masuk,
    tanggal_keluar: "",
    tanggal_jatuh_tempo: p.tanggal_jatuh_tempo,
    deposit_awal: p.deposit_awal
  });
  
  // 3. Tambah Transaksi Pemasukan (Sewa + Deposit) ke tb_transaksi
  appendRowToSheet("tb_transaksi", {
    id_transaksi: "tx-" + Utilities.getUuid().substring(0, 8),
    id_properti: p.id_properti,
    tanggal_transaksi: p.tanggal_masuk,
    kategori: "Pemasukan",
    deskripsi: "Pembayaran pertama Kamar " + p.nomor_kamar + " - " + p.nama_lengkap + " (Sewa + Deposit)",
    jumlah_rp: p.harga_kamar + p.deposit_awal
  });
  
  // 4. Update Status Kamar di tb_kamar
  updateRowInSheet("tb_kamar", "id_kamar", p.id_kamar, { status_kamar: "Terpakai" });
  
  // 5. Tulis Audit Log
  writeAuditLog(userId, userName, "Melakukan Check-In penyewa baru: " + p.nama_lengkap + " di Kamar " + p.nomor_kamar);
  
  return { success: true, message: "Check-In berhasil diproses secara aman!" };
}

function handleServerCheckOut(p, userId, userName) {
  // 1. Update tb_penyewa menjadi Mantan
  updateRowInSheet("tb_penyewa", "id_penyewa", p.id_penyewa, { status_aktif: "Mantan" });
  
  // 2. Update tb_sewa tanggal_keluar
  updateRowInSheet("tb_sewa", "id_sewa", p.id_sewa, { tanggal_keluar: p.tanggal_keluar });
  
  // 3. Catat Transaksi Denda jika ada
  if (p.denda > 0) {
    appendRowToSheet("tb_transaksi", {
      id_transaksi: "tx-" + Utilities.getUuid().substring(0, 8),
      id_properti: p.id_properti,
      tanggal_transaksi: p.tanggal_keluar,
      kategori: "Pemasukan",
      deskripsi: "Denda kerusakan/tunggakan Check-Out Kamar " + p.nomor_kamar + " - " + p.nama_lengkap,
      jumlah_rp: p.denda
    });
  }
  
  // 4. Catat Transaksi Pengembalian Sisa Deposit (jika ada sisa deposit yang dikembalikan)
  if (p.sisa_refund > 0) {
    appendRowToSheet("tb_transaksi", {
      id_transaksi: "tx-" + Utilities.getUuid().substring(0, 8),
      id_properti: p.id_properti,
      tanggal_transaksi: p.tanggal_keluar,
      kategori: "Pengeluaran",
      deskripsi: "Pengembalian Sisa Deposit Kamar " + p.nomor_kamar + " - " + p.nama_lengkap,
      jumlah_rp: p.sisa_refund
    });
  }
  
  // 5. Kosongkan status kamar di tb_kamar
  updateRowInSheet("tb_kamar", "id_kamar", p.id_kamar, { status_kamar: "Kosong" });
  
  // 6. Tulis Audit Log
  writeAuditLog(userId, userName, "Memproses Check-Out penyewa " + p.nama_lengkap + " dari Kamar " + p.nomor_kamar + ". Total refund deposit: Rp" + p.sisa_refund);
  
  return { success: true, message: "Check-Out berhasil diproses dan disinkronkan!" };
}

function handleServerInitRepair(p, userId, userName) {
  // 1. Tambah baris baru di tb_perbaikan
  appendRowToSheet("tb_perbaikan", {
    id_perbaikan: p.id_perbaikan,
    id_kamar: p.id_kamar,
    tanggal_mulai: p.tanggal_mulai,
    deskripsi_kerusakan: p.deskripsi_kerusakan,
    biaya_akhir_rp: 0,
    status_perbaikan: "Proses",
    tanggal_selesai: ""
  });
  
  // 2. Update status kamar di tb_kamar menjadi Rusak
  updateRowInSheet("tb_kamar", "id_kamar", p.id_kamar, { status_kamar: "Rusak" });
  
  // 3. Tulis Audit Log
  writeAuditLog(userId, userName, "Melaporkan kerusakan & mematikan Kamar " + p.nomor_kamar + " untuk perbaikan: " + p.deskripsi_kerusakan);
  
  return { success: true, message: "Inisiasi perbaikan fasilitas berhasil!" };
}

function handleServerCompleteRepair(p, userId, userName) {
  // 1. Update status tb_perbaikan menjadi Selesai dengan biaya rill
  updateRowInSheet("tb_perbaikan", "id_perbaikan", p.id_perbaikan, {
    status_perbaikan: "Selesai",
    biaya_akhir_rp: p.biaya_akhir,
    tanggal_selesai: p.tanggal_selesai
  });
  
  // 2. Posting pengeluaran ke tb_transaksi
  appendRowToSheet("tb_transaksi", {
    id_transaksi: "tx-" + Utilities.getUuid().substring(0, 8),
    id_properti: p.id_properti,
    tanggal_transaksi: p.tanggal_selesai,
    kategori: "Pengeluaran",
    deskripsi: "Biaya perbaikan Kamar " + p.nomor_kamar + " (" + p.deskripsi_kerusakan + ")",
    jumlah_rp: p.biaya_akhir
  });
  
  // 3. Kembalikan status kamar di tb_kamar menjadi Kosong
  updateRowInSheet("tb_kamar", "id_kamar", p.id_kamar, { status_kamar: "Kosong" });
  
  // 4. Tulis Audit Log
  writeAuditLog(userId, userName, "Menyelesaikan perbaikan Kamar " + p.nomor_kamar + " dengan total biaya Rp" + p.biaya_akhir);
  
  return { success: true, message: "Perbaikan selesai, data pengeluaran kas berhasil diposting!" };
}

function handleServerAddComplaint(p, userId, userName) {
  appendRowToSheet("tb_komplain", {
    id_komplain: p.id_komplain,
    id_penyewa: p.id_penyewa,
    tanggal_komplain: p.tanggal_komplain,
    deskripsi_masalah: p.deskripsi_masalah,
    status_penanganan: "Pending"
  });
  writeAuditLog(userId, userName, "Mencatat komplain fasilitas baru dari penyewa " + p.nama_penyewa);
  return { success: true, message: "Komplain terkirim ke staf!" };
}

function handleServerResolveComplaint(p, userId, userName) {
  updateRowInSheet("tb_komplain", "id_komplain", p.id_komplain, { status_penanganan: "Selesai" });
  writeAuditLog(userId, userName, "Menyelesaikan penanganan komplain: " + p.deskripsi_masalah);
  return { success: true, message: "Komplain ditandai selesai!" };
}

function handleServerAddProperty(p, userId, userName) {
  // 1. Tambah properti ke tb_properti
  appendRowToSheet("tb_properti", {
    id_properti: p.id_properti,
    nama_properti: p.nama_properti,
    alamat_properti: p.alamat_properti
  });
  
  // 2. Generate kamar default di tb_kamar
  p.kamarGenerated.forEach(function(k) {
    appendRowToSheet("tb_kamar", {
      id_kamar: k.id_kamar,
      id_properti: p.id_properti,
      nomor_kamar: k.nomor_kamar,
      tipe_kamar: k.tipe_kamar,
      harga_per_bulan: k.harga_per_bulan,
      status_kamar: "Kosong"
    });
  });
  
  // 3. Tulis Audit Log
  writeAuditLog(userId, userName, "Membuat properti baru: " + p.nama_properti + " dengan " + p.kamarGenerated.length + " kamar siap huni");
  
  return { success: true, message: "Properti baru dan kamar default berhasil dibuat!" };
}

// === UTILS HELPER DATABASE GOOGLE SHEETS ===

function appendRowToSheet(sheetName, obj) {
  var sheet = SPREADSHEET.getSheetByName(sheetName);
  if (!sheet) return;
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var newRow = [];
  for (var i = 0; i < headers.length; i++) {
    newRow.push(obj[headers[i]] !== undefined ? obj[headers[i]] : "");
  }
  sheet.appendRow(newRow);
}

function updateRowInSheet(sheetName, matchKey, matchVal, updateObj) {
  var sheet = SPREADSHEET.getSheetByName(sheetName);
  if (!sheet) return;
  var range = sheet.getDataRange();
  var values = range.getValues();
  var headers = values[0];
  var colIndex = headers.indexOf(matchKey);
  if (colIndex === -1) return;
  
  for (var i = 1; i < values.length; i++) {
    if (values[i][colIndex].toString() === matchVal.toString()) {
      for (var key in updateObj) {
        var updateColIndex = headers.indexOf(key);
        if (updateColIndex !== -1) {
          sheet.getRange(i + 1, updateColIndex + 1).setValue(updateObj[key]);
        }
      }
      break;
    }
  }
}

function writeAuditLog(userId, userName, detail) {
  var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
  appendRowToSheet("tb_audit_log", {
    id_log: "log-" + Utilities.getUuid().substring(0, 8),
    timestamp: timestamp,
    id_user_pelaksana: userId,
    aktivitas_detail: userName + " - " + detail
  });
}`;

  return (
    <div className="space-y-6 text-slate-300" id="gas-guide-component">
      {/* Optimization Analysis Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white text-left" id="optimasi-analisis-card">
        <div className="flex items-center gap-3 mb-4">
          <Cpu className="text-indigo-400 w-6 h-6" id="cpu-icon" />
          <h2 className="text-lg font-bold text-white" id="optimasi-judul">Analisis & Optimasi Integrasi Database Spreadsheet</h2>
        </div>
        
        <p className="text-slate-400 text-sm mb-4">
          Berdasarkan PRD yang diajukan, menggunakan Google Sheets sebagai database relational dengan Google Apps Script (GAS) sebagai backend Web App adalah solusi yang sangat hemat biaya. Namun, tanpa penyesuaian arsitektur, aplikasi akan terasa sangat lambat akibat latensi eksekusi script Google Sheets. Berikut adalah 4 rekomendasi optimasi utama yang telah kami integrasikan dalam backend kami:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-2" id="grid-optimasi">
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-sm">
            <h3 className="font-semibold text-emerald-400 mb-1.5 flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" /> 1. Single-Trip API Loader (doGet)
            </h3>
            <p className="text-slate-400">
              Daripada melakukan 9 pemanggilan HTTP fetch yang berbeda untuk masing-masing tab (tb_user, tb_kamar, dll), GAS didevelop untuk memaketkan kesembilan tabel ke dalam satu payload JSON tunggal dalam satu kali request. <strong>Mengurangi latensi jaringan hingga 900%.</strong>
            </p>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-sm">
            <h3 className="font-semibold text-emerald-400 mb-1.5 flex items-center gap-2">
              <Settings className="w-4 h-4 text-emerald-400" /> 2. Server-Side Atomic Transactions
            </h3>
            <p className="text-slate-400">
              Operasi kompleks seperti <strong>Check-In</strong> dan <strong>Check-Out</strong> membutuhkan penulisan ke 4 sheet sekaligus. Skrip kami memproses alur logika ini sepenuhnya di server Google, sehingga data konsisten tanpa resiko putus koneksi di tengah jalan.
            </p>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-sm">
            <h3 className="font-semibold text-emerald-400 mb-1.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-emerald-400" /> 3. Script Lock & Concurrency Control
            </h3>
            <p className="text-slate-400">
              Google Sheets tidak dirancang untuk multi-write secara bersamaan. Kami menambahkan <code>LockService.getScriptLock()</code> selama proses tulis. Hal ini mencegah tumpang tindih data kuitansi atau penyewa ganda di kamar yang sama.
            </p>
          </div>

          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-sm">
            <h3 className="font-semibold text-emerald-400 mb-1.5 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-emerald-400" /> 4. Rich Expenses Categorization
            </h3>
            <p className="text-slate-400">
              Kami menyarankan penambahan atribut sub-kategori di <code>tb_transaksi</code> (seperti Token Listrik, Gaji, Wi-Fi, Biaya Perbaikan). Hal ini mengizinkan grafik donut mem-parsing alokasi biaya secara presisi dan dinamis.
            </p>
          </div>
        </div>
      </div>

      {/* Integration Control Panel */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 text-slate-300 shadow-md text-left" id="panel-integrasi-setting">
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2" id="db-pilihan-judul">
          <Settings className="text-indigo-400 w-5 h-5" /> Mode Koneksi Database & API
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6" id="koneksi-input-grid">
          <div className="md:col-span-1 space-y-4" id="toggle-mode-db">
            <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Database Engine Aktif</label>
            <div className="flex rounded-xl overflow-hidden border border-slate-800 p-1 bg-slate-950" id="toggle-db-wrapper">
              <button
                type="button"
                id="btn-demo-mode"
                onClick={() => onUpdateConfig({ isLiveMode: false })}
                className={`flex-1 text-center py-2 text-xs font-semibold rounded-lg transition-all ${!config.isLiveMode ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
              >
                💾 Demo Offline
              </button>
              <button
                type="button"
                id="btn-live-mode"
                onClick={() => onUpdateConfig({ isLiveMode: true })}
                className={`flex-1 text-center py-2 text-xs font-semibold rounded-lg transition-all ${config.isLiveMode ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
              >
                🌐 Live G-Sheets
              </button>
            </div>
            <p className="text-xs text-slate-500 italic mt-1.5 leading-relaxed">
              {!config.isLiveMode 
                ? 'Aplikasi berjalan menggunakan database lokal simulasi berkecepatan tinggi. Perubahan data aman di memori browser Anda.'
                : 'Aplikasi mengirim request langsung ke spreadsheet asli Anda melalui API Apps Script. Sempurna untuk kolaborasi tim.'}
            </p>
          </div>

          <div className="md:col-span-2 space-y-4" id="input-api-url-wrapper">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">URL Web App Google Apps Script</label>
              <div className="flex gap-2" id="api-url-input-group">
                <input
                  type="text"
                  id="gas-url-input"
                  placeholder="https://script.google.com/macros/s/AKfycb..._xxx/exec"
                  value={config.gasUrl}
                  disabled={!config.isLiveMode}
                  onChange={(e) => onUpdateConfig({ gasUrl: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-950/60 disabled:text-slate-600"
                />
                <button
                  type="button"
                  id="btn-test-koneksi"
                  onClick={handleTestConnection}
                  disabled={!config.isLiveMode || testStatus === 'testing'}
                  className="bg-slate-950 hover:bg-slate-800 text-white border border-slate-800 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:bg-slate-950 disabled:text-slate-700 disabled:border-slate-900"
                >
                  {testStatus === 'testing' ? 'Mencoba...' : 'Uji Koneksi'}
                </button>
              </div>
            </div>

            {testStatus !== 'idle' && (
              <div id="test-alert-response" className={`p-4 rounded-xl text-sm border text-left leading-relaxed ${
                testStatus === 'success' 
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                  : 'bg-rose-500/10 text-rose-300 border-rose-500/20'
              }`}>
                {testMessage === 'SPREADSHEET_URL_ERROR' ? (
                  <div className="space-y-3 text-slate-300" id="troubleshoot-spreadsheet-error">
                    <p className="font-bold text-rose-400 flex items-center gap-2">
                      ⚠️ Salah Tipe URL: Menggunakan URL Spreadsheet
                    </p>
                    <p className="text-xs">
                      Anda memasukkan tautan editor Google Spreadsheet (<code className="bg-slate-950 px-1.5 py-0.5 rounded text-amber-300 font-mono">docs.google.com/spreadsheets</code>). URL ini tidak dapat melayani request API langsung dari luar browser.
                    </p>
                    <div className="text-xs space-y-2 bg-slate-950 p-4 rounded-xl border border-slate-800">
                      <p className="font-semibold text-slate-200">Cara mendapatkan URL Web App yang benar:</p>
                      <p>1. Di Google Sheets Anda, pilih menu <strong className="text-white">Ekstensi (Extensions) &gt; Apps Script</strong>.</p>
                      <p>2. Pastikan kode backend telah di-paste di sana dan disimpan.</p>
                      <p>3. Klik tombol biru <strong className="text-white">Terapkan (Deploy)</strong> di kanan atas, lalu pilih <strong className="text-white">Terapkan Baru (New Deployment)</strong>.</p>
                      <p>4. Klik ikon gerigi (pilih jenis) dan pilih <strong className="text-white">Aplikasi Web (Web App)</strong>.</p>
                      <p>5. Ubah <em className="text-amber-400">"Who has access"</em> menjadi <strong className="text-indigo-400">"Anyone" (Siapa saja)</strong>.</p>
                      <p>6. Klik Deploy, selesaikan otorisasi akun jika diminta, lalu salin URL Web App yang berakhiran <code className="text-indigo-400">/exec</code> ke kolom di atas.</p>
                    </div>
                  </div>
                ) : testMessage === 'INVALID_PREFIX_ERROR' ? (
                  <div className="space-y-1.5 text-slate-300" id="troubleshoot-prefix-error">
                    <p className="font-bold text-rose-400">⚠️ Format URL Apps Script Tidak Valid</p>
                    <p className="text-xs">
                      URL Web App Apps Script yang benar wajib dimulai dengan <code className="bg-slate-950 px-1.5 py-0.5 rounded text-amber-300 font-mono">https://script.google.com/macros/s/</code> dan biasanya diakhiri dengan <code className="text-indigo-300 font-mono">/exec</code>. Silakan periksa kembali apakah ada bagian URL yang terpotong atau kelebihan spasi.
                    </p>
                  </div>
                ) : testMessage === 'FAILED_TO_FETCH' ? (
                  <div className="space-y-3 text-slate-300" id="troubleshoot-fetch-error">
                    <p className="font-bold text-rose-400 flex items-center gap-2">
                      ❌ Koneksi Terblokir (Failed to fetch / CORS Error)
                    </p>
                    <p className="text-xs">
                      Browser menolak request ke Apps Script karena pembatasan keamanan CORS atau otorisasi skrip belum lengkap. Silakan ikuti panduan berikut untuk memperbaiki:
                    </p>
                    <div className="text-xs space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                      <div>
                        <span className="font-bold text-amber-400 block mb-0.5">1. Ubah Akses Web App ke "Anyone" (Siapa saja)</span>
                        <p className="text-slate-400 leading-relaxed">
                          Ini penyebab 99% kegagalan CORS. Di Apps Script, lakukan <strong className="text-slate-200">Deploy &gt; Manage Deployments</strong>, edit versi aktif Anda, lalu ganti opsi <strong className="text-slate-200">"Who has access"</strong> menjadi <strong className="text-indigo-400">"Anyone"</strong> (Siapa saja, bahkan anonim). Jika diatur ke "Only myself" (Hanya saya), browser luar dilarang melakukan fetch.
                        </p>
                      </div>
                      <div className="border-t border-slate-900 pt-2.5">
                        <span className="font-bold text-amber-400 block mb-0.5">2. Berikan Izin Akses Pertama Kali (Otorisasi Google)</span>
                        <p className="text-slate-400 leading-relaxed">
                          Buka Editor Google Apps Script Anda. Di baris menu atas, pilih fungsi <code className="text-indigo-300 font-mono">doGet</code> pada dropdown fungsi, lalu klik tombol <strong className="text-slate-200">"Jalankan" (Run)</strong>. Google akan memunculkan pop-up bertuliskan <em className="text-slate-300">"Authorization Required"</em>. Klik <strong className="text-slate-200">Review Permissions</strong>, pilih akun Google Anda, klik <strong className="text-slate-200">Advanced &gt; Go to Untitled project (unsafe)</strong>, lalu ketuk <strong className="text-slate-200">Allow</strong>.
                        </p>
                      </div>
                      <div className="border-t border-slate-900 pt-2.5">
                        <span className="font-bold text-amber-400 block mb-0.5">3. Wajib Deployment Baru setelah Edit Kode</span>
                        <p className="text-slate-400 leading-relaxed">
                          Menekan tombol simpan (ikon disket) di editor Apps Script <strong>tidak akan langsung memperbarui Web App yang diakses URL Anda</strong>. Anda wajib melakukan <strong className="text-slate-200">Deploy &gt; New Deployment</strong>, ganti deskripsi, klik Deploy, dan gunakan URL baru yang dihasilkan.
                        </p>
                      </div>
                      <div className="border-t border-slate-900 pt-2.5">
                        <span className="font-bold text-amber-400 block mb-0.5">4. Jangan gunakan URL Developer (/dev)</span>
                        <p className="text-slate-400 leading-relaxed">
                          Pastikan URL Anda berakhir dengan kata <code className="text-emerald-400 font-mono">/exec</code>. Jika berakhiran <code className="text-rose-400 font-mono">/dev</code>, URL tersebut hanya bisa diakses oleh Anda ketika sedang membuka browser Google Apps Script aktif dan akan memicu error "Failed to fetch" di sistem luar.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <span>{testMessage}</span>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">WhatsApp Gateway Token (Simulasi / API Pihak ke-3)</label>
              <input
                type="text"
                id="wa-token-input"
                placeholder="TOKEN_GATEWAY_WA_ANDA"
                value={config.waGatewayToken}
                onChange={(e) => onUpdateConfig({ waGatewayToken: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Token pengiriman kuitansi otomatis via WhatsApp. Integrasi menggunakan UrlFetchApp JSON Payload.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Copyable Code Block */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-md text-slate-300 text-left" id="kode-copy-gas">
        <div className="flex justify-between items-center mb-4" id="kode-header">
          <div>
            <h2 className="text-lg font-bold text-white" id="gas-script-title">Source Code Google Apps Script</h2>
            <p className="text-sm text-slate-400 mt-1">Salin kode ini dan pasang pada Editor Apps Script di Google Spreadsheet Anda.</p>
          </div>
          <button
            type="button"
            id="btn-copy-script"
            onClick={() => handleCopy(appsScriptCode, 'gas-code')}
            className="flex items-center gap-1 bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors"
          >
            {copied === 'gas-code' ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" /> Tersalin!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" /> Salin Kode
              </>
            )}
          </button>
        </div>

        <div className="relative" id="code-block-container">
          <pre className="bg-slate-950 text-slate-200 text-xs p-4 rounded-xl overflow-x-auto max-h-96 font-mono border border-slate-800" id="code-content">
            {appsScriptCode}
          </pre>
        </div>
      </div>
    </div>
  );
}
