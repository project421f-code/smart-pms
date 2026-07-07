/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Komplain, Penyewa, Kamar } from '../types';
import { CheckSquare, AlertTriangle, Plus, Check, MessageSquare, HelpCircle, User, MessageCircle } from 'lucide-react';

interface ComplaintsManagerProps {
  komplainList: Komplain[];
  penyewaList: Penyewa[];
  kamarList: Kamar[];
  currentPropertyId: string;
  onAddComplaint: (p: {
    id_penyewa: string;
    deskripsi_masalah: string;
    tanggal_komplain: string;
    nama_penyewa: string;
  }) => void;
  onResolveComplaint: (id_komplain: string, deskripsi: string, tenantName: string, waNum: string) => void;
}

export default function ComplaintsManager({
  komplainList,
  penyewaList,
  kamarList,
  currentPropertyId,
  onAddComplaint,
  onResolveComplaint
}: ComplaintsManagerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [deskripsiMasalah, setDeskripsiMasalah] = useState('');

  // WA Simulation Alert State
  const [waNotification, setWaNotification] = useState<string | null>(null);

  // Filters tenants that belong to rooms of the current active property
  const activePropertyRoomIds = kamarList
    .filter((k) => k.id_properti === currentPropertyId)
    .map((k) => k.id_kamar);

  const activeTenants = penyewaList.filter(
    (p) => activePropertyRoomIds.includes(p.id_kamar) && p.status_aktif === 'Aktif'
  );

  const activeTenantIds = activeTenants.map((p) => p.id_penyewa);

  const activeComplaints = komplainList.filter((c) =>
    activeTenantIds.includes(c.id_penyewa)
  );

  const getTenantDetails = (tenantId: string) => {
    const tenant = penyewaList.find((p) => p.id_penyewa === tenantId);
    if (!tenant) return { nama: 'Mantan Penghuni', kamar: 'N/A', wa: '' };

    const room = kamarList.find((k) => k.id_kamar === tenant.id_kamar);
    return {
      nama: tenant.nama_lengkap,
      kamar: room ? `Kamar ${room.nomor_kamar}` : 'Kamar M-00',
      wa: tenant.no_whatsapp,
    };
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantId) {
      alert('Silakan pilih penyewa yang melaporkan!');
      return;
    }
    if (!deskripsiMasalah.trim()) {
      alert('Deskripsi komplain wajib diisi!');
      return;
    }

    const tenant = penyewaList.find((p) => p.id_penyewa === selectedTenantId);
    const tenantName = tenant ? tenant.nama_lengkap : 'Penyewa';

    onAddComplaint({
      id_penyewa: selectedTenantId,
      deskripsi_masalah: deskripsiMasalah,
      tanggal_komplain: new Date().toISOString().split('T')[0],
      nama_penyewa: tenantName,
    });

    alert('Laporan komplain berhasil ditambahkan ke log dengan status Pending (Berwarna Kuning).');
    setSelectedTenantId('');
    setDeskripsiMasalah('');
    setShowAddForm(false);
  };

  const handleResolve = (comp: Komplain) => {
    const details = getTenantDetails(comp.id_penyewa);
    onResolveComplaint(comp.id_komplain, comp.deskripsi_masalah, details.nama, details.wa);

    // Setup simulated WA message
    const waMsg = `Halo ${details.nama}, komplain Anda mengenai: "${comp.deskripsi_masalah}" telah ditandai SELESAI oleh staf lapangan. Terima kasih atas kerja samanya menjaga ketertiban rumah kos!`;
    setWaNotification(waMsg);
  };

  return (
    <div className="space-y-6 text-slate-300" id="complaints-manager-root">
      {/* WA Notification Toast Simulator */}
      {waNotification && (
        <div id="wa-simulator-complaint-toast" className="bg-slate-900 text-white rounded-2xl p-5 shadow-xl border border-emerald-500/30 animate-fade-in flex items-start gap-3">
          <MessageCircle className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs w-full text-left">
            <span className="font-bold block text-sm text-emerald-400">🟢 WhatsApp API: Notifikasi Penyewa Dikirim!</span>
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

      {/* Control Banner & Quick Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="complaints-controls">
        <div className="text-left">
          <h2 className="text-lg font-bold text-white" id="complaints-header-title">Layanan & Komplain Penyewa</h2>
          <p className="text-sm text-slate-400 mt-1">Menerima laporan fasilitas, menugaskan penanganan, dan mengirim notifikasi WhatsApp otomatis.</p>
        </div>

        <button
          type="button"
          id="btn-tambah-komplain-trigger"
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" /> {showAddForm ? 'Lihat Log Komplain' : 'Input Komplain Baru'}
        </button>
      </div>

      {showAddForm ? (
        /* Create Complaint Form Card */
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 text-left shadow-md" id="card-tambah-komplain">
          <h3 className="text-base font-bold text-white mb-4">Formulir Laporan Masalah Fasilitas</h3>
          
          <form onSubmit={handleAddSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Pilih Penyewa Pelapor</label>
                <select
                  id="select-komplain-penyewa"
                  value={selectedTenantId}
                  onChange={(e) => setSelectedTenantId(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="" className="bg-slate-900 text-slate-300">-- Pilih Penyewa Aktif --</option>
                  {activeTenants.map((ten) => {
                    const room = kamarList.find((k) => k.id_kamar === ten.id_kamar);
                    return (
                      <option key={ten.id_penyewa} value={ten.id_penyewa} className="bg-slate-900 text-slate-100">
                        {ten.nama_lengkap} ({room ? `Kamar ${room.nomor_kamar}` : 'N/A'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Tanggal Terima Laporan</label>
                <input
                  type="text"
                  readOnly
                  value={new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  className="w-full rounded-xl border border-slate-800 px-3.5 py-2.5 text-sm bg-slate-950/60 text-slate-400 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Deskripsi Kerusakan/Masalah</label>
              <textarea
                id="textarea-komplain-deskripsi"
                placeholder="Jelaskan detail komplain fasilitas (misal: Air mati di lantai 1, stopkontak kendor, dll)"
                rows={3}
                value={deskripsiMasalah}
                onChange={(e) => setDeskripsiMasalah(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-800 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition-all bg-slate-950"
              >
                Batal
              </button>
              <button
                type="submit"
                id="btn-save-komplain"
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-lg text-xs font-semibold transition-all shadow-sm"
              >
                Kirim Laporan
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Complaints Chronological Log Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="komplain-cards-grid">
          {activeComplaints.length === 0 ? (
            <div className="md:col-span-2 text-center py-12 border border-dashed border-slate-800 bg-slate-950/20 rounded-2xl" id="komplain-empty">
              <HelpCircle className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-slate-400 text-sm font-semibold">Semua bersih! Tidak ada laporan komplain fasilitas aktif dari penyewa.</p>
            </div>
          ) : (
            activeComplaints.map((comp) => {
              const details = getTenantDetails(comp.id_penyewa);
              const isPending = comp.status_penanganan === 'Pending';
              
              return (
                <div
                  key={comp.id_komplain}
                  id={`card-komplain-${comp.id_komplain}`}
                  className={`rounded-2xl p-5 border flex flex-col justify-between transition-all ${
                    isPending 
                      ? 'border-amber-500/30 bg-slate-900/80 shadow-md' 
                      : 'border-slate-800 bg-slate-950/40'
                  }`}
                >
                  <div className="flex justify-between items-start gap-4 text-left">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 block uppercase font-mono">{comp.tanggal_komplain}</span>
                      <h4 className="font-bold text-white mt-1">{details.nama}</h4>
                      <span className="text-xs font-semibold text-slate-400 block mt-0.5">{details.kamar}</span>
                    </div>

                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                      isPending 
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                        : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    }`}>
                      {isPending ? (
                        <>
                          <AlertTriangle className="w-3 h-3 text-amber-400" /> Pending (Staff)
                        </>
                      ) : (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" /> Selesai
                        </>
                      )}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 mt-4 italic bg-slate-950 p-3.5 rounded-xl border border-slate-800/80 text-left">
                    "{comp.deskripsi_masalah}"
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-800/50 flex justify-between items-center text-xs">
                    <span className="text-slate-500 text-[10px] truncate max-w-[50%]">WhatsApp: {details.wa}</span>
                    {isPending ? (
                      <button
                        type="button"
                        id={`btn-complete-komplain-${comp.id_komplain}`}
                        onClick={() => handleResolve(comp)}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all shadow-xs flex items-center gap-1"
                      >
                        <CheckSquare className="w-3 h-3" /> Tandai Selesai
                      </button>
                    ) : (
                      <span className="text-emerald-400 font-bold flex items-center gap-1 text-[10px]">
                        <Check className="w-3 h-3" /> Tertangani
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
