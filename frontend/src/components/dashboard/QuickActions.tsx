import React from 'react';
import { Upload, Sparkles, FileText, Cpu, ArrowUpRight } from 'lucide-react';

interface QuickActionsProps {
  onOpenUpload: () => void;
  onOpenDemo: () => void;
}

export const QuickActions: React.FC<QuickActionsProps> = ({ onOpenUpload, onOpenDemo }) => {
  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-4">
      <h3 className="font-bold text-slate-100 text-lg">Quick Execution Actions</h3>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={onOpenUpload}
          className="flex items-center justify-between p-4 rounded-xl bg-gradient-to-r from-sky-500/10 to-cyan-500/10 border border-sky-500/20 hover:border-sky-500/50 hover:bg-sky-500/20 transition-all text-left group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-sky-500 text-white flex items-center justify-center shadow-lg shadow-sky-500/30">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-100 text-sm">Upload DWF Drawing</h4>
              <p className="text-[11px] text-slate-400">Process CAD .dwf file</p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-sky-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </button>

        <button
          onClick={onOpenDemo}
          className="flex items-center justify-between p-4 rounded-xl bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/20 hover:border-cyan-500/50 hover:bg-cyan-500/20 transition-all text-left group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-500 text-white flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h4 className="font-bold text-slate-100 text-sm">Try Demo Project</h4>
              <p className="text-[11px] text-slate-400">2-Storey Villa interactive model</p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-cyan-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </button>
      </div>
    </div>
  );
};
