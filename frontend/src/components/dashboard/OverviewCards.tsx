import React from 'react';
import { DashboardOverviewData } from '../../types';
import { Box, FileCheck, IndianRupee, AlertTriangle, TrendingUp } from 'lucide-react';
import { formatCurrencyINR } from '../../utils/formatters';

interface OverviewCardsProps {
  data: DashboardOverviewData;
}

export const OverviewCards: React.FC<OverviewCardsProps> = ({ data }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Projects */}
      <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden group hover:border-sky-500/40 transition-all">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">Total Projects</p>
            <h3 className="text-2xl font-bold text-slate-100 mt-1">{data.total_projects}</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 group-hover:scale-110 transition-transform">
            <Box className="w-6 h-6" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Active Drawings Engine</span>
        </div>
      </div>

      {/* Files Processed */}
      <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden group hover:border-cyan-500/40 transition-all">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">DWF Files Processed</p>
            <h3 className="text-2xl font-bold text-slate-100 mt-1">{data.files_processed}</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
            <FileCheck className="w-6 h-6" />
          </div>
        </div>
        <div className="mt-3 text-[11px] text-slate-400">
          <span>100% Normalized JSON Schema</span>
        </div>
      </div>

      {/* Construction Value */}
      <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden group hover:border-emerald-500/40 transition-all">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">Est. Construction Value</p>
            <h3 className="text-2xl font-bold text-emerald-400 mt-1">
              {formatCurrencyINR(data.total_construction_value)}
            </h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
            <IndianRupee className="w-6 h-6" />
          </div>
        </div>
        <div className="mt-3 text-[11px] text-slate-400">
          <span>Calculated at Pune Standard Rates</span>
        </div>
      </div>

      {/* Design Issues */}
      <div className="bg-slate-900/80 backdrop-blur-md p-5 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden group hover:border-amber-500/40 transition-all">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-mono text-slate-400 uppercase tracking-wider">Design Issues Detected</p>
            <h3 className="text-2xl font-bold text-amber-400 mt-1">{data.design_issues_count}</h3>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
        <div className="mt-3 text-[11px] text-amber-400/80">
          <span>AI Optimization Opportunities</span>
        </div>
      </div>
    </div>
  );
};
