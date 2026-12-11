import React, { useState } from 'react';
import { CostEstimate } from '../../types';
import { IndianRupee, MapPin, Sparkles, Building, Sliders, ShieldAlert } from 'lucide-react';
import { formatCurrencyINR } from '../../utils/formatters';

interface CostBreakdownProps {
  cost: CostEstimate;
  onRecalculate: (location: string, type: string, quality: string) => void;
}

export const CostBreakdown: React.FC<CostBreakdownProps> = ({ cost, onRecalculate }) => {
  const [location, setLocation] = useState('Pune');
  const [quality, setQuality] = useState('Standard');
  const [buildingType, setBuildingType] = useState('Residential');

  const handleApply = () => {
    onRecalculate(location, buildingType, quality);
  };

  return (
    <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-6">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-slate-100 text-lg">Construction Cost Estimation</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Dynamic cost engine applying Indian market unit prices, location factors, and labour ratios
          </p>
        </div>

        {/* Big Total Price Box */}
        <div className="bg-slate-950 px-6 py-4 rounded-2xl border border-slate-800 flex items-center gap-6">
          <div>
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Total Estimated Cost</span>
            <span className="text-3xl font-black text-emerald-400">
              {formatCurrencyINR(cost.total_cost)}
            </span>
          </div>
          <div className="pl-6 border-l border-slate-800">
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Cost / sq.ft</span>
            <span className="text-lg font-bold text-sky-400 font-mono">
              ₹{cost.cost_per_sqft.toFixed(0)} / sq.ft
            </span>
          </div>
        </div>
      </div>

      {/* Recalculate Controls Bar */}
      <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">Project Location</label>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2 text-xs focus:border-sky-500"
          >
            <option value="Pune">Pune (Base 1.0x)</option>
            <option value="Mumbai">Mumbai (+25%)</option>
            <option value="Delhi NCR">Delhi NCR (+15%)</option>
            <option value="Bengaluru">Bengaluru (+10%)</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">Quality Level</label>
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2 text-xs focus:border-sky-500"
          >
            <option value="Standard">Standard Tier (₹1.0x)</option>
            <option value="Premium">Premium Spec (₹1.35x)</option>
            <option value="Luxury">Luxury Finish (₹1.75x)</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">Construction Type</label>
          <select
            value={buildingType}
            onChange={(e) => setBuildingType(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded-lg p-2 text-xs focus:border-sky-500"
          >
            <option value="Residential">Residential Villa</option>
            <option value="Commercial">Commercial Office</option>
          </select>
        </div>

        <button
          onClick={handleApply}
          className="w-full py-2 bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs rounded-lg transition-all shadow-md shadow-sky-500/20 flex items-center justify-center gap-1.5"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Update Estimation</span>
        </button>
      </div>

      {/* Primary Cost Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Estimated Material Cost</span>
          <span className="text-xl font-bold text-slate-100 font-mono mt-1 block">
            {formatCurrencyINR(cost.material_cost)}
          </span>
          <span className="text-[10px] text-slate-500">Concrete, steel, bricks, finishes</span>
        </div>

        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Estimated Labour Cost</span>
          <span className="text-xl font-bold text-sky-400 font-mono mt-1 block">
            {formatCurrencyINR(cost.labour_cost)}
          </span>
          <span className="text-[10px] text-slate-500">~35% skilled labour ratio</span>
        </div>

        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Equipment & Machinery</span>
          <span className="text-xl font-bold text-cyan-400 font-mono mt-1 block">
            {formatCurrencyINR(cost.equipment_cost)}
          </span>
          <span className="text-[10px] text-slate-500">Shuttering & scaffolding</span>
        </div>

        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Contingencies & Misc</span>
          <span className="text-xl font-bold text-slate-300 font-mono mt-1 block">
            {formatCurrencyINR(cost.misc_cost)}
          </span>
          <span className="text-[10px] text-slate-500">5% unforeseen site factors</span>
        </div>
      </div>
    </div>
  );
};
