import React, { useState, useMemo } from 'react';
import { TimelineEstimate, TimelinePhase } from '../../types';
import { 
  Clock, Calendar, AlertTriangle, CheckCircle2, 
  Users, Zap, CloudRain, HardHat, ShieldCheck, ArrowRight
} from 'lucide-react';

interface TimelineEstimatorProps {
  timeline?: TimelineEstimate | null;
  totalArea?: number;
  buildingType?: string;
  numFloors?: number;
}

// ── Phase template weights & minimum days (matches backend timeline_engine.py) ──
const PHASE_TEMPLATES = [
  {
    id: 1,
    name: 'Site Mobilization & Earthwork Excavation',
    baseWeight: 0.08,
    minDays: 12,
    critical: false,
    color: '#0284c7',
    tasks: ['Soil bearing test & boundary clearance', 'Survey grid marking & excavation of footing pits', 'Anti-termite chemical soil barrier treatment', 'PCC (Plain Cement Concrete 1:4:8) leveling bed'],
    crew: '1 Surveyor, 2 Operators, 6 Helpers',
    inspection_gate: 'PCC bed level verification & soil compaction sign-off'
  },
  {
    id: 2,
    name: 'Substructure & Plinth Level Beam',
    baseWeight: 0.13,
    minDays: 21,
    critical: true,
    color: '#0369a1',
    tasks: ['Isolated stepped column footings reinforcement', 'Plinth level tie-beam shuttering & casting', 'Bituminous coating on plinth masonry', 'Internal earth backfilling with mechanical ramming'],
    crew: '4 Masons, 3 Barbenders, 3 Carpenters, 6 Helpers',
    inspection_gate: '7-day concrete cube compressive strength test (min 17 MPa)'
  },
  {
    id: 3,
    name: 'Ground Floor RCC Frame & Slab Curing',
    baseWeight: 0.16,
    minDays: 28,
    critical: true,
    color: '#4f46e5',
    tasks: ['GF column reinforcement cage tying & casting', 'Beam centering and 125mm slab formwork', 'Conduit pipe layout for ceiling fans & light points', 'M25 grade ready-mix concrete pouring & 21-day pond curing'],
    crew: '4 Masons, 4 Barbenders, 4 Carpenters, 8 Helpers',
    inspection_gate: '28-day cube test (min 25 MPa) prior to prop removal'
  },
  {
    id: 4,
    name: 'First Floor RCC Frame & Roof Terrace Slab',
    baseWeight: 0.15,
    minDays: 25,
    critical: true,
    color: '#7c3aed',
    tasks: ['1st floor column casting & structural alignment', 'Terrace slab formwork with 1:100 drainage grading', 'Roof beam & slab casting with waterproofing compound', 'Continuous ponding water curing for 21 days'],
    crew: '4 Masons, 4 Barbenders, 4 Carpenters, 8 Helpers',
    inspection_gate: 'Terrace slope verification & de-shuttering inspection'
  },
  {
    id: 5,
    name: 'External & Internal Partition Masonry',
    baseWeight: 0.12,
    minDays: 18,
    critical: false,
    color: '#059669',
    tasks: ['230mm external AAC block envelope construction', '115mm internal room partition walls', 'Precast RCC door/window lintels & sunshades', 'Holdfast bracket anchoring for door frames'],
    crew: '6 Masons, 6 Helpers',
    inspection_gate: 'Plumb-line verticality & room diagonal squareness check'
  },
  {
    id: 6,
    name: 'MEP Concealed Rough-Ins (Plumbing & Elec)',
    baseWeight: 0.09,
    minDays: 14,
    critical: false,
    color: '#d97706',
    tasks: ['Wall chasing & heavy-duty PVC electrical conduits', 'CPVC hot/cold water supply pipe concealment', 'Soil and waste vertical drainage pipe stacks', 'Distribution board (DB) and switchbox installation'],
    crew: '2 Electricians, 2 Plumbers, 4 Helpers',
    inspection_gate: '10 kg/cm² hydrostatic pressure leak test for 24 hours'
  },
  {
    id: 7,
    name: 'Internal/External Plaster & Terrace Waterproofing',
    baseWeight: 0.11,
    minDays: 18,
    critical: true,
    color: '#ea580c',
    tasks: ['12mm smooth cement plaster on internal walls', '20mm two-coat sand-faced waterproof external plaster', 'Terrace polymer-modified elastomeric waterproofing membrane', 'Water ponding test on terrace for 72 hours'],
    crew: '6 Masons, 8 Helpers',
    inspection_gate: '72-hr zero-leakage ponding certificate on terrace'
  },
  {
    id: 8,
    name: 'Flooring, Wall Dado, Doors & Glazing',
    baseWeight: 0.10,
    minDays: 16,
    critical: false,
    color: '#0d9488',
    tasks: ['600×600 double-charged vitrified tile flooring', '7-foot glazed ceramic tile dado in all bathrooms', 'Granite kitchen platform with stainless steel sink', 'Teak wood main entrance door & UPVC sliding windows'],
    crew: '4 Tiling Masons, 2 Carpenters, 2 Glaziers, 4 Helpers',
    inspection_gate: 'Tile hollow-sound acoustic inspection & window water-tightness'
  },
  {
    id: 9,
    name: 'Painting, Fixtures, Snagging & Handover',
    baseWeight: 0.10,
    minDays: 14,
    critical: false,
    color: '#16a34a',
    tasks: ['Acrylic wall putty (2 coats) & primer application', '2 coats premium interior emulsion & exterior weathercoat', 'Modular electrical switches, LED lights, CP fittings & sanitaryware', 'Deep chemical cleaning, final snag rectifications & keys handover'],
    crew: '6 Painters, 2 Electricians, 2 Plumbers, 2 Cleaners',
    inspection_gate: 'Architect final handover punchlist clearance'
  }
];

