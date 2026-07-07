/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Kamar, Penyewa, Sewa } from '../types';
import { Smartphone, Check, User, Calendar, LogOut, ShieldAlert, Key, MessageSquare, Plus, CheckSquare } from 'lucide-react';

interface KamarGridProps {
  kamarList: Kamar[];
  penyewaList: Penyewa[];
  sewaList: Sewa[];
  currentPropertyId: string;
  onCheckIn: (p: {
    id_kamar: string;
    nama_lengkap: string;
    no_whatsapp: string;
    tanggal_masuk: string;
    tanggal_jatuh_tempo: string;
    deposit_awal: number;
    harga_kamar: number;
  }) => void;
  onCheckOut: (p: {
    id_kamar: string;
    id_penyewa: string;
    id_sewa: string;
    nama_lengkap: string;
    tanggal_keluar: string;
    denda: number;
    sisa_refund: number;
  }) => void;
  onSetRusak: (id_kamar: string, deskripsi: string) => void;
}

export default function KamarGrid({
  kamarList,
  penyewaList,
  sewaList,
  currentPropertyId,
  onCheckIn,
  onCheckOut,
  onSetRusak
}: KamarGridProps) {
  // Filters rooms for the currently selected property
  const activeRooms = kamarList.filter((k) => k.id_properti === currentPropertyId);

  // States for Modals
  const [selectedRoom, setSelectedRoom] = useState<Kamar | null>(null);
  const [modalType, setModalType] = useState<'checkin' | 'checkout' | 'details' | null>(null);

  // Check-In Form State
  const [namaPenyewa, setNamaPenyewa] = useState('');
  const [noWhatsapp, setNoWhatsapp] = useState('628');
  const [tanggalMasuk, setTanggalMasuk] = useState(new Date().toISOString().split('T')[0]);
  const [deposit, setDeposit] = useState(500000);

  // Check-Out Form State
  const [tanggalKeluar, setTanggalKeluar] = useState(new Date().toISOString().split('T')[0]);
  const [denda, setDenda] = useState(0);
  const [keteranganDenda, setKeteranganDenda] = useState('');

  // Repair State
  const [deskripsiRusak, setDeskripsiRusak] = useState('');

  // WA Simulation Alert State
  const [waNotification, setWaNotification] = useState<string | null>(null);

  const handleOpenRoom = (room: Kamar) => {
    setSelectedRoom(room);
    if (room.status_kamar === 'Kosong') {
      setModalType('checkin');
      setNamaPenyewa('');
      setNoWhatsapp('628');
      setDeposit(500000);
    } else if (room.status_kamar === 'Terpakai') {
      setModalType('details');
      setDenda(0);
      setKeteranganDenda('');
    }
  };

  const executeCheckInSubmit = () => {
    if (!selectedRoom) return;
    if (!namaPenyewa.trim()) {
      alert('Nama lengkap penyewa wajib diisi!');
      return;
    }
    if (!noWhatsapp.startsWith('628') || noWhatsapp.length < 10) {
      alert('Masukkan nomor WhatsApp yang valid berformat E.164 (misal: 6281234567890)');
      return;
    }

    // Auto-calculate Due Date (H+30)
    const dateMasuk = new Date(tanggalMasuk);
    const dateJatuhTempo = new Date(dateMasuk);
    dateJatuhTempo.setDate(dateJatuhTempo.getDate() + 30);
    const dateJatuhTempoStr = dateJatuhTempo.toISOString().split('T')[0];

    // Fire callback
    onCheckIn({
      id_kamar: selectedRoom.id_kamar,
      nama_lengkap: namaPenyewa,
      no_whatsapp: noWhatsapp,
      tanggal_masuk: tanggalMasuk,
      tanggal_jatuh_tempo: dateJatuhTempoStr,
      deposit_awal: deposit,
      harga_kamar: selectedRoom.harga_per_bulan,
    });

    // Trigger WhatsApp notification popup simulator
    const message = `Halo ${namaPenyewa}, selamat datang di Smart-PMS. Pembayaran pertama sebesar Rp${(selectedRoom.harga_per_bulan + deposit).toLocaleString('id-ID')} (Sewa + Deposit) telah kami terima. Anda resmi menempati Kamar ${selectedRoom.nomor_kamar} mulai tanggal ${tanggalMasuk}. Terima kasih!`;
    setWaNotification(message);

    setModalType(null);
    setSelectedRoom(null);
  };

  const executeCheckOutSubmit = (tenant: Penyewa, contract: Sewa) => {
    if (!selectedRoom) return;

    // Reconciliation Calculation
    // Refund = Deposit - Denda
    const refund = Math.max(0, contract.deposit_awal - denda);

    onCheckOut({
      id_kamar: selectedRoom.id_kamar,
      id_penyewa: tenant.id_penyewa,
      id_sewa: contract.id_sewa,
      nama_lengkap: tenant.nama_lengkap,
      tanggal_keluar: tanggalKeluar,
      denda: denda,
      sisa_refund: refund,
    });

    // Trigger WhatsApp notification popup simulator
    const message = `Halo ${tenant.nama_lengkap}, kuitansi digital penutupan kontrak Kamar ${selectedRoom.nomor_kamar} berhasil diterbitkan. Sisa deposit Anda sebesar Rp${refund.toLocaleString('id-ID')} telah dikembalikan/direkonsiliasi. Terima kasih telah menyewa bersama kami!`;
    setWaNotification(message);

    setModalType(null);
    setSelectedRoom(null);
  };

  const handleApplySetRusak = () => {
    if (!selectedRoom || !deskripsiRusak.trim()) {
      alert('Deskripsi kerusakan wajib diisi untuk mengunci kamar!');
      return;
    }
    onSetRusak(selectedRoom.id_kamar, deskripsiRusak);
    alert(`Kamar ${selectedRoom.nomor_kamar} berhasil diset Rusak dan dikunci dari pendaftaran Check-In.`);
    setModalType(null);
    setSelectedRoom(null);
    setDeskripsiRusak('');
  };

  return (
    <div className="space-y-6 text-slate-300" id="kamar-grid-root">
      {/* WA Notification Toast Simulator */}
      {waNotification && (
        <div id="wa-simulator-toast" className="bg-slate-900 text-white rounded-2xl p-5 shadow-xl border border-emerald-500/30 animate-fade-in flex items-start gap-3">
          <MessageSquare className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs w-full text-left">
            <span className="font-bold block text-sm text-emerald-400">🟢 WhatsApp Gateway API Triggered!</span>
            <p className="mt-2 font-mono bg-slate-950 p-3 rounded border border-slate-800 text-emerald-300">{waNotification}</p>
            <button
              onClick={() => setWaNotification(null)}
              className="mt-3 text-emerald-400 underline font-bold hover:text-emerald-300"
            >
              Tutup Notifikasi
            </button>
          </div>
        </div>
      )}

      {/* Grid Rooms */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-md" id="kamar-cards-container">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="text-left">
            <h2 className="text-lg font-bold text-white" id="kamar-section-title">Status Kapasitas Kamar Fisik</h2>
            <p className="text-sm text-slate-400 mt-1">Klik salah satu kamar di bawah untuk proses Check-In, Check-Out, atau set Rusak.</p>
          </div>
          <div className="flex gap-4 text-xs font-semibold text-slate-400" id="kamar-legends">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span> Kosong</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span> Terpakai</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span> Rusak</span>
          </div>
        </div>

        {activeRooms.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-slate-800 bg-slate-950/20 rounded-2xl" id="kamar-empty">
            <p className="text-slate-400 text-sm">Belum ada kamar terdaftar untuk properti ini. Silakan tambahkan properti baru dengan wizard atau generate kamar.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4" id="kamar-grid-layout">
            {activeRooms.map((room) => {
              const activeTenant = penyewaList.find((p) => p.id_kamar === room.id_kamar && p.status_aktif === 'Aktif');
              
              const statusColor = 
                room.status_kamar === 'Kosong' 
                  ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/40' 
                  : room.status_kamar === 'Terpakai' 
                  ? 'border-indigo-500/20 bg-indigo-500/5 text-indigo-300 hover:bg-indigo-500/10 hover:border-indigo-500/40' 
                  : 'border-rose-500/20 bg-rose-500/5 text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/40';
              
              const bulletColor = 
                room.status_kamar === 'Kosong' 
                  ? 'bg-emerald-500' 
                  : room.status_kamar === 'Terpakai' 
                  ? 'bg-indigo-500' 
                  : 'bg-rose-500';

              return (
                <div
                  key={room.id_kamar}
                  id={`room-card-${room.id_kamar}`}
                  onClick={() => handleOpenRoom(room)}
                  className={`border rounded-2xl p-4.5 cursor-pointer transition-all flex flex-col justify-between h-36 ${statusColor}`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-extrabold text-xl tracking-tight text-white">{room.nomor_kamar}</span>
                    <span className={`w-2.5 h-2.5 rounded-full ${bulletColor} shadow-md`}></span>
                  </div>
                  
                  <div className="mt-2 text-left">
                    <span className="text-[9px] font-bold block uppercase tracking-widest text-slate-500">
                      Tipe {room.tipe_kamar}
                    </span>
                    <span className="text-xs font-black block mt-0.5 text-white">
                      Rp{room.harga_per_bulan.toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="mt-auto pt-2 border-t border-slate-800/40 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-medium truncate max-w-[80%]">
                      {activeTenant ? activeTenant.nama_lengkap : room.status_kamar}
                    </span>
                    {activeTenant && <User className="w-3 h-3 text-indigo-400 shrink-0" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Check-In Modal */}
      {modalType === 'checkin' && selectedRoom && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" id="modal-checkin">
          <div className="bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-800 overflow-hidden text-slate-200">
            <div className="bg-slate-950 p-5 text-white border-b border-slate-800 text-left">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-400" /> Formulir Check-In: Kamar {selectedRoom.nomor_kamar}
              </h3>
              <p className="text-xs text-slate-400 mt-1">Isi formulir untuk mengaktifkan kontrak dan mencatat penerimaan sewa pertama.</p>
            </div>

            <div className="p-6 space-y-4 text-left" id="checkin-form">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Nama Lengkap Penghuni</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    id="checkin-nama"
                    placeholder="Nama Lengkap Sesuai KTP"
                    value={namaPenyewa}
                    onChange={(e) => setNamaPenyewa(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 pl-10 pr-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5 font-mono">No. WhatsApp (Wajib Format 628...)</label>
                <div className="relative">
                  <Smartphone className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    id="checkin-wa"
                    placeholder="62812xxxxxx"
                    value={noWhatsapp}
                    onChange={(e) => setNoWhatsapp(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 pl-10 pr-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5 italic">Format harus diawali dengan angka 628 tanpa tanda hubung (-) atau spasi.</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Tanggal Masuk</label>
                  <div className="relative">
                    <Calendar className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                    <input
                      type="date"
                      id="checkin-tanggal-masuk"
                      value={tanggalMasuk}
                      onChange={(e) => setTanggalMasuk(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 pl-10 pr-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Deposit Awal (Rp)</label>
                  <div className="relative">
                    <Key className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                    <input
                      type="number"
                      id="checkin-deposit"
                      value={deposit}
                      onChange={(e) => setDeposit(parseInt(e.target.value) || 0)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 pl-10 pr-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-slate-950/60 rounded-xl p-4 border border-slate-800 text-xs space-y-2">
                <div className="flex justify-between text-slate-400">
                  <span>Biaya Sewa Kamar:</span>
                  <span className="font-bold text-slate-200">Rp{selectedRoom.harga_per_bulan.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Uang Deposit Awal:</span>
                  <span className="font-bold text-slate-200">Rp{deposit.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between text-slate-200 border-t border-slate-800 pt-2 font-bold text-sm">
                  <span>Total Bayar Pertama:</span>
                  <span className="text-indigo-400">Rp{(selectedRoom.harga_per_bulan + deposit).toLocaleString('id-ID')}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-950/40 px-6 py-4 border-t border-slate-800/60 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => { setModalType(null); setSelectedRoom(null); }}
                className="px-4 py-2 rounded-lg border border-slate-800 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition-all bg-slate-950"
              >
                Batal
              </button>
              <button
                type="button"
                id="btn-confirm-checkin"
                onClick={executeCheckInSubmit}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-lg text-xs font-semibold transition-all shadow-sm flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> Simpan & Aktifkan Kontrak
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Details & Check-Out Modal */}
      {modalType === 'details' && selectedRoom && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" id="modal-details">
          {(() => {
            const activeTenant = penyewaList.find((p) => p.id_kamar === selectedRoom.id_kamar && p.status_aktif === 'Aktif');
            const activeContract = sewaList.find((s) => s.id_penyewa === activeTenant?.id_penyewa && s.tanggal_keluar === null);

            return (
              <div className="bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-800 overflow-hidden text-slate-200">
                <div className="bg-slate-950 p-5 text-white flex justify-between items-center border-b border-slate-800 text-left">
                  <div>
                    <h3 className="font-bold text-lg">Profil Hunian: Kamar {selectedRoom.nomor_kamar}</h3>
                    <p className="text-xs text-slate-400">Informasi penyewa dan kontrol kontrak operasional.</p>
                  </div>
                  <span className="bg-indigo-500/10 text-indigo-400 text-xs font-bold px-3 py-1 rounded-full border border-indigo-500/20">
                    Terisi
                  </span>
                </div>

                <div className="p-6 space-y-5 text-left" id="occupied-details-body">
                  {/* Tenant Basic Info */}
                  {activeTenant && activeContract ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-800/80 text-xs">
                          <span className="text-slate-500 block mb-0.5 uppercase tracking-wider text-[10px]">Nama Penyewa</span>
                          <span className="font-bold text-slate-200 text-sm flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" /> {activeTenant.nama_lengkap}
                          </span>
                        </div>
                        <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-800/80 text-xs font-mono">
                          <span className="text-slate-500 block mb-0.5 uppercase tracking-wider text-[10px]">No. WhatsApp</span>
                          <span className="font-bold text-slate-200 flex items-center gap-1">
                            <Smartphone className="w-3.5 h-3.5 text-indigo-400 shrink-0" /> {activeTenant.no_whatsapp}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-800/80 text-xs">
                          <span className="text-slate-500 block mb-0.5 uppercase tracking-wider text-[10px]">Tanggal Masuk</span>
                          <span className="font-bold text-slate-200">{activeContract.tanggal_masuk}</span>
                        </div>
                        <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-800/80 text-xs">
                          <span className="text-amber-500/80 block mb-0.5 uppercase tracking-wider text-[10px] font-bold">Jatuh Tempo Tagihan</span>
                          <span className="font-bold text-amber-400 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" /> {activeContract.tanggal_jatuh_tempo}
                          </span>
                        </div>
                      </div>

                      <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-800/80 text-xs flex justify-between items-center">
                        <div>
                          <span className="text-slate-500 block uppercase tracking-wider text-[10px]">Deposit Tersimpan</span>
                          <span className="font-bold text-indigo-400 text-sm">Rp{activeContract.deposit_awal.toLocaleString('id-ID')}</span>
                        </div>
                        <span className="text-[10px] bg-indigo-500/10 text-indigo-400 font-bold px-2.5 py-0.5 rounded border border-indigo-500/20">Dapat Dikembalikan</span>
                      </div>

                      {/* Checkout Input Drawer */}
                      <div className="border-t border-slate-800 pt-4 space-y-3" id="checkout-form-drawer">
                        <h4 className="text-xs font-bold text-white uppercase tracking-wide flex items-center gap-1.5">
                          <LogOut className="w-4 h-4 text-rose-400" /> Proses Keluar / Check-Out
                        </h4>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Tanggal Keluar</label>
                            <input
                              type="date"
                              id="checkout-tanggal"
                              value={tanggalKeluar}
                              onChange={(e) => setTanggalKeluar(e.target.value)}
                              className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 text-rose-400">Denda / Kerusakan (Rp)</label>
                            <input
                              type="number"
                              id="checkout-denda"
                              placeholder="0"
                              value={denda}
                              onChange={(e) => setDenda(parseInt(e.target.value) || 0)}
                              className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        {denda > 0 && (
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Deskripsi Denda</label>
                            <input
                              type="text"
                              id="checkout-denda-desc"
                              placeholder="Kunci hilang, dinding rusak, dll"
                              value={keteranganDenda}
                              onChange={(e) => setKeteranganDenda(e.target.value)}
                              className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                        )}

                        <div className="bg-rose-950/20 rounded-xl p-3.5 border border-rose-500/20 text-xs space-y-1">
                          <span className="font-semibold text-rose-400 block">Kalkulasi Rekonsiliasi Otomatis:</span>
                          <div className="flex justify-between text-rose-300 text-[11px] mt-1.5">
                            <span>Deposit Pengaman:</span>
                            <span>Rp{activeContract.deposit_awal.toLocaleString('id-ID')}</span>
                          </div>
                          <div className="flex justify-between text-rose-300 text-[11px]">
                            <span>Denda & Kerusakan:</span>
                            <span className="text-rose-400">- Rp{denda.toLocaleString('id-ID')}</span>
                          </div>
                          <div className="flex justify-between text-white font-bold text-xs border-t border-rose-500/20 pt-2 mt-1">
                            <span>Sisa Refund Dikembalikan:</span>
                            <span className="text-emerald-400">Rp{Math.max(0, activeContract.deposit_awal - denda).toLocaleString('id-ID')}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-slate-400 text-sm">
                      Terjadi kegagalan memuat data kontrak penghuni. Silakan coba buka ulang halaman ini.
                    </div>
                  )}

                  {/* Lock room action */}
                  <div className="bg-slate-950/40 rounded-xl p-4 border border-slate-800 space-y-2.5 mt-2" id="kunci-rusak-form">
                    <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 uppercase">
                      <ShieldAlert className="w-4 h-4 text-rose-400" /> Laporkan Kerusakan Fisik
                    </span>
                    <p className="text-[10px] text-slate-500">Mengkunci kamar dari sistem Check-In dan merubah status menjadi "Rusak".</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Deskripsi kerusakan..."
                        value={deskripsiRusak}
                        onChange={(e) => setDeskripsiRusak(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleApplySetRusak}
                        className="bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors shrink-0"
                      >
                        Kunci Kamar
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-950/40 px-6 py-4 border-t border-slate-800/60 flex justify-between">
                  <button
                    type="button"
                    onClick={() => { setModalType(null); setSelectedRoom(null); }}
                    className="px-4 py-2 rounded-lg border border-slate-800 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition-all bg-slate-950"
                  >
                    Kembali
                  </button>
                  {activeTenant && activeContract && (
                    <button
                      type="button"
                      id="btn-confirm-checkout"
                      onClick={() => executeCheckOutSubmit(activeTenant, activeContract)}
                      className="bg-rose-600 hover:bg-rose-500 text-white px-5 py-2 rounded-lg text-xs font-semibold transition-all shadow-sm flex items-center gap-1"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Selesaikan Check-Out
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
