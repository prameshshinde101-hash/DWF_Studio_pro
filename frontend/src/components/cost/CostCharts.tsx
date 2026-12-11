import React from 'react';
import { CostEstimate, QuantityEstimate } from '../../types';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend 
} from 'recharts';
import { BarChart3, PieChart as PieIcon } from 'lucide-react';
import { formatCurrencyINR } from '../../utils/formatters';

interface CostChartsProps {
  cost: CostEstimate;
  quantities: QuantityEstimate[];
}

const COLORS = ['#0284c7', '#38bdf8', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6'];

export const CostCharts: React.FC<CostChartsProps> = ({ cost, quantities }) => {
  // Pie chart data
  const pieData = [
    { name: 'Material Cost', value: cost.material_cost },
    { name: 'Labour Cost', value: cost.labour_cost },
    { name: 'Equipment Cost', value: cost.equipment_cost },
    { name: 'Misc & Contingencies', value: cost.misc_cost },
  ];

  // Category breakdown data for Bar Chart
  const categoryData = cost.category_breakdown 
    ? Object.entries(cost.category_breakdown).map(([key, val]) => ({
        name: key,
        cost: val
      }))
    : [
        { name: 'Civil Framework', cost: cost.material_cost * 0.4 },
        { name: 'Masonry', cost: cost.material_cost * 0.2 },
        { name: 'Finishes', cost: cost.material_cost * 0.2 },
        { name: 'Services', cost: cost.material_cost * 0.2 },
      ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Cost Distribution Pie Chart */}
      <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-sky-400" />
            Cost Distribution Breakdown
          </h4>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={5}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                formatter={(val: number) => formatCurrencyINR(val)}
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
              />
              <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Category-Wise Cost Bar Chart */}
      <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-slate-100 text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            Category-Wise Construction Costs (₹)
          </h4>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} margin={{ top: 10, right: 10, left: 10, bottom: 25 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis 
                dataKey="name" 
                stroke="#94a3b8" 
                tick={{ fontSize: 10 }} 
                interval={0}
                angle={-15}
                textAnchor="end"
              />
              <YAxis 
                stroke="#94a3b8" 
                tick={{ fontSize: 10 }}
                tickFormatter={(val) => `₹${(val / 100000).toFixed(1)}L`}
              />
              <Tooltip 
                formatter={(val: number) => formatCurrencyINR(val)}
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
              />
              <Bar dataKey="cost" fill="#38bdf8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
