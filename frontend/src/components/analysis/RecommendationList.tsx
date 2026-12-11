import React from 'react';
import { Recommendation } from '../../types';
import { AlertTriangle, Info, CheckCircle2, ArrowRight, Lightbulb } from 'lucide-react';

interface RecommendationListProps {
  recommendations: Recommendation[];
}

export const RecommendationList: React.FC<RecommendationListProps> = ({ recommendations }) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-100 text-lg flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-400" />
            AI Design Recommendations
          </h3>
          <p className="text-xs text-slate-400">Targeted observations to improve efficiency, safety, and reduce construction costs</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {recommendations.map((rec) => {
          const isHigh = rec.severity === 'High';
          const isMedium = rec.severity === 'Medium';

          return (
            <div 
              key={rec.id}
              className={`p-5 rounded-2xl border bg-slate-900/80 backdrop-blur-md shadow-xl space-y-3 relative overflow-hidden transition-all hover:border-sky-500/40 ${
                isHigh 
                  ? 'border-rose-500/30' 
                  : isMedium 
                  ? 'border-amber-500/30' 
                  : 'border-slate-800'
              }`}
            >
              {/* Badges */}
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase border ${
                  isHigh 
                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' 
                    : isMedium 
                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                }`}>
                  {rec.severity} Severity
                </span>

                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-sky-400 bg-sky-500/10 border border-sky-500/20">
                  {rec.category}
                </span>
              </div>

              {/* Title */}
              <h4 className="font-bold text-slate-100 text-sm leading-snug">{rec.title}</h4>

              {/* Recommendation */}
              <p className="text-xs text-slate-300 leading-relaxed font-medium bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                {rec.recommendation}
              </p>

              {/* Explanation */}
              {rec.explanation && (
                <p className="text-[11px] text-slate-400 leading-relaxed italic flex items-start gap-1.5 pt-1">
                  <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>{rec.explanation}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
