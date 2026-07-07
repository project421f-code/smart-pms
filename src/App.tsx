/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  AppState, AppConfig, Properti, Kamar, Penyewa, Sewa, Transaksi, Perbaikan, Komplain, AuditLog, User 
} from './types';
import { 
  INITIAL_USERS, INITIAL_PROPERTIES, INITIAL_KAMAR, INITIAL_PENYEWA, 
  INITIAL_SEWA, INITIAL_TRANSAKSI, INITIAL_PERBAIKAN, INITIAL_KOMPLAIN, INITIAL_AUDIT_LOGS 
} from './data';
import Dashboard from './components/Dashboard';
import PropertyManager from './components/PropertyManager';
import KamarGrid from './components/KamarGrid';
import RepairsManager from './components/RepairsManager';
import ComplaintsManager from './components/ComplaintsManager';
import AuditLogView from './components/AuditLogView';
import GasIntegrationGuide from './components/GasIntegrationGuide';

import { 
  LayoutDashboard, Home, Key, Wrench, AlertTriangle, Shield, Code, 
  UserCheck, RefreshCw, LogIn, Database, ChevronDown 
} from 'lucide-react';

export default function App() {
  // 1. App Configuration (Live Settings + Active session details)
  const [config, setConfig] = useState<AppConfig>({
    currentUserId: 'usr-owner', // Start as Owner by default
    currentPropertyId: 'prop-1', // Kost Mentari default
    isLiveMode: false,
    gasUrl: '',
    waGatewayToken: 'MOCK_TOKEN_628XX',
  });

  // 2. Relational Database State (Matches our Sheet Tabs)
  const [state, setState] = useState<AppState>({
    users: INITIAL_USERS,
    propertiList: INITIAL_PROPERTIES,
    kamarList: INITIAL_KAMAR,
    penyewaList: INITIAL_PENYEWA,
    sewaList: INITIAL_SEWA,
    transaksiList: INITIAL_TRANSAKSI,
    perbaikanList: INITIAL_PERBAIKAN,
    komplainList: INITIAL_KOMPLAIN,
    auditLogs: INITIAL_AUDIT_LOGS,
  });

  const [activeTab, setActiveTab] = useState<'dashboard' | 'properties' | 'rooms' | 'repairs' | 'complaints' | 'audit' | 'integration'>('dashboard');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 3. Sync & Load data from LocalStorage or Live GAS Web App on mount / config change
  const loadDatabase = async (isLive: boolean, url: string) => {
    setLoading(true);
    setErrorMsg(null);
    if (isLive && url) {
      try {
        const response = await fetch(url, { method: 'GET', mode: 'cors' });
        const resJson = await response.json();
        if (resJson.success && resJson.data) {
          const fetchedData = resJson.data;
          const mergedState: AppState = {
            users: fetchedData.users || INITIAL_USERS || [],
            propertiList: fetchedData.propertiList || INITIAL_PROPERTIES || [],
            kamarList: fetchedData.kamarList || INITIAL_KAMAR || [],
            penyewaList: fetchedData.penyewaList || INITIAL_PENYEWA || [],
            sewaList: fetchedData.sewaList || INITIAL_SEWA || [],
            transaksiList: fetchedData.transaksiList || INITIAL_TRANSAKSI || [],
            perbaikanList: fetchedData.perbaikanList || INITIAL_PERBAIKAN || [],
            komplainList: fetchedData.komplainList || INITIAL_KOMPLAIN || [],
            auditLogs: fetchedData.auditLogs || INITIAL_AUDIT_LOGS || [],
          };
          setState(mergedState);
          
          // Set active property if current is not found in pulled data
          const pulledProps = mergedState.propertiList;
          if (pulledProps.length > 0) {
            setConfig((prev) => {
              const hasProp = pulledProps.some((p: Properti) => p.id_properti === prev.currentPropertyId);
              if (!hasProp) {
                const nextConfig = { ...prev, currentPropertyId: pulledProps[0].id_properti };
                localStorage.setItem('smart_pms_config', JSON.stringify(nextConfig));
                return nextConfig;
              }
              return prev;
            });
          }
        } else {
          setErrorMsg(resJson.message || 'Gagal memuat database dari Apps Script.');
        }
      } catch (err: any) {
        console.error('GAS Load Error:', err);
        setErrorMsg('Gagal terhubung ke Google Apps Script (Failed to fetch). Koneksi otomatis dialihkan ke mode Demo Offline agar aplikasi tetap dapat berjalan dengan aman. Silakan buka menu "Integrasi Spreadsheet" di sebelah kiri untuk melihat panduan solusi dan melakukan perbaikan konfigurasi.');
        setConfig((prev) => {
          const fallbackConfig = { ...prev, isLiveMode: false };
          localStorage.setItem('smart_pms_config', JSON.stringify(fallbackConfig));
          return fallbackConfig;
        });
      } finally {
        setLoading(false);
      }
    } else {
      // Demo Offline Mode: Read from localStorage
      const cached = localStorage.getItem('smart_pms_db');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setState({
            users: parsed.users || INITIAL_USERS || [],
            propertiList: parsed.propertiList || INITIAL_PROPERTIES || [],
            kamarList: parsed.kamarList || INITIAL_KAMAR || [],
            penyewaList: parsed.penyewaList || INITIAL_PENYEWA || [],
            sewaList: parsed.sewaList || INITIAL_SEWA || [],
            transaksiList: parsed.transaksiList || INITIAL_TRANSAKSI || [],
            perbaikanList: parsed.perbaikanList || INITIAL_PERBAIKAN || [],
            komplainList: parsed.komplainList || INITIAL_KOMPLAIN || [],
            auditLogs: parsed.auditLogs || INITIAL_AUDIT_LOGS || [],
          });
        } catch (e) {
          console.error('Error parsing local storage:', e);
        }
      } else {
        // First-time initialize local storage with mock seed data
        localStorage.setItem('smart_pms_db', JSON.stringify(state));
      }
      setLoading(false);
    }
  };

  useEffect(() => {
    // Read config state from local storage on mount if exists
    const cachedConfig = localStorage.getItem('smart_pms_config');
    if (cachedConfig) {
      try {
        const parsed = JSON.parse(cachedConfig);
        setConfig(parsed);
        loadDatabase(parsed.isLiveMode, parsed.gasUrl);
        return;
      } catch (e) {}
    }
    loadDatabase(config.isLiveMode, config.gasUrl);
  }, []);

  // Update config state helper
  const handleUpdateConfig = (newConfig: Partial<AppConfig>) => {
    const updated = { ...config, ...newConfig };
    setConfig(updated);
    localStorage.setItem('smart_pms_config', JSON.stringify(updated));

    if (newConfig.isLiveMode !== undefined || newConfig.gasUrl !== undefined) {
      loadDatabase(updated.isLiveMode, updated.gasUrl);
    }
  };

  // State local persistence saver
  const saveStateLocal = (updatedState: AppState) => {
    setState(updatedState);
    if (!config.isLiveMode) {
      localStorage.setItem('smart_pms_db', JSON.stringify(updatedState));
    }
  };

  const getActiveUser = (): User => {
    const usersList = state.users || INITIAL_USERS || [];
    return usersList.find((u) => u.id_user === config.currentUserId) || usersList[0] || INITIAL_USERS[0];
  };

  const currentUser = getActiveUser();

  // Role switching control helper
  const handleSwitchUserRole = (userId: string) => {
    const usersList = state.users || INITIAL_USERS || [];
    const targetUser = usersList.find((u) => u.id_user === userId);
    if (!targetUser) return;

    handleUpdateConfig({
      currentUserId: userId,
      // If staff, lock property to assigned one. If owner, default back to prop-1
      currentPropertyId: targetUser.role === 'staff' ? targetUser.id_properti : 'prop-1'
    });
  };

  // Helper audit logger
  const logActivity = (actionDetail: string): AuditLog => {
    const timestampStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    return {
      id_log: 'log-' + Math.random().toString(36).substr(2, 6),
      timestamp: timestampStr,
      id_user_pelaksana: currentUser.id_user,
      nama_user_pelaksana: currentUser.nama_lengkap,
      aktivitas_detail: `${currentUser.nama_lengkap} - ${actionDetail}`,
    };
  };

  // === HANDLER AKSI DATABASE RELATIONAL ===

  // 1. Modul A: Add New Property + Generate default rooms
  const handleAddProperty = async (newProp: Properti, generatedKamar: Kamar[]) => {
    const audit = logActivity(`Membuat properti baru: ${newProp.nama_properti} dan meng-generate ${generatedKamar.length} kamar default.`);
    const updatedState: AppState = {
      ...state,
      propertiList: [...state.propertiList, newProp],
      kamarList: [...state.kamarList, ...generatedKamar],
      auditLogs: [audit, ...state.auditLogs],
    };

    saveStateLocal(updatedState);

    if (config.isLiveMode && config.gasUrl) {
      setLoading(true);
      try {
        await fetch(config.gasUrl, {
          method: 'POST',
          mode: 'cors',
          body: JSON.stringify({
            action: 'addProperty',
            id_user: currentUser.id_user,
            nama_user: currentUser.nama_lengkap,
            payload: {
              id_properti: newProp.id_properti,
              nama_properti: newProp.nama_properti,
              alamat_properti: newProp.alamat_properti,
              tipe_kos: newProp.tipe_kos,
              fasilitas: newProp.fasilitas,
              kamarGenerated: generatedKamar.map((k) => ({
                id_kamar: k.id_kamar,
                nomor_kamar: k.nomor_kamar,
                tipe_kamar: k.tipe_kamar,
                harga_per_bulan: k.harga_per_bulan,
              }))
            }
          })
        });
        await loadDatabase(true, config.gasUrl);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  // 2. Modul B: Process Check-In (Tambah Penyewa & Aktifkan Kontrak)
  const handleCheckIn = async (p: {
    id_kamar: string;
    nama_lengkap: string;
    no_whatsapp: string;
    tanggal_masuk: string;
    tanggal_jatuh_tempo: string;
    deposit_awal: number;
    harga_kamar: number;
  }) => {
    const room = state.kamarList.find((k) => k.id_kamar === p.id_kamar);
    const roomNum = room ? room.nomor_kamar : 'N/A';

    const newPenyewaId = 'pen-' + Math.random().toString(36).substr(2, 6);
    const newPenyewa: Penyewa = {
      id_penyewa: newPenyewaId,
      id_kamar: p.id_kamar,
      nama_lengkap: p.nama_lengkap,
      no_whatsapp: p.no_whatsapp,
      status_aktif: 'Aktif',
    };

    const newSewaId = 'sew-' + Math.random().toString(36).substr(2, 6);
    const newSewa: Sewa = {
      id_sewa: newSewaId,
      id_penyewa: newPenyewaId,
      tanggal_masuk: p.tanggal_masuk,
      tanggal_keluar: null,
      tanggal_jatuh_tempo: p.tanggal_jatuh_tempo,
      deposit_awal: p.deposit_awal,
    };

    const newTxId = 'tx-' + Math.random().toString(36).substr(2, 6);
    const newTx: Transaksi = {
      id_transaksi: newTxId,
      id_properti: config.currentPropertyId,
      tanggal_transaksi: p.tanggal_masuk,
      kategori: 'Pemasukan',
      deskripsi: `Pembayaran pertama Kamar ${roomNum} - ${p.nama_lengkap} (Sewa + Deposit)`,
      jumlah_rp: p.harga_kamar + p.deposit_awal,
      kategori_detail: 'Uang Sewa',
    };

    // Update Room status
    const updatedKamar = state.kamarList.map((k) => 
      k.id_kamar === p.id_kamar ? { ...k, status_kamar: 'Terpakai' as const } : k
    );

    const audit = logActivity(`Melakukan Check-In penyewa baru: ${p.nama_lengkap} di Kamar ${roomNum}`);

    const updatedState: AppState = {
      ...state,
      penyewaList: [...state.penyewaList, newPenyewa],
      sewaList: [...state.sewaList, newSewa],
      transaksiList: [...state.transaksiList, newTx],
      kamarList: updatedKamar,
      auditLogs: [audit, ...state.auditLogs],
    };

    saveStateLocal(updatedState);

    if (config.isLiveMode && config.gasUrl) {
      setLoading(true);
      try {
        await fetch(config.gasUrl, {
          method: 'POST',
          mode: 'cors',
          body: JSON.stringify({
            action: 'checkIn',
            id_user: currentUser.id_user,
            nama_user: currentUser.nama_lengkap,
            payload: {
              id_penyewa: newPenyewaId,
              id_kamar: p.id_kamar,
              nomor_kamar: roomNum,
              nama_lengkap: p.nama_lengkap,
              no_whatsapp: p.no_whatsapp,
              id_sewa: newSewaId,
              tanggal_masuk: p.tanggal_masuk,
              tanggal_jatuh_tempo: p.tanggal_jatuh_tempo,
              deposit_awal: p.deposit_awal,
              harga_kamar: p.harga_kamar,
              id_properti: config.currentPropertyId,
            }
          })
        });
        await loadDatabase(true, config.gasUrl);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  // 3. Modul B: Process Check-Out (Reconciliation)
  const handleCheckOut = async (p: {
    id_kamar: string;
    id_penyewa: string;
    id_sewa: string;
    nama_lengkap: string;
    tanggal_keluar: string;
    denda: number;
    sisa_refund: number;
  }) => {
    const room = state.kamarList.find((k) => k.id_kamar === p.id_kamar);
    const roomNum = room ? room.nomor_kamar : 'N/A';

    // 1. Update Penyewa status
    const updatedPenyewa = state.penyewaList.map((ten) => 
      ten.id_penyewa === p.id_penyewa ? { ...ten, status_aktif: 'Mantan' as const } : ten
    );

    // 2. Update Sewa status
    const updatedSewa = state.sewaList.map((sew) => 
      sew.id_sewa === p.id_sewa ? { ...sew, tanggal_keluar: p.tanggal_keluar } : sew
    );

    // 3. Update Kamar status back to Kosong
    const updatedKamar = state.kamarList.map((k) => 
      k.id_kamar === p.id_kamar ? { ...k, status_kamar: 'Kosong' as const } : k
    );

    // 4. Record new transaction for Denda if > 0
    const newTxs: Transaksi[] = [];
    if (p.denda > 0) {
      newTxs.push({
        id_transaksi: 'tx-' + Math.random().toString(36).substr(2, 6),
        id_properti: config.currentPropertyId,
        tanggal_transaksi: p.tanggal_keluar,
        kategori: 'Pemasukan',
        deskripsi: `Denda kerusakan/tunggakan Check-Out Kamar ${roomNum} - ${p.nama_lengkap}`,
        jumlah_rp: p.denda,
        kategori_detail: 'Biaya Perbaikan/Maintenance',
      });
    }

    // 5. Record refund expense transaction if returned > 0
    if (p.sisa_refund > 0) {
      newTxs.push({
        id_transaksi: 'tx-' + Math.random().toString(36).substr(2, 6),
        id_properti: config.currentPropertyId,
        tanggal_transaksi: p.tanggal_keluar,
        kategori: 'Pengeluaran',
        deskripsi: `Pengembalian Sisa Deposit Kamar ${roomNum} - ${p.nama_lengkap}`,
        jumlah_rp: p.sisa_refund,
        kategori_detail: 'Deposit',
      });
    }

    const audit = logActivity(`Memproses Check-Out penyewa ${p.nama_lengkap} dari Kamar ${roomNum}. Sisa refund: Rp${p.sisa_refund}`);

    const updatedState: AppState = {
      ...state,
      penyewaList: updatedPenyewa,
      sewaList: updatedSewa,
      kamarList: updatedKamar,
      transaksiList: [...state.transaksiList, ...newTxs],
      auditLogs: [audit, ...state.auditLogs],
    };

    saveStateLocal(updatedState);

    if (config.isLiveMode && config.gasUrl) {
      setLoading(true);
      try {
        await fetch(config.gasUrl, {
          method: 'POST',
          mode: 'cors',
          body: JSON.stringify({
            action: 'checkOut',
            id_user: currentUser.id_user,
            nama_user: currentUser.nama_lengkap,
            payload: {
              id_penyewa: p.id_penyewa,
              id_sewa: p.id_sewa,
              tanggal_keluar: p.tanggal_keluar,
              denda: p.denda,
              sisa_refund: p.sisa_refund,
              id_kamar: p.id_kamar,
              nomor_kamar: roomNum,
              nama_lengkap: p.nama_lengkap,
              id_properti: config.currentPropertyId,
            }
          })
        });
        await loadDatabase(true, config.gasUrl);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  // 4. Modul C: Inisiasi Kamar Rusak (Fase Inisiasi)
  const handleSetRusak = async (id_kamar: string, deskripsi: string) => {
    const room = state.kamarList.find((k) => k.id_kamar === id_kamar);
    const roomNum = room ? room.nomor_kamar : 'N/A';

    const newPerbaikanId = 'rep-' + Math.random().toString(36).substr(2, 6);
    const newPerbaikan: Perbaikan = {
      id_perbaikan: newPerbaikanId,
      id_kamar: id_kamar,
      tanggal_mulai: new Date().toISOString().split('T')[0],
      deskripsi_kerusakan: deskripsi,
      biaya_akhir_rp: 0,
      status_perbaikan: 'Proses',
      tanggal_selesai: null,
    };

    // Update Room status to Rusak
    const updatedKamar = state.kamarList.map((k) => 
      k.id_kamar === id_kamar ? { ...k, status_kamar: 'Rusak' as const } : k
    );

    const audit = logActivity(`Melaporkan kerusakan Kamar ${roomNum}: ${deskripsi}`);

    const updatedState: AppState = {
      ...state,
      kamarList: updatedKamar,
      perbaikanList: [newPerbaikan, ...state.perbaikanList],
      auditLogs: [audit, ...state.auditLogs],
    };

    saveStateLocal(updatedState);

    if (config.isLiveMode && config.gasUrl) {
      setLoading(true);
      try {
        await fetch(config.gasUrl, {
          method: 'POST',
          mode: 'cors',
          body: JSON.stringify({
            action: 'initRepair',
            id_user: currentUser.id_user,
            nama_user: currentUser.nama_lengkap,
            payload: {
              id_perbaikan: newPerbaikanId,
              id_kamar: id_kamar,
              nomor_kamar: roomNum,
              tanggal_mulai: newPerbaikan.tanggal_mulai,
              deskripsi_kerusakan: deskripsi,
            }
          })
        });
        await loadDatabase(true, config.gasUrl);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  // 5. Modul C: Selesaikan Perbaikan (Fase Penyelesaian)
  const handleCompleteRepair = async (p: {
    id_perbaikan: string;
    id_kamar: string;
    biaya_akhir: number;
    tanggal_selesai: string;
    deskripsi_kerusakan: string;
  }) => {
    const room = state.kamarList.find((k) => k.id_kamar === p.id_kamar);
    const roomNum = room ? room.nomor_kamar : 'N/A';

    // 1. Update tb_perbaikan
    const updatedPerbaikan = state.perbaikanList.map((rep) => 
      rep.id_perbaikan === p.id_perbaikan 
        ? { ...rep, status_perbaikan: 'Selesai' as const, biaya_akhir_rp: p.biaya_akhir, tanggal_selesai: p.tanggal_selesai } 
        : rep
    );

    // 2. Post expense to tb_transaksi
    const newTxId = 'tx-' + Math.random().toString(36).substr(2, 6);
    const newTx: Transaksi = {
      id_transaksi: newTxId,
      id_properti: config.currentPropertyId,
      tanggal_transaksi: p.tanggal_selesai,
      kategori: 'Pengeluaran',
      deskripsi: `Biaya perbaikan Kamar ${roomNum} (${p.deskripsi_kerusakan})`,
      jumlah_rp: p.biaya_akhir,
      kategori_detail: 'Biaya Perbaikan/Maintenance',
    };

    // 3. Revert Kamar back to Kosong
    const updatedKamar = state.kamarList.map((k) => 
      k.id_kamar === p.id_kamar ? { ...k, status_kamar: 'Kosong' as const } : k
    );

    const audit = logActivity(`Menyelesaikan perbaikan Kamar ${roomNum}. Biaya: Rp${p.biaya_akhir}`);

    const updatedState: AppState = {
      ...state,
      perbaikanList: updatedPerbaikan,
      transaksiList: [...state.transaksiList, newTx],
      kamarList: updatedKamar,
      auditLogs: [audit, ...state.auditLogs],
    };

    saveStateLocal(updatedState);

    if (config.isLiveMode && config.gasUrl) {
      setLoading(true);
      try {
        await fetch(config.gasUrl, {
          method: 'POST',
          mode: 'cors',
          body: JSON.stringify({
            action: 'completeRepair',
            id_user: currentUser.id_user,
            nama_user: currentUser.nama_lengkap,
            payload: {
              id_perbaikan: p.id_perbaikan,
              id_kamar: p.id_kamar,
              nomor_kamar: roomNum,
              biaya_akhir: p.biaya_akhir,
              tanggal_selesai: p.tanggal_selesai,
              deskripsi_kerusakan: p.deskripsi_kerusakan,
              id_properti: config.currentPropertyId,
            }
          })
        });
        await loadDatabase(true, config.gasUrl);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  // 6. Modul D: Tambah Komplain Baru
  const handleAddComplaint = async (p: {
    id_penyewa: string;
    deskripsi_masalah: string;
    tanggal_komplain: string;
    nama_penyewa: string;
  }) => {
    const newCompId = 'com-' + Math.random().toString(36).substr(2, 6);
    const newComplaint: Komplain = {
      id_komplain: newCompId,
      id_penyewa: p.id_penyewa,
      tanggal_komplain: p.tanggal_komplain,
      deskripsi_masalah: p.deskripsi_masalah,
      status_penanganan: 'Pending',
    };

    const audit = logActivity(`Mencatat komplain baru dari penyewa ${p.nama_penyewa}: ${p.deskripsi_masalah}`);

    const updatedState: AppState = {
      ...state,
      komplainList: [newComplaint, ...state.komplainList],
      auditLogs: [audit, ...state.auditLogs],
    };

    saveStateLocal(updatedState);

    if (config.isLiveMode && config.gasUrl) {
      setLoading(true);
      try {
        await fetch(config.gasUrl, {
          method: 'POST',
          mode: 'cors',
          body: JSON.stringify({
            action: 'addComplaint',
            id_user: currentUser.id_user,
            nama_user: currentUser.nama_lengkap,
            payload: {
              id_komplain: newCompId,
              id_penyewa: p.id_penyewa,
              nama_penyewa: p.nama_penyewa,
              tanggal_komplain: p.tanggal_komplain,
              deskripsi_masalah: p.deskripsi_masalah,
            }
          })
        });
        await loadDatabase(true, config.gasUrl);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  // 7. Modul D: Selesaikan Komplain
  const handleResolveComplaint = async (id_komplain: string, deskripsi: string, tenantName: string, waNum: string) => {
    const updatedComplaint = state.komplainList.map((comp) => 
      comp.id_komplain === id_komplain ? { ...comp, status_penanganan: 'Selesai' as const } : comp
    );

    const audit = logActivity(`Menyelesaikan keluhan penyewa ${tenantName}: "${deskripsi}"`);

    const updatedState: AppState = {
      ...state,
      komplainList: updatedComplaint,
      auditLogs: [audit, ...state.auditLogs],
    };

    saveStateLocal(updatedState);

    if (config.isLiveMode && config.gasUrl) {
      setLoading(true);
      try {
        await fetch(config.gasUrl, {
          method: 'POST',
          mode: 'cors',
          body: JSON.stringify({
            action: 'resolveComplaint',
            id_user: currentUser.id_user,
            nama_user: currentUser.nama_lengkap,
            payload: {
              id_komplain: id_komplain,
              deskripsi_masalah: deskripsi,
            }
          })
        });
        await loadDatabase(true, config.gasUrl);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans text-slate-800" id="smart-pms-app-root">
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className="w-full md:w-64 bg-slate-950 text-slate-200 shrink-0 border-r border-slate-900 flex flex-col justify-between" id="app-sidebar">
        <div>
          {/* Logo Brand Header */}
          <div className="p-6 border-b border-slate-900 flex items-center gap-3">
            <div className="bg-indigo-600 text-white p-2 rounded-lg">
              <Database className="w-5 h-5" />
            </div>
            <div className="text-left">
              <h1 className="font-extrabold text-white text-sm tracking-wide">Smart-PMS Lite</h1>
              <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest font-mono">
                {config.isLiveMode ? 'Spreadsheet DB' : 'Demo LocalDB'}
              </span>
            </div>
          </div>

          {/* Sidebar Menu Links */}
          <nav className="p-4 space-y-1.5" id="sidebar-nav">
            {[
              { id: 'dashboard', label: 'Dashboard Analitik', icon: LayoutDashboard },
              { id: 'properties', label: 'Kelola Properti', icon: Home, adminOnly: true },
              { id: 'rooms', label: 'Status & Penghuni', icon: Key },
              { id: 'repairs', label: 'Fasilitas Rusak', icon: Wrench },
              { id: 'complaints', label: 'Komplain Penyewa', icon: AlertTriangle },
              { id: 'audit', label: 'Audit Log Keamanan', icon: Shield },
              { id: 'integration', label: 'Integrasi Spreadsheet', icon: Code }
            ].map((menu) => {
              if (menu.adminOnly && currentUser.role !== 'owner') return null;
              const IconComp = menu.icon;
              const isActive = activeTab === menu.id;
              return (
                <button
                  key={menu.id}
                  type="button"
                  id={`nav-link-${menu.id}`}
                  onClick={() => setActiveTab(menu.id as any)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-all text-left ${
                    isActive
                      ? 'bg-indigo-600 text-white font-bold shadow-sm'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  <IconComp className="w-4 h-4 shrink-0" />
                  <span>{menu.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Session Role Switcher bottom drawer */}
        <div className="p-4 border-t border-slate-900 bg-slate-950" id="sidebar-role-panel">
          <div className="bg-slate-900 rounded-xl p-3 border border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="bg-indigo-900 text-indigo-300 p-1.5 rounded-full shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0 flex-1">
                <span className="text-[9px] text-slate-500 uppercase font-black block tracking-wider">Akses Masuk Aktif</span>
                <span className="text-xs font-bold text-white block truncate">{currentUser.nama_lengkap}</span>
                <span className="text-[10px] text-indigo-400 capitalize block font-mono">{currentUser.role}</span>
              </div>
            </div>

            <div className="mt-3 space-y-1" id="role-switches">
              <span className="text-[9px] text-slate-500 uppercase font-bold block mb-1">Simulasi Hak Akses (PRD):</span>
              {state.users.map((u) => (
                <button
                  key={u.id_user}
                  type="button"
                  onClick={() => handleSwitchUserRole(u.id_user)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-[10px] font-semibold block transition-colors ${
                    config.currentUserId === u.id_user
                      ? 'bg-indigo-600 text-white font-bold'
                      : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  🔓 {u.nama_lengkap.replace(' (Owner)', '').replace(' (Staff Lapangan)', '')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT MAIN CORE DASHBOARD BODY */}
      <main className="flex-1 flex flex-col min-w-0" id="app-main">
        {/* Top bar control menu header */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shrink-0" id="app-topbar">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-slate-900" id="active-tab-title">
              {activeTab === 'dashboard' && 'Dashboard Analitik Properti'}
              {activeTab === 'properties' && 'Manajemen Portofolio Kos'}
              {activeTab === 'rooms' && 'Manajemen Kamar & Siklus Sewa'}
              {activeTab === 'repairs' && 'Log & Penanganan Perbaikan'}
              {activeTab === 'complaints' && 'Komplain & Pengaduan Fasilitas'}
              {activeTab === 'audit' && 'Buku Log Audit Keamanan'}
              {activeTab === 'integration' && 'Integrasi Database Google Sheets'}
            </h2>

            {loading && (
              <span className="flex items-center gap-1.5 text-xs text-indigo-600 font-semibold animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Sinkronisasi...
              </span>
            )}
          </div>

          {/* Quick switcher property dropdown always accessible as per Modul A PRD */}
          <div className="flex items-center gap-3 self-end sm:self-auto" id="topbar-prop-switcher">
            <span className="text-xs text-slate-400 font-semibold hidden md:inline">Ganti Properti:</span>
            <div className="relative inline-block text-left" id="dropdown-property-wrapper">
              <select
                id="select-active-property"
                value={config.currentPropertyId}
                disabled={currentUser.role === 'staff'} // Locked if Staff as per PRD
                onChange={(e) => handleUpdateConfig({ currentPropertyId: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold bg-white text-slate-800 shadow-xs focus:border-indigo-500 focus:outline-none appearance-none pr-8 cursor-pointer disabled:bg-slate-50 disabled:text-slate-400"
              >
                {state.propertiList.map((p) => (
                  <option key={p.id_properti} value={p.id_properti}>
                    🏢 {p.nama_properti} ({p.tipe_kos || 'Campur'})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-3 pointer-events-none" />
            </div>

            {currentUser.role === 'staff' && (
              <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-1 rounded font-semibold shrink-0">
                Akses Dikunci Lapangan
              </span>
            )}
          </div>
        </header>

        {/* Global Connection Warning Box */}
        {errorMsg && (
          <div id="live-connection-error-alert" className="mx-6 mt-6 p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center justify-between">
            <span>⚠️ {errorMsg}</span>
            <button
              onClick={() => setErrorMsg(null)}
              className="font-bold underline shrink-0"
            >
              Abaikan
            </button>
          </div>
        )}

        {/* Interactive content rendering area based on current selected tab */}
        <div className="flex-1 p-6 overflow-y-auto" id="tab-viewport">
          {activeTab === 'dashboard' && (
            <Dashboard 
              kamarList={state.kamarList}
              transaksiList={state.transaksiList}
              propertiList={state.propertiList}
              penyewaList={state.penyewaList}
              sewaList={state.sewaList}
              currentPropertyId={config.currentPropertyId}
              userRole={currentUser.role}
            />
          )}

          {activeTab === 'properties' && currentUser.role === 'owner' && (
            <PropertyManager
              propertiList={state.propertiList}
              onAddProperty={handleAddProperty}
              currentPropertyId={config.currentPropertyId}
              onSelectProperty={(id) => handleUpdateConfig({ currentPropertyId: id })}
              userRole={currentUser.role}
            />
          )}

          {activeTab === 'rooms' && (
            <KamarGrid
              kamarList={state.kamarList}
              penyewaList={state.penyewaList}
              sewaList={state.sewaList}
              currentPropertyId={config.currentPropertyId}
              onCheckIn={handleCheckIn}
              onCheckOut={handleCheckOut}
              onSetRusak={handleSetRusak}
            />
          )}

          {activeTab === 'repairs' && (
            <RepairsManager
              perbaikanList={state.perbaikanList}
              kamarList={state.kamarList}
              currentPropertyId={config.currentPropertyId}
              onCompleteRepair={handleCompleteRepair}
            />
          )}

          {activeTab === 'complaints' && (
            <ComplaintsManager
              komplainList={state.komplainList}
              penyewaList={state.penyewaList}
              kamarList={state.kamarList}
              currentPropertyId={config.currentPropertyId}
              onAddComplaint={handleAddComplaint}
              onResolveComplaint={handleResolveComplaint}
            />
          )}

          {activeTab === 'audit' && (
            <AuditLogView logs={state.auditLogs} />
          )}

          {activeTab === 'integration' && (
            <GasIntegrationGuide
              config={config}
              onUpdateConfig={handleUpdateConfig}
              auditLogsCount={state.auditLogs.length}
            />
          )}
        </div>
      </main>
    </div>
  );
}
