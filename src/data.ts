/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User, Properti, Kamar, Penyewa, Sewa, Transaksi, Perbaikan, Komplain, AuditLog } from './types';

export const INITIAL_USERS: User[] = [
  {
    id_user: 'usr-owner',
    nama_lengkap: 'Hendra Wijaya (Owner)',
    username_email: 'owner@gmail.com',
    password_hash: 'owner123',
    role: 'owner',
    id_properti: '',
  },
  {
    id_user: 'usr-staff1',
    nama_lengkap: 'Ahmad Fauzi (Staff Lapangan)',
    username_email: 'staff@gmail.com',
    password_hash: 'staff123',
    role: 'staff',
    id_properti: 'prop-1', // Assigned to Kost Mentari
  }
];

export const INITIAL_PROPERTIES: Properti[] = [
  {
    id_properti: 'prop-1',
    nama_properti: 'Kost Mentari',
    alamat_properti: 'Jl. Kaliurang KM 5.2, Sleman, Yogyakarta',
    tipe_kos: 'Campur',
    fasilitas: ['Wi-Fi', 'Penjaga Kos', 'Parkir Mobil', 'Dapur Bersama']
  },
  {
    id_properti: 'prop-2',
    nama_properti: 'Kost Gemilang',
    alamat_properti: 'Jl. Pogung Baru Blok F9, Sleman, Yogyakarta',
    tipe_kos: 'Putra',
    fasilitas: ['Wi-Fi', 'Dapur Bersama']
  }
];

export const INITIAL_KAMAR: Kamar[] = [
  // Kost Mentari (prop-1)
  { id_kamar: 'kam-101', id_properti: 'prop-1', nomor_kamar: '101', tipe_kamar: 'AC', harga_per_bulan: 1500000, status_kamar: 'Terpakai' },
  { id_kamar: 'kam-102', id_properti: 'prop-1', nomor_kamar: '102', tipe_kamar: 'AC', harga_per_bulan: 1500000, status_kamar: 'Kosong' },
  { id_kamar: 'kam-103', id_properti: 'prop-1', nomor_kamar: '103', tipe_kamar: 'Non-AC', harga_per_bulan: 1000000, status_kamar: 'Terpakai' },
  { id_kamar: 'kam-104', id_properti: 'prop-1', nomor_kamar: '104', tipe_kamar: 'AC', harga_per_bulan: 1500000, status_kamar: 'Rusak' },
  { id_kamar: 'kam-201', id_properti: 'prop-1', nomor_kamar: '201', tipe_kamar: 'AC', harga_per_bulan: 1600000, status_kamar: 'Kosong' },
  { id_kamar: 'kam-202', id_properti: 'prop-1', nomor_kamar: '202', tipe_kamar: 'Non-AC', harga_per_bulan: 1000000, status_kamar: 'Kosong' },

  // Kost Gemilang (prop-2)
  { id_kamar: 'kam-201-g', id_properti: 'prop-2', nomor_kamar: '101', tipe_kamar: 'AC', harga_per_bulan: 1400000, status_kamar: 'Terpakai' },
  { id_kamar: 'kam-202-g', id_properti: 'prop-2', nomor_kamar: '102', tipe_kamar: 'Non-AC', harga_per_bulan: 900000, status_kamar: 'Kosong' },
];

export const INITIAL_PENYEWA: Penyewa[] = [
  { id_penyewa: 'pen-101', id_kamar: 'kam-101', nama_lengkap: 'Aisyah Putri', no_whatsapp: '6281234567890', status_aktif: 'Aktif' },
  { id_penyewa: 'pen-103', id_kamar: 'kam-103', nama_lengkap: 'Budi Santoso', no_whatsapp: '6285712345678', status_aktif: 'Aktif' },
  { id_penyewa: 'pen-201-g', id_kamar: 'kam-201-g', nama_lengkap: 'Candra Adi', no_whatsapp: '6289988776655', status_aktif: 'Aktif' },
];

export const INITIAL_SEWA: Sewa[] = [
  {
    id_sewa: 'sew-101',
    id_penyewa: 'pen-101',
    tanggal_masuk: '2026-05-01',
    tanggal_keluar: null,
    tanggal_jatuh_tempo: '2026-08-01',
    deposit_awal: 500000
  },
  {
    id_sewa: 'sew-103',
    id_penyewa: 'pen-103',
    tanggal_masuk: '2026-05-15',
    tanggal_keluar: null,
    tanggal_jatuh_tempo: '2026-07-15',
    deposit_awal: 500000
  },
  {
    id_sewa: 'sew-201-g',
    id_penyewa: 'pen-201-g',
    tanggal_masuk: '2026-06-10',
    tanggal_keluar: null,
    tanggal_jatuh_tempo: '2026-07-10',
    deposit_awal: 300000
  }
];

