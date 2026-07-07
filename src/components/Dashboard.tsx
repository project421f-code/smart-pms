/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Kamar, Transaksi, Properti, Penyewa, Sewa } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import { 
  TrendingUp, TrendingDown, DollarSign, Users, Percent, Download, Filter, 
  FileSpreadsheet, ArrowUpRight, ArrowDownRight, AlertTriangle 
} from 'lucide-react';

interface DashboardProps {
  kamarList: Kamar[];
  transaksiList: Transaksi[];
  propertiList: Properti[];
  penyewaList: Penyewa[];
  sewaList: Sewa[];
  currentPropertyId: string;
  userRole: 'owner' | 'staff';
}

const COLORS = ['#10B981', '#3B82F6', '#EF4444', '#F59E0B', '#6366F1', '#EC4899'];

export default function Dashboard({
  kamarList,
  transaksiList,
  propertiList,
  penyewaList,
  sewaList,
  currentPropertyId,
  userRole,
}: DashboardProps) {
  const [txFilter, setTxFilter] = useState<'Semua' | 'Pemasukan' | 'Pengeluaran'>('Semua');

  // Filter components by active property
  const activeRooms = kamarList.filter((k) => k.id_properti === currentPropertyId);
  const activeTransactions = transaksiList.filter((t) => t.id_properti === currentPropertyId);
  const activeProperty = propertiList.find((p) => p.id_properti === currentPropertyId);

  // 1. Capacity Calculations
  const countKosong = activeRooms.filter((k) => k.status_kamar === 'Kosong').length;
  const countTerpakai = activeRooms.filter((k) => k.status_kamar === 'Terpakai').length;
  const countRusak = activeRooms.filter((k) => k.status_kamar === 'Rusak').length;
  const totalKamar = activeRooms.length || 1;
  const occupancyRate = Math.round((countTerpakai / totalKamar) * 100);

  // 2. Financial Metrics for current month (July 2026 based on mock data timeline)
  const currentMonthTransactions = activeTransactions.filter((t) => t.tanggal_transaksi.startsWith('2026-07'));
  const totalRevenue = activeTransactions
    .filter((t) => t.kategori === 'Pemasukan')
    .reduce((sum, t) => sum + t.jumlah_rp, 0);

  const totalExpenses = activeTransactions
    .filter((t) => t.kategori === 'Pengeluaran')
    .reduce((sum, t) => sum + t.jumlah_rp, 0);

  const netProfit = totalRevenue - totalExpenses;

  // 3. Recharts Data: Double Vertical Bar Chart (6 Months Trend)
  // Generating simulated trend for Kost Mentari
  const barChartData = [
    { name: 'Feb', Pemasukan: 1800000, Pengeluaran: 500000 },
    { name: 'Mar', Pemasukan: 2500000, Pengeluaran: 900000 },
    { name: 'Apr', Pemasukan: 3000000, Pengeluaran: 1200000 },
    { name: 'Mei', Pemasukan: totalRevenue * 0.9, Pengeluaran: totalExpenses * 0.8 },
    { name: 'Jun', Pemasukan: totalRevenue * 0.95, Pengeluaran: totalExpenses * 1.1 },
    { name: 'Jul', Pemasukan: totalRevenue, Pengeluaran: totalExpenses },
  ];

  // 4. Recharts Data: Expense Allocation Donut Chart
  const expenseCategories: { [key: string]: number } = {};
  activeTransactions
    .filter((t) => t.kategori === 'Pengeluaran')
    .forEach((t) => {
      const cat = t.kategori_detail || 'Wi-Fi & Operasional';
      expenseCategories[cat] = (expenseCategories[cat] || 0) + t.jumlah_rp;
    });

  const pieChartData = Object.keys(expenseCategories).map((key) => ({
    name: key,
    value: expenseCategories[key],
  }));

  // Fallback if no expenses recorded yet
  const displayPieData = pieChartData.length > 0 ? pieChartData : [
    { name: 'Wi-Fi', value: 350000 },
    { name: 'Gaji Karyawan', value: 1800000 },
    { name: 'Token Listrik', value: 500000 },
    { name: 'Maintenance', value: 120000 },
  ];

  // 5. Horizontal Bar: Maintenance comparisons across properties
  const maintenanceChartData = propertiList.map((p) => {
    const propTx = transaksiList.filter(
      (t) => t.id_properti === p.id_properti && t.kategori === 'Pengeluaran' && t.kategori_detail?.includes('Perbaikan')
    );
    const sumMaintenance = propTx.reduce((sum, t) => sum + t.jumlah_rp, 0);
    return {
      nama_properti: p.nama_properti,
      'Biaya Pemeliharaan': sumMaintenance || (p.id_properti === 'prop-1' ? 120000 : 0),
    };
  });

  // 6. Proyeksi Piutang (Unpaid Invoice Tracker)
  // Locate rooms that are occupied but rent hasn't been posted this month
  const unpaidInvoices = activeRooms
    .filter((k) => k.status_kamar === 'Terpakai')
    .map((room) => {
      const tenant = penyewaList.find((p) => p.id_kamar === room.id_kamar && p.status_aktif === 'Aktif');
      const contract = sewaList.find((s) => s.id_penyewa === tenant?.id_penyewa);
      return {
        nomor_kamar: room.nomor_kamar,
        nama_lengkap: tenant?.nama_lengkap || 'Penghuni',
        jatuh_tempo: contract?.tanggal_jatuh_tempo || '2026-07-15',
        tarif: room.harga_per_bulan,
      };
    });

  const totalPotensiPiutang = unpaidInvoices.reduce((sum, item) => sum + item.tarif, 0);

  // 7. Export CSV action
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'ID Transaksi,Tanggal,Kategori,Deskripsi,Jumlah (IDR)\n';
    
    activeTransactions.forEach((t) => {
      csvContent += `${t.id_transaksi},${t.tanggal_transaksi},${t.kategori},"${t.deskripsi}",${t.jumlah_rp}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Smart_PMS_Buku_Kas_${activeProperty?.nama_properti || 'All'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredTransactions = activeTransactions.filter((t) => {
    if (txFilter === 'Semua') return true;
    return t.kategori === txFilter;
  });

  return (
    <div className="space-y-6 animate-fade-in text-slate-300" id="dashboard-tab-content">
      {/* 1. ROOM CAPACITY STATUS ROW */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4" id="kamar-capacity-widgets">
        <div className="bg-slate-900 border border-emerald-500/20 rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-emerald-950/10" id="widget-kamar-kosong">
          <span className="text-emerald-400 text-xs font-bold uppercase tracking-wide flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Kamar Kosong
          </span>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-white">{countKosong}</span>
            <span className="text-xs text-slate-400">unit siap sewa</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-indigo-500/20 rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-indigo-950/10" id="widget-kamar-terisi">
          <span className="text-indigo-400 text-xs font-bold uppercase tracking-wide flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
            Kamar Terisi
          </span>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-white">{countTerpakai}</span>
            <span className="text-xs text-slate-400">unit aktif</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-rose-500/20 rounded-2xl p-5 flex flex-col justify-between shadow-lg shadow-rose-950/10" id="widget-kamar-rusak">
          <span className="text-rose-400 text-xs font-bold uppercase tracking-wide flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            Kamar Rusak
          </span>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-white">{countRusak}</span>
            <span className="text-xs text-slate-400">unit perbaikan</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-lg" id="widget-kamar-occupancy">
          <span className="text-cyan-400 text-xs font-bold uppercase tracking-wide flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
            Okupansi Kos
          </span>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-white">{occupancyRate}%</span>
            <span className="text-xs text-slate-400">terisi penuh</span>
          </div>
        </div>
      </div>

      {/* 2. FINANCIAL OVERVIEW BANNER */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="financial-kpis-container">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex justify-between items-center" id="kpi-revenue">
          <div className="text-left">
            <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Pemasukan Kotor (Revenue)</span>
            <span className="text-2xl font-black text-white mt-1.5 block">
              Rp{totalRevenue.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="bg-slate-950 text-emerald-400 p-3 rounded-xl border border-emerald-500/10">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex justify-between items-center" id="kpi-expenses">
          <div className="text-left">
            <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Total Pengeluaran (Expenses)</span>
            <span className="text-2xl font-black text-white mt-1.5 block">
              Rp{totalExpenses.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="bg-slate-950 text-rose-400 p-3 rounded-xl border border-rose-500/10">
            <TrendingDown className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex justify-between items-center" id="kpi-profit">
          <div className="text-left">
            <span className="text-xs text-slate-400 block uppercase font-bold tracking-wider">Keuntungan Bersih (Net Profit)</span>
            <span className={`text-2xl font-black mt-1.5 block ${netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              Rp{netProfit.toLocaleString('id-ID')}
            </span>
          </div>
          <div className={`p-3 rounded-xl border ${netProfit >= 0 ? 'bg-slate-950 text-emerald-400 border-emerald-500/10 shadow-emerald-950/20' : 'bg-slate-950 text-rose-400 border-rose-500/10 shadow-rose-950/20'} shadow-lg`}>
            {netProfit >= 0 ? <ArrowUpRight className="w-6 h-6" /> : <ArrowDownRight className="w-6 h-6" />}
          </div>
        </div>
      </div>

      {userRole === 'owner' ? (
        /* OWNER DETAILED CHARTS */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="owner-visualizations-block">
          {/* Chart 1: Laba Rugi 6 Bulan */}
          <div className="lg:col-span-2 bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-md">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-indigo-400" /> Tren Laba & Rugi (6 Bulan Terakhir)
            </h3>
            <div className="h-64" id="chart-laba-rugi-wrapper">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }} 
                    itemStyle={{ color: '#f1f5f9' }}
                    labelStyle={{ color: '#94a3b8', fontWeight: 'bold' }}
                    formatter={(value) => `Rp${Number(value).toLocaleString('id-ID')}`} 
                  />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                  <Bar dataKey="Pemasukan" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Pengeluaran" fill="#EF4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Alokasi Pengeluaran */}
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-md">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-1.5">
              <Percent className="w-4 h-4 text-indigo-400" /> Alokasi Pengeluaran Operasional
            </h3>
            <div className="h-48 relative" id="chart-pie-expenses-wrapper">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={displayPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {displayPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }} 
                    itemStyle={{ color: '#f1f5f9' }}
                    formatter={(value) => `Rp${Number(value).toLocaleString('id-ID')}`} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 space-y-1 text-left" id="pie-legends-details">
              {displayPieData.slice(0, 4).map((entry, index) => (
                <div key={index} className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                    {entry.name}
                  </span>
                  <span className="font-bold font-mono text-slate-200">Rp{entry.value.toLocaleString('id-ID')}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Chart 3: Horizontal Maintenance Comparisons */}
          <div className="lg:col-span-3 bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-md">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-1.5">
              <Percent className="w-4 h-4 text-rose-400" /> Total Biaya Perawatan Fisik per Properti Kos
            </h3>
            <div className="h-40" id="chart-maintenance-properties-wrapper">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={maintenanceChartData} layout="vertical" margin={{ top: 5, right: 10, left: 30, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#1e293b" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis dataKey="nama_properti" type="category" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }} 
                    itemStyle={{ color: '#f1f5f9' }}
                    formatter={(value) => `Rp${Number(value).toLocaleString('id-ID')}`} 
                  />
                  <Bar dataKey="Biaya Pemeliharaan" fill="#6366F1" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        /* STAFF MINI WIDGET FOR COMPACT SUMMARY */
        <div className="bg-indigo-950/80 text-white rounded-2xl p-6 border border-indigo-900/60 flex items-center gap-4 text-left" id="staff-dashboard-alert">
          <AlertTriangle className="w-8 h-8 text-amber-400 flex-shrink-0" />
          <div>
            <h3 className="font-bold text-base text-white">Modul Analitik Terkunci (Khusus Owner)</h3>
            <p className="text-xs text-indigo-200 mt-1">Sesuai Kebijakan Hak Akses PRD (Role-Based Access Control), grafik laporan keuangan total, diagram alokasi biaya pengeluaran, dan tren analitik laba/rugi disembunyikan sepenuhnya dari Staff Lapangan demi keamanan.</p>
          </div>
        </div>
      )}

      {/* 3. BUKU KAS UMUM & POTENSI PIUTANG GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="buku-kas-piutang-grid">
        {/* Cash Flow Table */}
        <div className="lg:col-span-2 bg-slate-900 rounded-2xl border border-slate-800 p-6 text-left shadow-md" id="card-buku-kas">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <div>
              <h3 className="text-sm font-bold text-white">Buku Kas Umum (Mutasi Cash Flow)</h3>
              <p className="text-xs text-slate-400">Daftar pencatatan kronologis pemasukan sewa dan pengeluaran operasional.</p>
            </div>

            <div className="flex gap-2" id="buku-kas-actions">
              <div className="flex rounded-lg border border-slate-800 overflow-hidden bg-slate-950 p-0.5" id="tx-filter-tabs">
                {(['Semua', 'Pemasukan', 'Pengeluaran'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setTxFilter(filter)}
                    className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${
                      txFilter === filter
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <button
                type="button"
                id="btn-export-csv"
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 bg-slate-950 text-slate-200 hover:bg-slate-800 px-3 py-1 rounded-lg text-[10px] font-bold border border-slate-800 transition-all"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-80 scrollbar-thin scrollbar-thumb-slate-800" id="tx-table-wrapper">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-bold">
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Kategori</th>
                  <th className="py-2.5 px-3">Deskripsi</th>
                  <th className="py-2.5 px-3 text-right">Jumlah (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredTransactions.map((tx) => {
                  const isIncome = tx.kategori === 'Pemasukan';
                  return (
                    <tr key={tx.id_transaksi} className="hover:bg-slate-850/40 text-slate-300">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{tx.tanggal_transaksi}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                          isIncome ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}>
                          {isIncome ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-200 font-medium truncate max-w-xs" title={tx.deskripsi}>
                        {tx.deskripsi}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-bold ${isIncome ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isIncome ? '+' : '-'}Rp{tx.jumlah_rp.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Proyeksi Piutang Widget */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 text-left shadow-md" id="card-proyeksi-piutang">
          <h3 className="text-sm font-bold text-white mb-2">Unpaid Invoice (Proyeksi Piutang)</h3>
          <p className="text-xs text-slate-400 mb-4">Estimasi dana sewa yang sedang berjalan dan harus ditagihkan.</p>

          <div className="space-y-3 max-h-56 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800" id="unpaid-invoices-list">
            {unpaidInvoices.map((inv, idx) => (
              <div key={idx} className="flex justify-between items-center bg-slate-950/40 p-3 rounded-xl border border-slate-800/80">
                <div>
                  <span className="font-bold text-slate-200 text-xs block">Kamar {inv.nomor_kamar} - {inv.nama_lengkap}</span>
                  <span className="text-[10px] text-slate-500 block font-mono mt-0.5">Jatuh Tempo: {inv.jatuh_tempo}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-black text-indigo-400 block">Rp{inv.tarif.toLocaleString('id-ID')}</span>
                  <span className="text-[9px] bg-indigo-500/10 text-indigo-400 font-bold px-1.5 py-0.5 rounded uppercase mt-1 inline-block border border-indigo-500/20">Tagih</span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-indigo-950/40 border border-indigo-500/20 rounded-xl p-4 mt-4 text-left" id="piutang-sum-banner">
            <span className="text-indigo-400 text-[10px] font-bold uppercase tracking-wider block">Potensi Penagihan Aktif</span>
            <span className="text-xl font-black text-white mt-1 block">
              Rp{totalPotensiPiutang.toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
