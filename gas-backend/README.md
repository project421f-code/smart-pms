# 📋 Smart-PMS Super-Lite — GAS Backend

Backend Google Apps Script (GAS) untuk sistem **Property Management System (PMS)** berbasis Google Sheets.
Frontend React terpisah ada di folder `../src/`.

---

## 📁 Struktur File

```
gas-backend/
├── Helpers.gs        — Konfigurasi global, utilitas baca/tulis sheet, session
├── Code.gs           — Entry point doGet() & doPost(), routing API
├── initDatabase.gs   — Setup 9 tab Google Sheets, menu bar, seed data
├── API_Auth.gs       — Login, logout, manajemen user
├── API_Properti.gs   — CRUD properti & auto-generate kamar
├── API_Sewa.gs       — Check-In & Check-Out atomik (dengan deposit rekonsiliasi)
├── API_Keuangan.gs   — Buku Kas, Dashboard KPI, data grafik
├── API_Fasilitas.gs  — Perbaikan aset & penanganan komplain
└── API_WhatsApp.gs   — Notifikasi WA (Fonnte) & daily trigger
```

---

## 🚀 Panduan Setup (Langkah demi Langkah)

### Langkah 1: Siapkan Google Spreadsheet

1. Buka [Google Sheets](https://sheets.google.com) dan buat Spreadsheet baru
2. Beri nama: `Smart-PMS Database`
3. Salin **ID Spreadsheet** dari URL:
   ```
   https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID]/edit
   ```

### Langkah 2: Setup Google Apps Script

1. Di Spreadsheet tadi, klik menu **Ekstensi → Apps Script**
2. Hapus semua kode default yang ada
3. Buat **9 file baru** (klik ikon `+` di panel kiri) dengan nama:
   - `Helpers`
   - `Code`
   - `initDatabase`
   - `API_Auth`
   - `API_Properti`
   - `API_Sewa`
   - `API_Keuangan`
   - `API_Fasilitas`
   - `API_WhatsApp`
4. Copy-paste isi masing-masing file `.gs` dari folder ini ke file Apps Script yang sesuai

### Langkah 3: Konfigurasi Wajib

Buka file `Helpers.gs` di Apps Script Editor dan ubah 2 baris ini:

```javascript
SPREADSHEET_ID: 'GANTI_DENGAN_ID_SPREADSHEET_ANDA', // <<< GANTI INI
WA_API_TOKEN:   'GANTI_DENGAN_TOKEN_WA_ANDA',        // <<< GANTI INI (opsional)
```

### Langkah 4: Inisialisasi Database

1. Kembali ke Google Spreadsheet (bukan Apps Script)
2. Refresh halaman — akan muncul menu **"Smart-PMS ⚙️"** di menu bar
3. Klik **Smart-PMS ⚙️ → 🗄️ Setup Database (Jalankan Pertama Kali)**
4. Tunggu proses selesai — 9 tab baru akan terbuat otomatis
5. Klik **Smart-PMS ⚙️ → 👤 Buat Akun Owner Demo**
6. Catat email dan password yang ditampilkan (`pms123`)

### Langkah 5: Deploy sebagai Web App

1. Di Apps Script Editor, klik **Deploy → New Deployment**
2. Klik ikon ⚙️ → pilih **Web App**
3. Konfigurasi:
   - **Description**: `Smart-PMS Backend v1.0`
   - **Execute as**: `Me` (akun Google Anda)
   - **Who has access**: `Anyone` ← **PENTING!**
4. Klik **Deploy** dan izinkan akses yang diminta
5. Salin **URL Web App** yang diberikan

### Langkah 6: Hubungkan ke Frontend React

1. Jalankan React app: `npm run dev` (di folder root `smart-pms-super-lite/`)
2. Di sidebar kiri, klik menu **Integrasi GAS**
3. Paste URL Web App ke kolom yang tersedia
4. Klik **Test Koneksi** — harus muncul ✅ PONG
5. Toggle **Live Mode** ke ON
6. Refresh data — data akan dimuat dari Google Sheets Anda

---

## 🔌 Referensi API

### GET Endpoints

| Parameter `?action=` | Deskripsi | Auth |
|---|---|---|
| `ping` | Health check | ❌ |
| `loadAll` | Load semua 9 tabel (single-trip) | ✅ token |

### POST Endpoints

Format body: `{ "action": "...", "payload": {...}, "token": "..." }`

#### Auth
| action | payload | Deskripsi |
|---|---|---|
| `login` | `{username_email, password}` | Login, return token |
| `logout` | — | Hapus session token |
| `getAllUsers` | — | List semua user (owner only) |
| `saveUser` | `{nama_lengkap, username_email, password?, role, id_properti?}` | Create/update user |
| `toggleUserStatus` | `{id_user}` | Hapus user |

#### Properti & Kamar
| action | payload | Deskripsi |
|---|---|---|
| `saveProperti` | `{nama_properti, alamat_properti, tipe_kos, fasilitas[], jumlah_kamar?, ...}` | Create/update properti |
| `generateKamar` | `{id_properti, jumlah_kamar, tipe_kamar, harga_per_bulan}` | Generate kamar otomatis |
| `updateKamar` | `{id_kamar, tipe_kamar?, harga_per_bulan?}` | Update data kamar |

#### Sewa
| action | payload | Deskripsi |
|---|---|---|
| `checkIn` | `{id_kamar, nama_lengkap, no_whatsapp, tanggal_masuk, skema_sewa, jumlah_bayar, deposit_awal}` | Check-in penyewa |
| `checkOut` | `{id_kamar, id_penyewa, id_sewa, tanggal_keluar, tunggakan_sewa, biaya_kerusakan}` | Check-out + rekonsiliasi |

#### Keuangan
| action | payload | Deskripsi |
|---|---|---|
| `saveTransaksi` | `{id_properti, tanggal_transaksi, kategori, deskripsi, jumlah_rp, kategori_detail?}` | Catat transaksi |
| `getDashboardStats` | `{id_properti?}` | KPI & data grafik |

#### Fasilitas
| action | payload | Deskripsi |
|---|---|---|
| `initRepair` | `{id_kamar, deskripsi_kerusakan, estimasi_biaya?}` | Set kamar Rusak |
| `completeRepair` | `{id_perbaikan, biaya_akhir_rp}` | Selesaikan perbaikan |
| `saveKomplain` | `{id_penyewa, deskripsi_masalah}` | Buat komplain |
| `completeKomplain` | `{id_komplain}` | Selesaikan komplain + WA |

---

## 📱 Setup WhatsApp Notifikasi (Fonnte)

1. Daftar di [https://fonnte.com](https://fonnte.com) dan sambungkan nomor WA Anda
2. Salin **API Token** dari dashboard Fonnte
3. Paste ke `Helpers.gs`:
   ```javascript
   WA_API_TOKEN: 'TOKEN_FONNTE_ANDA'
   ```
4. Untuk trigger pengingat otomatis, jalankan `createDailyTrigger()` dari Apps Script Editor

---

## 🔐 Credentials Default

Setelah menjalankan `seedInitialData()`:
- **Email**: Email Google Anda saat ini
- **Password**: `pms123`

> ⚠️ Ganti password setelah login pertama kali!

---

## ❓ Troubleshooting

| Error | Penyebab | Solusi |
|---|---|---|
| `Gagal membuka Spreadsheet` | SPREADSHEET_ID salah | Cek dan ganti di `Helpers.gs` |
| `Sheet tidak ditemukan` | initDatabase belum dijalankan | Klik menu Smart-PMS ⚙️ → Setup Database |
| `Sesi tidak valid` | Token expired | Login ulang di aplikasi |
| `Akses ditolak` | Role tidak sesuai | Gunakan akun dengan role yang tepat |
| `WA API Token belum diisi` | Token kosong | Isi `WA_API_TOKEN` di `Helpers.gs` |
| Test koneksi gagal | CORS / URL salah | Pastikan deploy ulang dengan "Anyone" |
