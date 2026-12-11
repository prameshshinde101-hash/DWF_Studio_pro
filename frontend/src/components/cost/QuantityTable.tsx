import React from 'react';
import { QuantityEstimate } from '../../types';
import { Layers, Info } from 'lucide-react';

interface QuantityTableProps {
  quantities: QuantityEstimate[];
}

export const QuantityTable: React.FC<QuantityTableProps> = ({ quantities }) => {
  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-100 text-lg flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-400" />
            Material Quantity Takeoffs (BOQ)
          </h3>
          <p className="text-xs text-slate-400">Automated volume & surface area calculations from 3D geometry elements</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950/80 text-slate-400 font-mono text-[10px] uppercase border-b border-slate-800">
            <tr>
              <th className="py-3 px-4 rounded-l-lg">Material Item</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Calculated Quantity</th>
              <th className="py-3 px-4">Unit</th>
              <th className="py-3 px-4 rounded-r-lg">Calculation Basis / Formula</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {quantities.map((q) => (
              <tr key={q.id} className="hover:bg-slate-800/30 transition-colors">
                <td className="py-3.5 px-4 font-semibold text-slate-100">{q.material_name}</td>
                <td className="py-3.5 px-4 text-slate-400">
                  <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                    {q.category}
                  </span>
                </td>
                <td className="py-3.5 px-4 font-mono font-bold text-sky-400 text-sm">
                  {q.quantity.toLocaleString('en-IN')}
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-400">{q.unit}</td>
                <td className="py-3.5 px-4 text-slate-400 italic text-[11px] font-mono">
                  {q.formula || 'Extracted element geometry area/volume calculation'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
