/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Perbaikan, Kamar } from '../types';
import { CheckCircle2, AlertCircle, Wrench, Settings, DollarSign, Calendar } from 'lucide-react';

interface RepairsManagerProps {
  perbaikanList: Perbaikan[];
  kamarList: Kamar[];
  currentPropertyId: string;
  onCompleteRepair: (p: {
    id_perbaikan: string;
    id_kamar: string;
    biaya_akhir: number;
    tanggal_selesai: string;
    deskripsi_kerusakan: string;
  }) => void;
}

export default function RepairsManager({
  perbaikanList,
  kamarList,
  currentPropertyId,
  onCompleteRepair
}: RepairsManagerProps) {
  const [filterStatus, setFilterStatus] = useState<'Semua' | 'Proses' | 'Selesai'>('Semua');
  const [resolvingRepair, setResolvingRepair] = useState<Perbaikan | null>(null);
  const [biayaRiil, setBiayaRiil] = useState(150000);
  const [tanggalSelesai, setTanggalSelesai] = useState(new Date().toISOString().split('T')[0]);

  // We filter repairs that belong to rooms of the current active property
  const activePropertyRoomIds = kamarList
    .filter((k) => k.id_properti === currentPropertyId)
    .map((k) => k.id_kamar);

  const activeRepairs = perbaikanList.filter(
    (rep) => activePropertyRoomIds.includes(rep.id_kamar)
  );

  const filteredRepairs = activeRepairs.filter((rep) => {
    if (filterStatus === 'Semua') return true;
    return rep.status_perbaikan === filterStatus;
  });

  const getRoomNumber = (roomId: string) => {
    const room = kamarList.find((k) => k.id_kamar === roomId);
    return room ? `Kamar ${room.nomor_kamar}` : 'Kamar M-00';
  };

  const handleOpenResolveModal = (rep: Perbaikan) => {
    setResolvingRepair(rep);
    setBiayaRiil(150000); // Standard base plumber/electrician cost
  };

  const handleResolveSubmit = () => {
    if (!resolvingRepair) return;
    if (biayaRiil < 0) {
      alert('Biaya perbaikan tidak boleh negatif!');
      return;
    }

    onCompleteRepair({
      id_perbaikan: resolvingRepair.id_perbaikan,
      id_kamar: resolvingRepair.id_kamar,
      biaya_akhir: biayaRiil,
      tanggal_selesai: tanggalSelesai,
      deskripsi_kerusakan: resolvingRepair.deskripsi_kerusakan,
    });

    alert('Perbaikan selesai dicatat! Status kamar diubah kembali menjadi Kosong, dan biaya perbaikan terposting ke Buku Kas Umum.');
    setResolvingRepair(null);
  };

  return (
    <div className="space-y-6 text-slate-300" id="repairs-manager-root">
      {/* Repair Summary Widget */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="repairs-kpis">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-sm text-left">
          <div className="bg-amber-500/10 p-3 rounded-xl border border-amber-500/20 text-amber-400">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-slate-400 block uppercase font-semibold">Perbaikan Berproses</span>
            <span className="text-xl font-bold text-white">
              {activeRepairs.filter((r) => r.status_perbaikan === 'Proses').length} Kamar
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-sm text-left">
          <div className="bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/20 text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-slate-400 block uppercase font-semibold">Terselesaikan (Selesai)</span>
            <span className="text-xl font-bold text-white">
              {activeRepairs.filter((r) => r.status_perbaikan === 'Selesai').length} Kasus
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-sm text-left">
          <div className="bg-rose-500/10 p-3 rounded-xl border border-rose-500/20 text-rose-400">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-slate-400 block uppercase font-semibold">Total Biaya Pemeliharaan</span>
            <span className="text-xl font-bold text-white">
              Rp{activeRepairs.reduce((sum, r) => sum + r.biaya_akhir_rp, 0).toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>

      {/* Main Repair Table */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-md text-left" id="repairs-table-container">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white" id="repairs-title">Log Kerusakan Fasilitas & Aset</h2>
            <p className="text-sm text-slate-400 mt-1">Log penanganan pemeliharaan fisik untuk menjaga nilai sewa kamar.</p>
          </div>

          <div className="flex rounded-xl border border-slate-800 overflow-hidden bg-slate-950 p-1 self-start" id="repairs-filter-tabs">
            {(['Semua', 'Proses', 'Selesai'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  filterStatus === status
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {filteredRepairs.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-slate-800 bg-slate-950/20 rounded-2xl" id="repairs-empty">
            <p className="text-slate-400 text-sm">Tidak ada log perbaikan yang sesuai dengan filter ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto" id="repairs-table-wrapper">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-bold">
                  <th className="py-3.5 px-4">ID Kasus</th>
                  <th className="py-3.5 px-4">Kamar</th>
                  <th className="py-3.5 px-4">Deskripsi Kerusakan</th>
                  <th className="py-3.5 px-4">Tanggal Mulai</th>
                  <th className="py-3.5 px-4">Tanggal Selesai</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Biaya Akhir</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredRepairs.map((rep) => {
                  const isPending = rep.status_perbaikan === 'Proses';
                  return (
                    <tr key={rep.id_perbaikan} className="hover:bg-slate-950/25 text-slate-300">
                      <td className="py-3.5 px-4 font-mono text-[10px] text-slate-500">{rep.id_perbaikan}</td>
                      <td className="py-3.5 px-4 font-bold text-white">{getRoomNumber(rep.id_kamar)}</td>
                      <td className="py-3.5 px-4 max-w-xs truncate" title={rep.deskripsi_kerusakan}>
                        {rep.deskripsi_kerusakan}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400">{rep.tanggal_mulai}</td>
                      <td className="py-3.5 px-4 text-slate-400">{rep.tanggal_selesai || '-'}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isPending 
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}>
                          {isPending ? (
                            <>
                              <AlertCircle className="w-3 h-3 text-amber-400" /> Proses
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Selesai
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-white">
                        {isPending ? 'Est. Diperlukan' : `Rp${rep.biaya_akhir_rp.toLocaleString('id-ID')}`}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {isPending ? (
                          <button
                            type="button"
                            onClick={() => handleOpenResolveModal(rep)}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors shadow-xs"
                          >
                            Selesaikan
                          </button>
                        ) : (
                          <span className="text-slate-500 text-[10px]">Tersimpan</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Complete Repair Modal Form */}
      {resolvingRepair && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" id="modal-complete-repair">
          <div className="bg-slate-900 rounded-2xl max-w-sm w-full shadow-2xl border border-slate-800 overflow-hidden text-slate-200">
            <div className="bg-slate-950 p-5 text-white border-b border-slate-800 text-left">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Wrench className="w-4 h-4 text-indigo-400" /> Tutup Perbaikan: {getRoomNumber(resolvingRepair.id_kamar)}
              </h3>
              <p className="text-xs text-slate-400 mt-1">Masukkan rincian biaya rill kuitansi fisik lapangan untuk penyelesaian.</p>
            </div>

            <div className="p-6 space-y-4 text-left" id="resolve-repair-form">
              <div className="text-xs text-slate-300 bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                <span className="font-bold text-slate-400 block mb-1">Masalah yang Dilaporkan:</span>
                "{resolvingRepair.deskripsi_kerusakan}"
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Biaya Riil Perbaikan (Rp)</label>
                <input
                  type="number"
                  id="repair-biaya-riil"
                  value={biayaRiil}
                  onChange={(e) => setBiayaRiil(parseInt(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <p className="text-[10px] text-slate-500 mt-1.5">Biaya ini akan otomatis terposting sebagai "Pengeluaran" di Buku Kas Umum.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">Tanggal Selesai Kerja</label>
                <div className="relative">
                  <Calendar className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                  <input
                    type="date"
                    id="repair-tanggal-selesai"
                    value={tanggalSelesai}
                    onChange={(e) => setTanggalSelesai(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 pl-10 pr-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-950/40 px-6 py-4 border-t border-slate-800/60 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setResolvingRepair(null)}
                className="px-4 py-2 rounded-lg border border-slate-800 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition-all bg-slate-950"
              >
                Batal
              </button>
              <button
                type="button"
                id="btn-confirm-resolve-repair"
                onClick={handleResolveSubmit}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded-lg text-xs font-semibold transition-all shadow-sm"
              >
                Konfirmasi Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