const MODE_FACTORS = {
  standard: {
    multiplier: 1.0,
    crewRange: '16–18',
    avgCrew: 17,
    title: 'Standard Single Shift (8h)',
    desc: 'Optimal balance of quality, safety & budget. Includes standard IS:456 concrete curing periods.'
  },
  fast: {
    multiplier: 0.715,
    crewRange: '26–30',
    avgCrew: 28,
    title: 'Fast-Track Double Shift (16h)',
    desc: 'Accelerated execution using M25 RMC with plasticizers, pre-cured AAC blocks & overlapping MEP crews.'
  },
  monsoon: {
    multiplier: 1.17,
    crewRange: '14–16',
    avgCrew: 15,
    title: 'Monsoon Buffered (+40 Days)',
    desc: 'Includes planned weather contingencies for heavy rainfall periods, protecting exterior plastering.'
  }
};

// ── Dynamic timeline calculation engine (mirrors backend timeline_engine.py) ──
function calculateTimeline(areaSqm: number, floors: number, mode: 'standard' | 'fast' | 'monsoon') {
  // Benchmark: 240 m² (2 floors) → ~210 standard working days
  // Scale with area^0.45 and extra floors
  const areaScale = Math.pow(areaSqm / 240.0, 0.45);
  const floorScale = 1.0 + (Math.max(0, floors - 2) * 0.28);
  const baseCalcDays = Math.round(210 * areaScale * floorScale);
  const baseDays = Math.max(120, Math.min(750, baseCalcDays));

  const modeInfo = MODE_FACTORS[mode];
  let totalDays = Math.round(baseDays * modeInfo.multiplier);
  const totalMonths = Math.round((totalDays / 30.4) * 10) / 10;

  // Build phases
  const phases: TimelinePhase[] = [];
  let runningDay = 1;
  let criticalDaysTotal = 0;

  for (let i = 0; i < PHASE_TEMPLATES.length; i++) {
    const tmpl = PHASE_TEMPLATES[i];
    const rawDays = Math.round(totalDays * tmpl.baseWeight);
    const minDaysFast = mode === 'fast' ? Math.max(10, Math.round(tmpl.minDays * 0.75)) : tmpl.minDays;
    let phaseDays = Math.max(minDaysFast, rawDays);

    // Last phase: balance to match total
    if (i === PHASE_TEMPLATES.length - 1) {
      const usedDays = phases.reduce((sum, p) => sum + p.days, 0);
      phaseDays = Math.max(12, totalDays - usedDays);
      totalDays = usedDays + phaseDays;
    }

    const startDay = runningDay;
    const endDay = runningDay + phaseDays - 1;
    runningDay = endDay + 1;

    if (tmpl.critical) criticalDaysTotal += phaseDays;

    phases.push({
      id: tmpl.id,
      name: tmpl.name,
      days: phaseDays,
      start_day: startDay,
      end_day: endDay,
      critical: tmpl.critical,
      color: tmpl.color,
      tasks: tmpl.tasks,
      crew: tmpl.crew,
      inspection_gate: tmpl.inspection_gate
    });
  }

  const totalManDays = Math.round(totalDays * modeInfo.avgCrew * 0.86);

  return {
    totalDays,
    months: totalMonths,
    criticalDays: criticalDaysTotal,
    crew: modeInfo.crewRange,
    manDays: totalManDays.toLocaleString('en-IN'),
    phases
  };
}

