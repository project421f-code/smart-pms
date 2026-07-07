/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Properti, Kamar } from '../types';
import { Home, Plus, Check, ArrowRight, ArrowLeft, Layers, Shield, ListTodo } from 'lucide-react';

interface PropertyManagerProps {
  propertiList: Properti[];
  onAddProperty: (newProp: Properti, generatedKamar: Kamar[]) => void;
  currentPropertyId: string;
  onSelectProperty: (id: string) => void;
  userRole: 'owner' | 'staff';
}

export default function PropertyManager({
  propertiList,
  onAddProperty,
  currentPropertyId,
  onSelectProperty,
  userRole
}: PropertyManagerProps) {
  const [showWizard, setShowWizard] = useState(false);
  const [step, setStep] = useState(1);

  // Step 1 State
  const [namaProperti, setNamaProperti] = useState('');
  const [alamatProperti, setAlamatProperti] = useState('');
  const [tipeKos, setTipeKos] = useState<'Putra' | 'Putri' | 'Campur'>('Campur');

  // Step 2 State
  const [jumlahKamar, setJumlahKamar] = useState(5);
  const [hargaKamarAC, setHargaKamarAC] = useState(1500000);
  const [hargaKamarNonAC, setHargaKamarNonAC] = useState(1000000);
  const [defaultTipe, setDefaultTipe] = useState<'AC' | 'Non-AC'>('AC');

  // Step 3 State
  const [fasilitas, setFasilitas] = useState<string[]>(['Wi-Fi', 'Dapur Bersama']);

  const listFasilitasTersedia = ['Wi-Fi', 'Penjaga Kos', 'Parkir Mobil', 'Dapur Bersama', 'CCTV 24 Jam', 'Laundry Dalam'];

  const toggleFasilitas = (f: string) => {
    if (fasilitas.includes(f)) {
      setFasilitas(fasilitas.filter((item) => item !== f));
    } else {
      setFasilitas([...fasilitas, f]);
    }
  };

  const handleReset = () => {
    setNamaProperti('');
    setAlamatProperti('');
    setTipeKos('Campur');
    setJumlahKamar(5);
    setFasilitas(['Wi-Fi', 'Dapur Bersama']);
    setStep(1);
    setShowWizard(false);
  };

  const handleSave = () => {
    if (!namaProperti || !alamatProperti) {
      alert('Nama dan alamat properti wajib diisi!');
      return;
    }

    const newPropId = 'prop-' + Math.random().toString(36).substr(2, 9);
    const newProperty: Properti = {
      id_properti: newPropId,
      nama_properti: namaProperti,
      alamat_properti: alamatProperti,
      tipe_kos: tipeKos,
      fasilitas: fasilitas,
    };

    // Auto generate rooms
    const generatedKamar: Kamar[] = [];
    for (let i = 1; i <= jumlahKamar; i++) {
      const roomNum = (100 + i).toString(); // e.g. 101, 102, 103...
      const tipe = defaultTipe;
      const harga = tipe === 'AC' ? hargaKamarAC : hargaKamarNonAC;

      generatedKamar.push({
        id_kamar: `kam-${newPropId}-${roomNum}`,
        id_properti: newPropId,
        nomor_kamar: roomNum,
        tipe_kamar: tipe,
        harga_per_bulan: harga,
        status_kamar: 'Kosong',
      });
    }

    onAddProperty(newProperty, generatedKamar);
    onSelectProperty(newPropId);
    handleReset();
  };

  return (
    <div className="space-y-6 text-slate-300" id="prop-manager-root">
      {/* Property Selector Bar */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-md" id="card-pilih-prop">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-left">
            <h2 className="text-lg font-bold text-white" id="prop-active-title">Aset Properti Terdaftar</h2>
            <p className="text-sm text-slate-400 mt-1">Kelola dan beralih di antara properti kos aktif Anda.</p>
          </div>
          {userRole === 'owner' && (
            <button
              type="button"
              id="btn-tambah-properti"
              onClick={() => setShowWizard(true)}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" /> Tambah Properti Baru
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6" id="properti-cards-grid">
          {propertiList.map((prop) => {
            const isActive = prop.id_properti === currentPropertyId;
            return (
              <div
                key={prop.id_properti}
                id={`card-prop-${prop.id_properti}`}
                onClick={() => onSelectProperty(prop.id_properti)}
                className={`relative rounded-xl p-5 border cursor-pointer transition-all text-left ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-500/10 shadow-lg ring-1 ring-indigo-500'
                    : 'border-slate-800 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-950/60'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="bg-slate-900 p-2.5 rounded-xl border border-slate-800 shadow-sm text-indigo-400">
                    <Home className="w-5 h-5" />
                  </div>
                  {isActive && (
                    <span className="bg-indigo-600 text-white text-xs px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Aktif
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-white mt-4 text-base">{prop.nama_properti}</h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-1">{prop.alamat_properti}</p>

                <div className="flex flex-wrap gap-1.5 mt-4">
                  <span className="bg-slate-950 text-slate-400 border border-slate-800 text-[10px] font-semibold px-2 py-0.5 rounded">
                    Tipe: {prop.tipe_kos || 'Campur'}
                  </span>
                  {(() => {
                    const fasArray = Array.isArray(prop.fasilitas)
                      ? prop.fasilitas
                      : typeof prop.fasilitas === 'string'
                      ? prop.fasilitas.split(',').map((f: string) => f.trim()).filter(Boolean)
                      : [];
                    return (
                      <>
                        {fasArray.slice(0, 2).map((fas: string, idx: number) => (
                          <span key={idx} className="bg-slate-950 text-slate-400 border border-slate-800 text-[10px] px-2 py-0.5 rounded">
                            {fas}
                          </span>
                        ))}
                        {fasArray.length > 2 && (
                          <span className="bg-slate-950 text-slate-400 border border-slate-800 text-[10px] px-2 py-0.5 rounded">
                            +{fasArray.length - 2} lagi
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Property Creation Wizard Modal */}
      {showWizard && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" id="modal-wizard">
          <div className="bg-slate-900 rounded-2xl max-w-xl w-full shadow-2xl border border-slate-800 overflow-hidden text-slate-200" id="wizard-content">
            {/* Wizard Header */}
            <div className="bg-slate-950 p-6 text-white flex justify-between items-center border-b border-slate-800 text-left">
              <div>
                <h3 className="text-lg font-bold">Tambah Properti Baru (3-Step Wizard)</h3>
                <p className="text-xs text-slate-400">Siapkan kustomisasi properti dan generate nomor kamar otomatis.</p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="text-slate-400 hover:text-white transition-colors text-sm font-semibold"
              >
                Tutup
              </button>
            </div>

            {/* Stepper Progress */}
            <div className="flex border-b border-slate-800 bg-slate-950/30 px-6 py-4" id="wizard-steps-indicator">
              {[
                { label: 'Informasi Dasar', icon: Home },
                { label: 'Konfigurasi Kamar', icon: Layers },
                { label: 'Fasilitas & Finalisasi', icon: ListTodo }
              ].map((s, index) => {
                const stepNum = index + 1;
                const isCompleted = step > stepNum;
                const isCurrent = step === stepNum;
                return (
                  <div key={index} className="flex-1 flex items-center gap-2 text-xs font-semibold">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${
                      isCompleted ? 'bg-emerald-600 text-white' : isCurrent ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {isCompleted ? <Check className="w-3.5 h-3.5" /> : stepNum}
                    </span>
                    <span className={isCurrent ? 'text-indigo-400' : 'text-slate-400'}>{s.label}</span>
                    {index < 2 && <span className="text-slate-800 text-sm">/</span>}
                  </div>
                );
              })}
            </div>

            {/* Wizard Body */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto text-left" id="wizard-step-body">
              {step === 1 && (
                <div className="space-y-4" id="wizard-step-1">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Nama Rumah Kos / Properti</label>
                    <input
                      type="text"
                      id="input-wizard-nama"
                      placeholder="Contoh: Kost Mentari, Wisma Indah"
                      value={namaProperti}
                      onChange={(e) => setNamaProperti(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Alamat Lengkap</label>
                    <textarea
                      id="input-wizard-alamat"
                      placeholder="Masukkan alamat fisik yang lengkap untuk acuan staf lapangan"
                      rows={3}
                      value={alamatProperti}
                      onChange={(e) => setAlamatProperti(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Kategori Penghuni (Tipe Kos)</label>
                    <div className="grid grid-cols-3 gap-3" id="input-wizard-tipe-grid">
                      {(['Putra', 'Putri', 'Campur'] as const).map((tipe) => (
                        <button
                          key={tipe}
                          type="button"
                          onClick={() => setTipeKos(tipe)}
                          className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                            tipeKos === tipe
                              ? 'border-indigo-500 bg-indigo-500/10 text-indigo-300 font-bold'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          {tipe}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4" id="wizard-step-2">
                  <div className="bg-indigo-500/10 p-4 rounded-xl border border-indigo-500/20 text-xs text-indigo-300" id="wizard-gen-desc">
                    <strong>Auto-Generation Kamar:</strong> Sistem akan otomatis men-generate nomor urut kamar default (101, 102, dst) dengan status <strong>Kosong (siap huni)</strong> pada database <code>tb_kamar</code>.
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1.5">Total Jumlah Kamar</label>
                      <input
                        type="number"
                        id="input-wizard-jumlah-kamar"
                        min={1}
                        max={30}
                        value={jumlahKamar}
                        onChange={(e) => setJumlahKamar(parseInt(e.target.value) || 5)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1.5">Default Fasilitas Kamar</label>
                      <select
                        id="input-wizard-default-tipe"
                        value={defaultTipe}
                        onChange={(e) => setDefaultTipe(e.target.value as 'AC' | 'Non-AC')}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="AC" className="bg-slate-900 text-slate-100">AC (Suhu Dingin)</option>
                        <option value="Non-AC" className="bg-slate-900 text-slate-100">Non-AC (Kipas Angin)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1.5">Harga Kamar AC / Bulan (Rp)</label>
                      <input
                        type="number"
                        id="input-wizard-harga-ac"
                        value={hargaKamarAC}
                        onChange={(e) => setHargaKamarAC(parseInt(e.target.value) || 0)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1.5">Harga Kamar Non-AC / Bulan (Rp)</label>
                      <input
                        type="number"
                        id="input-wizard-harga-nonac"
                        value={hargaKamarNonAC}
                        onChange={(e) => setHargaKamarNonAC(parseInt(e.target.value) || 0)}
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">Daftar Kamar yang akan dibuat: </span>
                    {Array.from({ length: Math.min(jumlahKamar, 15) }).map((_, index) => (
                      <span key={index} className="inline-block bg-slate-900 border border-slate-800 rounded px-1.5 py-0.5 m-0.5 text-slate-300">
                        Kamar {100 + index + 1} ({defaultTipe})
                      </span>
                    ))}
                    {jumlahKamar > 15 && <span className="text-slate-500">... dan {jumlahKamar - 15} kamar lainnya.</span>}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4" id="wizard-step-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-3">Fasilitas Umum Penunjang Properti</label>
                    <div className="grid grid-cols-2 gap-2.5" id="fasilitas-checkboxes-grid">
                      {listFasilitasTersedia.map((fas) => {
                        const hasFas = fasilitas.includes(fas);
                        return (
                          <div
                            key={fas}
                            onClick={() => toggleFasilitas(fas)}
                            className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                              hasFas
                                ? 'border-indigo-500 bg-indigo-500/10 text-white font-semibold'
                                : 'border-slate-800 hover:border-slate-700 text-slate-400 bg-slate-950/40'
                            }`}
                          >
                            <span className={`w-4 h-4 rounded border flex items-center justify-center ${
                              hasFas ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-700'
                            }`}>
                              {hasFas && <Check className="w-3 h-3" />}
                            </span>
                            <span className="text-xs">{fas}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl text-xs text-emerald-400 flex items-start gap-3 mt-4">
                    <Shield className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block mb-1">Siap Menyimpan Properti Baru?</span>
                      Mengklik "Simpan & Generate" akan menyimpan properti dan menginisiasi log riwayat aktivitas pada database <code>tb_audit_log</code> secara otomatis.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Wizard Footer */}
            <div className="bg-slate-950/40 px-6 py-4 border-t border-slate-800/60 flex justify-between items-center" id="wizard-footer">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(s - 1, 1))}
                disabled={step === 1}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition-all bg-slate-950 disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Kembali
              </button>

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(s + 1, 3))}
                  className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-all shadow-sm"
                >
                  Lanjut <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  id="btn-submit-wizard"
                  onClick={handleSave}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded-lg text-xs font-semibold transition-all shadow-sm"
                >
                  <Check className="w-4 h-4" /> Simpan & Generate Aset
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
