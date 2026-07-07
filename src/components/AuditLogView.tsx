/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AuditLog } from '../types';
import { Shield, ShieldAlert, Search, Calendar, User } from 'lucide-react';

interface AuditLogViewProps {
  logs: AuditLog[];
}

export default function AuditLogView({ logs }: AuditLogViewProps) {
  const [searchTerm, setSearchTerm] = useState('');

  // Sort logs chronologically (newest first)
  const sortedLogs = [...logs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const filteredLogs = sortedLogs.filter((log) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      log.id_user_pelaksana.toLowerCase().includes(searchLower) ||
      log.nama_user_pelaksana?.toLowerCase().includes(searchLower) ||
      log.aktivitas_detail.toLowerCase().includes(searchLower) ||
      log.timestamp.includes(searchLower)
    );
  });

  return (
    <div className="space-y-6 text-slate-300" id="audit-log-view-root">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white flex items-center justify-between" id="banner-audit-log">
        <div className="flex items-center gap-4">
          <div className="bg-slate-950 p-3 rounded-xl text-emerald-400 border border-slate-800/80">
            <Shield className="w-6 h-6" />
          </div>
          <div className="text-left">
            <h2 className="text-lg font-bold">Jejak Digital Keamanan (Audit Log)</h2>
            <p className="text-xs text-slate-400 mt-1">Perekaman otomatis setiap manipulasi data kritis (Check-In/Out, transaksi, status kamar).</p>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs font-mono">
          <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping"></span>
          <span>SISTEM AKTIF & ENKRIPSI</span>
        </div>
      </div>

      {/* Search Filter */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4" id="search-audit-log-bar">
        <div className="relative flex-1 max-w-md text-left">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
          <input
            type="text"
            id="audit-log-search-input"
            placeholder="Cari kata kunci tindakan atau pelaksana..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 text-slate-100 placeholder-slate-500 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <p className="text-xs text-slate-400 font-semibold self-end md:self-auto">
          Menampilkan {filteredLogs.length} dari {logs.length} riwayat log.
        </p>
      </div>

      {/* Log Feed */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-sm" id="feed-audit-container">
        {filteredLogs.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm animate-fade-in" id="audit-empty">
            <ShieldAlert className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p>Tidak ada log keamanan yang sesuai dengan pencarian Anda.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60 max-h-[500px] overflow-y-auto" id="audit-logs-list">
            {filteredLogs.map((log) => (
              <div key={log.id_log} className="p-4 hover:bg-slate-950/25 flex items-start gap-3.5 transition-colors">
                <div className="bg-slate-950 text-indigo-400 p-2 rounded-xl mt-0.5 shrink-0 border border-slate-800/80">
                  <User className="w-4 h-4" />
                </div>
                <div className="text-left flex-1 min-w-0">
                  <p className="text-xs text-slate-200 font-normal whitespace-pre-wrap leading-relaxed">
                    {log.aktivitas_detail}
                  </p>
                  <div className="flex items-center gap-4 mt-2 text-[10px] text-slate-500 font-mono font-semibold">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {log.timestamp}
                    </span>
                    <span>LOG ID: {log.id_log}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