export const TimelineEstimator: React.FC<TimelineEstimatorProps> = ({
  totalArea = 240,
  buildingType = 'Residential Villa',
  numFloors = 2
}) => {
  const [scheduleMode, setScheduleMode] = useState<'standard' | 'fast' | 'monsoon'>('standard');

  // Compute all 3 modes for button labels
  const allModes = useMemo(() => ({
    standard: calculateTimeline(totalArea, numFloors, 'standard'),
    fast: calculateTimeline(totalArea, numFloors, 'fast'),
    monsoon: calculateTimeline(totalArea, numFloors, 'monsoon')
  }), [totalArea, numFloors]);

  const currentCfg = allModes[scheduleMode];

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-sky-500/5 to-slate-900 border border-emerald-500/20 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                <Clock className="w-5 h-5" />
              </span>
              <h3 className="text-base font-bold text-slate-100">
                Construction Schedule & Timeline Estimator
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Parametric duration estimation derived from {totalArea} m² ({(totalArea * 10.7639).toFixed(0)} sq.ft) {buildingType} • {numFloors} floors, CPWD labor constants, and IS:456 concrete curing guidelines.
            </p>
          </div>

          {/* Mode Selector */}
          <div className="flex items-center p-1 bg-slate-950/80 rounded-xl border border-slate-800">
            <button
              onClick={() => setScheduleMode('standard')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                scheduleMode === 'standard'
                  ? 'bg-sky-500 text-white shadow-md shadow-sky-500/25'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>🟢 Standard</span>
              <span className="text-[10px] opacity-80">({allModes.standard.totalDays}d)</span>
            </button>
            <button
              onClick={() => setScheduleMode('fast')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                scheduleMode === 'fast'
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-500/25'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>Fast-Track</span>
              <span className="text-[10px] opacity-80">({allModes.fast.totalDays}d)</span>
            </button>
            <button
              onClick={() => setScheduleMode('monsoon')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                scheduleMode === 'monsoon'
                  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/25'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CloudRain className="w-3 h-3" />
              <span>Monsoon</span>
              <span className="text-[10px] opacity-80">({allModes.monsoon.totalDays}d)</span>
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              <span>Total Duration</span>
            </div>
            <div className="text-2xl font-black font-mono text-emerald-400">
              {currentCfg.totalDays} <span className="text-xs text-slate-400 font-sans">Days</span>
            </div>
            <div className="text-[11px] text-slate-400">≈ {currentCfg.months} Calendar Months</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>Critical Path</span>
            </div>
            <div className="text-2xl font-black font-mono text-amber-400">
              {currentCfg.criticalDays} <span className="text-xs text-slate-400 font-sans">Days</span>
            </div>
            <div className="text-[11px] text-slate-400">Slab & beam curing cycles</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <HardHat className="w-3.5 h-3.5 text-sky-400" />
              <span>Peak Daily Crew</span>
            </div>
            <div className="text-2xl font-black font-mono text-sky-400">
              {currentCfg.crew} <span className="text-xs text-slate-400 font-sans">Workers</span>
            </div>
            <div className="text-[11px] text-slate-400">Masons, bar-benders, helpers</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <Users className="w-3.5 h-3.5 text-indigo-400" />
              <span>Labor Effort</span>
            </div>
            <div className="text-2xl font-black font-mono text-indigo-400">
              {currentCfg.manDays} <span className="text-xs text-slate-400 font-sans">Man-Days</span>
            </div>
            <div className="text-[11px] text-slate-400">Civil, MEP & finishes</div>
          </div>
        </div>
      </div>

      {/* Visual Gantt Bar */}
      <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-200">Gantt Phase Distribution</span>
          <span className="text-slate-400">Hover phases to inspect schedule</span>
        </div>

        <div className="w-full h-9 rounded-xl overflow-hidden flex bg-slate-950/70 border border-slate-800">
          {currentCfg.phases.map((p) => {
            const widthPct = ((p.days / currentCfg.totalDays) * 100).toFixed(1);
            return (
              <div
                key={p.id}
                style={{ width: `${widthPct}%`, backgroundColor: p.color }}
                title={`Phase ${p.id}: ${p.name} (Days ${p.start_day}–${p.end_day}, ${p.days}d)`}
                className="h-full flex items-center justify-center text-[10px] font-bold text-white transition-all hover:brightness-125 cursor-pointer select-none"
              >
                P{p.id}
              </div>
            );
          })}
        </div>

        <div className="flex justify-between text-[11px] text-slate-500 font-mono pt-1">
          <span>Day 1 (Excavation)</span>
          <span>Day {Math.round(currentCfg.totalDays * 0.25)} (GF Slab)</span>
          <span>Day {Math.round(currentCfg.totalDays * 0.50)} (1F Slab)</span>
          <span>Day {Math.round(currentCfg.totalDays * 0.75)} (Finishes)</span>
          <span>Day {currentCfg.totalDays} (Handover)</span>
        </div>
      </div>

      {/* Detailed Phase Cards */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
          Milestone Stages Breakdown (9 Phases)
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {currentCfg.phases.map((phase) => (
            <div
              key={phase.id}
              className={`p-4 rounded-xl bg-slate-900/60 border transition-all hover:border-slate-600 ${
                phase.critical ? 'border-amber-500/30 bg-amber-500/[0.02]' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span
                  style={{ backgroundColor: `${phase.color}20`, color: phase.color }}
                  className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                >
                  Phase {phase.id}
                </span>
                <span className="text-xs font-mono font-bold text-slate-200">
                  {phase.days} Days{' '}
                  <span className="text-[10px] text-slate-500 font-sans">
                    (D{phase.start_day}–D{phase.end_day})
                  </span>
                </span>
              </div>

              <h5 className="text-sm font-semibold text-slate-200 mb-2.5">
                {phase.name}
              </h5>

              <ul className="space-y-1 mb-3">
                {phase.tasks.map((task, tidx) => (
                  <li key={tidx} className="text-xs text-slate-400 flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 flex-shrink-0" />
                    <span>{task}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-sky-300 bg-sky-500/10 px-2 py-0.5 rounded font-mono">
                  👷 {phase.crew}
                </span>
                {phase.critical ? (
                  <span className="text-amber-400 flex items-center gap-1 font-semibold">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Critical Path</span>
                  </span>
                ) : (
                  <span className="text-emerald-400/80 font-medium">Standard Buffer</span>
                )}
              </div>

              <div className="mt-2 p-2 rounded-lg bg-slate-950/60 border border-slate-800/80 text-[10px] text-slate-400">
                <span className="text-slate-300 font-bold">Inspection Gate:</span> {phase.inspection_gate}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Schedule Guidance & Risks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-400">
            <Zap className="w-4 h-4" />
            <span>Schedule Acceleration Levers</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            • <strong>Concurrent MEP Chasing:</strong> Laying electrical conduits and drainage stacks simultaneously with partition masonry saves <strong>14 calendar days</strong>.
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            • <strong>High-Strength RMC Admixtures:</strong> M25 concrete with plasticizers accelerates pour time from 3 days per slab to <strong>1 single day</strong>.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Structural Curing & Quality Gates</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            • <strong>Mandatory RCC Curing:</strong> IS:456 requires minimum <strong>14–21 days</strong> wet curing for slabs. De-shuttering before 28-day cube strength is reached risks deflection.
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            • <strong>Terrace Waterproofing Test:</strong> Conduct a 72-hour ponding test on the roof slab prior to internal gypsum/paint finishes to prevent moisture damage.
          </p>
        </div>
      </div>
    </div>
  );
};