// Helper to generate past dates for realistic chart tracking
export const INITIAL_TRANSAKSI: Transaksi[] = [
  // May 2026
  { id_transaksi: 'tx-101', id_properti: 'prop-1', tanggal_transaksi: '2026-05-01', kategori: 'Pemasukan', deskripsi: 'Uang Sewa Kamar 101 - Aisyah', jumlah_rp: 1500000, kategori_detail: 'Uang Sewa' },
  { id_transaksi: 'tx-102', id_properti: 'prop-1', tanggal_transaksi: '2026-05-01', kategori: 'Pemasukan', deskripsi: 'Uang Deposit Kamar 101 - Aisyah', jumlah_rp: 500000, kategori_detail: 'Deposit' },
  { id_transaksi: 'tx-103', id_properti: 'prop-1', tanggal_transaksi: '2026-05-03', kategori: 'Pengeluaran', deskripsi: 'Pembayaran Wi-Fi Bulanan', jumlah_rp: 350000, kategori_detail: 'Wi-Fi' },
  { id_transaksi: 'tx-104', id_properti: 'prop-1', tanggal_transaksi: '2026-05-05', kategori: 'Pengeluaran', deskripsi: 'Gaji Bulanan Staff (Ahmad)', jumlah_rp: 1800000, kategori_detail: 'Gaji Karyawan' },
  { id_transaksi: 'tx-105', id_properti: 'prop-1', tanggal_transaksi: '2026-05-10', kategori: 'Pengeluaran', deskripsi: 'Pembelian Token Listrik Utama', jumlah_rp: 500000, kategori_detail: 'Token Listrik' },
  { id_transaksi: 'tx-106', id_properti: 'prop-1', tanggal_transaksi: '2026-05-15', kategori: 'Pemasukan', deskripsi: 'Uang Sewa Kamar 103 - Budi', jumlah_rp: 1000000, kategori_detail: 'Uang Sewa' },
  { id_transaksi: 'tx-107', id_properti: 'prop-1', tanggal_transaksi: '2026-05-15', kategori: 'Pemasukan', deskripsi: 'Uang Deposit Kamar 103 - Budi', jumlah_rp: 500000, kategori_detail: 'Deposit' },

  // June 2026
  { id_transaksi: 'tx-201', id_properti: 'prop-1', tanggal_transaksi: '2026-06-01', kategori: 'Pemasukan', deskripsi: 'Uang Sewa Kamar 101 - Aisyah (Bulan 2)', jumlah_rp: 1500000, kategori_detail: 'Uang Sewa' },
  { id_transaksi: 'tx-202', id_properti: 'prop-1', tanggal_transaksi: '2026-06-03', kategori: 'Pengeluaran', deskripsi: 'Pembayaran Wi-Fi Bulanan', jumlah_rp: 350000, kategori_detail: 'Wi-Fi' },
  { id_transaksi: 'tx-203', id_properti: 'prop-1', tanggal_transaksi: '2026-06-05', kategori: 'Pengeluaran', deskripsi: 'Gaji Bulanan Staff (Ahmad)', jumlah_rp: 1800000, kategori_detail: 'Gaji Karyawan' },
  { id_transaksi: 'tx-204', id_properti: 'prop-1', tanggal_transaksi: '2026-06-07', kategori: 'Pengeluaran', deskripsi: 'Perbaikan Kran Bocor Kamar 102', jumlah_rp: 120000, kategori_detail: 'Biaya Perbaikan/Maintenance' },
  { id_transaksi: 'tx-205', id_properti: 'prop-1', tanggal_transaksi: '2026-06-10', kategori: 'Pengeluaran', deskripsi: 'Pembelian Token Listrik Utama', jumlah_rp: 600000, kategori_detail: 'Token Listrik' },
  { id_transaksi: 'tx-206', id_properti: 'prop-1', tanggal_transaksi: '2026-06-15', kategori: 'Pemasukan', deskripsi: 'Uang Sewa Kamar 103 - Budi (Bulan 2)', jumlah_rp: 1000000, kategori_detail: 'Uang Sewa' },

  // Kost Gemilang (prop-2) Transactions (June 2026)
  { id_transaksi: 'tx-g01', id_properti: 'prop-2', tanggal_transaksi: '2026-06-10', kategori: 'Pemasukan', deskripsi: 'Uang Sewa Kamar 101 - Candra', jumlah_rp: 1400000, kategori_detail: 'Uang Sewa' },
  { id_transaksi: 'tx-g02', id_properti: 'prop-2', tanggal_transaksi: '2026-06-10', kategori: 'Pemasukan', deskripsi: 'Uang Deposit Kamar 101 - Candra', jumlah_rp: 300000, kategori_detail: 'Deposit' },
  { id_transaksi: 'tx-g03', id_properti: 'prop-2', tanggal_transaksi: '2026-06-12', kategori: 'Pengeluaran', deskripsi: 'Iuran Kebersihan & Wi-Fi Bersama', jumlah_rp: 200000, kategori_detail: 'Wi-Fi' },
];

