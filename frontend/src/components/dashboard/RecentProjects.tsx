import React from 'react';
import { Project } from '../../types';
import { Box, Calendar, CheckCircle2, ChevronRight, Layers, Sparkles } from 'lucide-react';
import { formatCurrencyINR, formatDate } from '../../utils/formatters';

interface RecentProjectsProps {
  projects: Project[];
  onOpenProject: (project: Project) => void;
}

export const RecentProjects: React.FC<RecentProjectsProps> = ({ projects, onOpenProject }) => {
  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-100 text-lg">Recent Engineering Projects</h3>
          <p className="text-xs text-slate-400">Processed drawings and estimated 3D building models</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950/80 text-slate-400 font-mono text-[10px] uppercase border-b border-slate-800">
            <tr>
              <th className="py-3 px-4 rounded-l-lg">Project Name</th>
              <th className="py-3 px-4">Building Type</th>
              <th className="py-3 px-4">Upload Date</th>
              <th className="py-3 px-4">3D Elements</th>
              <th className="py-3 px-4">Est. Cost (₹)</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right rounded-r-lg">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {projects.map((proj) => (
              <tr 
                key={proj.id} 
                className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                onClick={() => onOpenProject(proj)}
              >
                <td className="py-3.5 px-4 font-semibold text-slate-100 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                    <Box className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span>{proj.name}</span>
                      {proj.is_demo === 1 && (
                        <span className="px-1.5 py-0.5 text-[9px] font-mono bg-sky-500/20 text-sky-300 border border-sky-500/30 rounded">
                          DEMO
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 block truncate max-w-xs">{proj.description}</span>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-slate-400 font-medium">{proj.building_type}</td>
                <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">{formatDate(proj.created_at)}</td>
                <td className="py-3.5 px-4 font-mono font-medium text-slate-300">
                  <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-sky-400">
                    {proj.status === 'Imported' ? 'Drawing geometry' : (proj.element_count ?? 0) + ' elements'}
                  </span>
                </td>
                <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">
                  {proj.status === 'Imported' || proj.estimated_cost == null ? '—' : formatCurrencyINR(proj.estimated_cost)}
                </td>
                <td className="py-3.5 px-4">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" />
                    {proj.status}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenProject(proj);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20 hover:bg-sky-500 hover:text-white transition-all flex items-center gap-1 ml-auto"
                  >
                    <span>Open 3D</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
