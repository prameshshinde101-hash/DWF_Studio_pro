import React from 'react';
import { AIAnalysis } from '../../types';
import { Sparkles, ShieldCheck } from 'lucide-react';

interface ScoreCardProps {
  analysis: AIAnalysis;
}

export const ScoreCard: React.FC<ScoreCardProps> = ({ analysis }) => {
  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-6">
      {/* Header & Overall Score */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-sky-400" />
            <h3 className="font-bold text-slate-100 text-lg">AI Design Health Score</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Automated heuristic score evaluating space efficiency, material load, and structural layout
          </p>
        </div>

        {/* Big Badge */}
        <div className="flex items-center gap-4 bg-slate-950 px-5 py-3 rounded-2xl border border-slate-800">
          <div>
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Overall Design Rating</span>
            <span className="text-3xl font-extrabold bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
              {analysis.overall_score}/100
            </span>
          </div>
          <div className="w-12 h-12 rounded-full border-4 border-sky-500/30 border-t-sky-400 animate-spin-slow flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-sky-400" />
          </div>
        </div>
      </div>

      {/* Sub-Score Progress Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Space Utilization */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Space Utilization</span>
            <span className="font-mono font-bold text-sky-400">{analysis.space_score}%</span>
          </div>
          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div className="bg-sky-400 h-full rounded-full" style={{ width: `${analysis.space_score}%` }} />
          </div>
        </div>

        {/* Material Efficiency */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Material Efficiency</span>
            <span className="font-mono font-bold text-cyan-400">{analysis.material_score}%</span>
          </div>
          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div className="bg-cyan-400 h-full rounded-full" style={{ width: `${analysis.material_score}%` }} />
          </div>
        </div>

        {/* Layout Consistency */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Layout Consistency</span>
            <span className="font-mono font-bold text-emerald-400">{analysis.consistency_score}%</span>
          </div>
          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${analysis.consistency_score}%` }} />
          </div>
        </div>

        {/* Cost Efficiency */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Cost Efficiency</span>
            <span className="font-mono font-bold text-amber-400">{analysis.cost_score}%</span>
          </div>
          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div className="bg-amber-400 h-full rounded-full" style={{ width: `${analysis.cost_score}%` }} />
          </div>
        </div>
      </div>

      {analysis.summary && (
        <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 italic">
          "{analysis.summary}"
        </p>
      )}
    </div>
  );
};