export const INITIAL_PERBAIKAN: Perbaikan[] = [
  {
    id_perbaikan: 'rep-001',
    id_kamar: 'kam-102',
    tanggal_mulai: '2026-06-06',
    deskripsi_kerusakan: 'Ganti Kran kamar mandi bocor',
    biaya_akhir_rp: 120000,
    status_perbaikan: 'Selesai',
    tanggal_selesai: '2026-06-07'
  },
  {
    id_perbaikan: 'rep-002',
    id_kamar: 'kam-104',
    tanggal_mulai: '2026-07-01',
    deskripsi_kerusakan: 'AC mati total, freon habis & kompresor bermasalah',
    biaya_akhir_rp: 0, // In progress
    status_perbaikan: 'Proses',
    tanggal_selesai: null
  }
];

export const INITIAL_KOMPLAIN: Komplain[] = [
  {
    id_komplain: 'com-001',
    id_penyewa: 'pen-101',
    tanggal_komplain: '2026-06-05',
    deskripsi_masalah: 'Gagand pintu kamar mandi longgar hampir lepas',
    status_penanganan: 'Selesai'
  },
  {
    id_komplain: 'com-002',
    id_penyewa: 'pen-103',
    tanggal_komplain: '2026-07-02',
    deskripsi_masalah: 'Koneksi Wi-Fi di lantai 2 sering putus-putus sejak kemarin sore',
    status_penanganan: 'Pending'
  }
];

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id_log: 'log-001',
    timestamp: '2026-05-01 09:12:04',
    id_user_pelaksana: 'usr-owner',
    nama_user_pelaksana: 'Hendra Wijaya (Owner)',
    aktivitas_detail: 'Menambahkan properti baru: Kost Mentari dan meng-generate 6 kamar default.'
  },
  {
    id_log: 'log-002',
    timestamp: '2026-05-01 10:15:22',
    id_user_pelaksana: 'usr-owner',
    nama_user_pelaksana: 'Hendra Wijaya (Owner)',
    aktivitas_detail: 'Check-In berhasil untuk Penyewa Aisyah Putri di Kamar 101 Kost Mentari.'
  },
  {
    id_log: 'log-003',
    timestamp: '2026-05-15 14:30:10',
    id_user_pelaksana: 'usr-staff1',
    nama_user_pelaksana: 'Ahmad Fauzi (Staff)',
    aktivitas_detail: 'Check-In berhasil untuk Penyewa Budi Santoso di Kamar 103 Kost Mentari.'
  },
  {
    id_log: 'log-004',
    timestamp: '2026-06-06 08:44:11',
    id_user_pelaksana: 'usr-staff1',
    nama_user_pelaksana: 'Ahmad Fauzi (Staff)',
    aktivitas_detail: 'Menginisiasi perbaikan Kamar 102 Kost Mentari: Kran kamar mandi bocor.'
  },
  {
    id_log: 'log-005',
    timestamp: '2026-06-07 16:20:00',
    id_user_pelaksana: 'usr-staff1',
    nama_user_pelaksana: 'Ahmad Fauzi (Staff)',
    aktivitas_detail: 'Menyelesaikan perbaikan Kamar 102 Kost Mentari, memposting biaya Rp120.000 ke kas.'
  },
  {
    id_log: 'log-006',
    timestamp: '2026-07-01 11:00:15',
    id_user_pelaksana: 'usr-staff1',
    nama_user_pelaksana: 'Ahmad Fauzi (Staff)',
    aktivitas_detail: 'Mengubah status Kamar 104 menjadi Rusak dan mengajukan perbaikan AC bocor.'
  }
];
