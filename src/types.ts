/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  id_user: string;
  nama_lengkap: string;
  username_email: string;
  password_hash: string;
  role: 'owner' | 'staff';
  id_properti: string; // empty if Owner; specific ID if Staff
}

export interface Properti {
  id_properti: string;
  nama_properti: string;
  alamat_properti: string;
  tipe_kos?: 'Putra' | 'Putri' | 'Campur';
  fasilitas?: string[];
}

export interface Kamar {
  id_kamar: string;
  id_properti: string;
  nomor_kamar: string;
  tipe_kamar: 'AC' | 'Non-AC';
  harga_per_bulan: number;
  status_kamar: 'Kosong' | 'Terpakai' | 'Rusak';
}

export interface Penyewa {
  id_penyewa: string;
  id_kamar: string;
  nama_lengkap: string;
  no_whatsapp: string; // 628...
  status_aktif: 'Aktif' | 'Mantan';
}

export interface Sewa {
  id_sewa: string;
  id_penyewa: string;
  tanggal_masuk: string;
  tanggal_keluar: string | null;
  tanggal_jatuh_tempo: string;
  deposit_awal: number;
}

export interface Transaksi {
  id_transaksi: string;
  id_properti: string;
  tanggal_transaksi: string;
  kategori: 'Pemasukan' | 'Pengeluaran';
  deskripsi: string;
  jumlah_rp: number;
  kategori_detail?: string; // Wi-Fi, Token Listrik, Gaji Karyawan, Biaya Perbaikan/Maintenance, dll
}

export interface Perbaikan {
  id_perbaikan: string;
  id_kamar: string;
  tanggal_mulai: string;
  deskripsi_kerusakan: string;
  biaya_akhir_rp: number;
  status_perbaikan: 'Proses' | 'Selesai';
  tanggal_selesai: string | null;
}

export interface Komplain {
  id_komplain: string;
  id_penyewa: string;
  tanggal_komplain: string;
  deskripsi_masalah: string;
  status_penanganan: 'Pending' | 'Selesai';
}

export interface AuditLog {
  id_log: string;
  timestamp: string;
  id_user_pelaksana: string;
  nama_user_pelaksana: string;
  aktivitas_detail: string;
}

export interface AppState {
  users: User[];
  propertiList: Properti[];
  kamarList: Kamar[];
  penyewaList: Penyewa[];
  sewaList: Sewa[];
  transaksiList: Transaksi[];
  perbaikanList: Perbaikan[];
  komplainList: Komplain[];
  auditLogs: AuditLog[];
}

export interface AppConfig {
  currentUserId: string;
  currentPropertyId: string; // Selected property
  isLiveMode: boolean;
  gasUrl: string;
  waGatewayToken: string;
}
