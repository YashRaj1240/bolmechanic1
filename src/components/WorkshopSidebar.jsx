'use client';

import { useState } from 'react';
import { Search, Activity, FileText, CheckCircle2, IndianRupee, Cpu } from 'lucide-react';
import { dtcDatabase } from '../data/dtcDatabase';

export default function WorkshopSidebar({
  jobHistory = [],
  activeDtcCode,
  onSelectDtc,
  onSelectJob,
}) {
  const [search, setSearch] = useState('');

  const dtcList = Object.values(dtcDatabase).filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.code.toLowerCase().includes(q) ||
      d.title.toLowerCase().includes(q) ||
      d.titleHi.toLowerCase().includes(q)
    );
  });

  const totalRevenue = jobHistory.reduce((sum, j) => sum + (j.total || 0), 0);

  return (
    <aside className="flex flex-col gap-4 h-full">
      {/* Daily Workshop Telemetry Summary */}
      <div className="glass-panel rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workshop Today
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
            <Activity className="w-3 h-3" /> Bay 01 Online
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-[#090c12] border border-white/5 rounded-xl p-3">
            <p className="text-[11px] text-slate-400">Revenue Logged</p>
            <p className="text-lg font-bold text-white flex items-center gap-0.5 mt-0.5 tabular-nums">
              <IndianRupee className="w-4 h-4 text-orange-400" />
              {totalRevenue.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-[#090c12] border border-white/5 rounded-xl p-3">
            <p className="text-[11px] text-slate-400">Job Cards</p>
            <p className="text-lg font-bold text-white mt-0.5 tabular-nums">
              {jobHistory.length}
            </p>
          </div>
        </div>
      </div>

      {/* Recent Job Cards */}
      {jobHistory.length > 0 && (
        <div className="glass-panel rounded-2xl p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-orange-400" /> Saved Job Cards
          </h3>
          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {jobHistory.map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => onSelectJob && onSelectJob(job)}
                className="w-full text-left p-2.5 rounded-xl bg-[#090c12] hover:bg-white/5 border border-white/5 hover:border-orange-500/30 transition-all flex items-center justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {job.customer ? `${job.customer} ji` : 'Walk-in'} • {job.vehicle || 'Vehicle'}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">{job.id}</p>
                </div>
                <div className="text-right flex-shrink-0 ml-2">
                  <p className="text-xs font-bold text-orange-400 tabular-nums">₹{job.total}</p>
                  {job.status === 'sent' && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-400">
                      <CheckCircle2 className="w-2.5 h-2.5" /> Sent
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Searchable OBD-II Fault Library */}
      <div className="glass-panel rounded-2xl p-4 flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-cyan-400" /> OBD-II Fault Index
          </h3>
          <span className="text-[10px] text-slate-500">{dtcList.length} codes</span>
        </div>

        <div className="relative mb-3">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search P0401, EGR, misfire..."
            className="w-full bg-[#090c12] border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500/50"
          />
        </div>

        <div className="space-y-1.5 overflow-y-auto pr-1 flex-1 max-h-[320px] lg:max-h-none">
          {dtcList.map((dtc) => {
            const isSelected = activeDtcCode === dtc.code;
            const dotColor =
              dtc.severity === 'high'
                ? 'bg-red-400'
                : dtc.severity === 'medium'
                  ? 'bg-orange-400'
                  : 'bg-emerald-400';

            return (
              <button
                key={dtc.code}
                type="button"
                onClick={() => onSelectDtc && onSelectDtc(dtc.code)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                  isSelected
                    ? 'bg-orange-500/10 border-orange-500/40'
                    : 'bg-[#090c12] border-white/5 hover:border-white/15 hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-orange-400">{dtc.code}</span>
                  <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                </div>
                <p className="text-xs text-slate-200 font-medium mt-0.5 truncate">{dtc.title}</p>
                <p className="text-[11px] text-slate-400 truncate">{dtc.titleHi}</p>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
