import type { BudgetKey, ConstructionBudget } from './constructionBudget.ts';

export const SCHEDULE_MODE_LABELS = { standard: 'Standard', fast: 'Fast-Track', monsoon: 'Monsoon Buffer' } as const;
export type ScheduleMode = keyof typeof SCHEDULE_MODE_LABELS;
/** Percent of the reference trade gang's output per shift, keyed by phase number. */
export type PhaseProductivity = Partial<Record<number, number>>;
export interface SchedulePhase {
  id: number;
  title: string;
  tasks: string[];
  crew: string;
  workers: number;
  productivity: number;
  workDays: number;
  holdDays: number;
  weatherDays: number;
  duration: number;
  startDay: number;
  endDay: number;
  critical: boolean;
  floatDays: number;
  basis: string;
  inspection: string;
}
export interface ConstructionSchedule {
  mode: ScheduleMode;
  crews: number;
  storeys: number;
  totalDays: number | null;
  criticalPathDays: number | null;
  peakWorkers: number | null;
  personDays: number | null;
  phases: SchedulePhase[];
  reason: string | null;
}

type Crew = Record<string, number>;
type Cycle = { workDays: number; holdDays: number; weatherDays: number };
type Span = { first: number; last: number; shifts: number };
type Timing = { start: number; end: number; shifts: Span[] };
const nextShift = (day: number) => day % 7 === 0 ? day + 1 : day;
const previousShift = (day: number) => day % 7 === 0 ? day - 1 : day;
// Day 1 is Monday. Every seventh day is a rest day; passive holds run through it.
function lastShift(first: number, shifts: number) {
  return first + shifts - 1 + Math.floor(((first - 1) % 7 + shifts - 1) / 6);
}
function place(cycles: Cycle[], earliest: number): Timing {
  let end = earliest - 1;
  const shifts: Span[] = [];
  for (const cycle of cycles) {
    const first = nextShift(end + 1);
    const last = lastShift(first, cycle.workDays);
    shifts.push({first, last, shifts: cycle.workDays});
    end = last + cycle.holdDays + cycle.weatherDays;
  }
  return {start: shifts[0].first, end, shifts};
}
const within = (n: number, min: number, max: number, fallback: number) =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
const fmt = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function constructionSchedule(budget: ConstructionBudget, storeyCount: number,
  mode: ScheduleMode = 'standard', crewCount = 1, outputs: PhaseProductivity = {}): ConstructionSchedule {
  const storeys = Math.max(1, Math.round(Number.isFinite(storeyCount) ? storeyCount : 1));
  const crews = Math.round(within(crewCount, 1, 100, 1));
  const unavailable = (reason: string): ConstructionSchedule => ({mode, crews, storeys, totalDays: null,
    criticalPathDays: null, peakWorkers: null, personDays: null, phases: [], reason});
  if (!(budget.floorArea > 0) || !Number.isFinite(budget.floorArea)) {
    return unavailable('A full-building timeline needs a confirmed gross floor area. Select the floor plan in 3D Model or enter the area in Cost Takeoff.');
  }
  const lines = new Map(budget.categories.flatMap(category => category.items.map(item => [item.key, item] as const)));
  const keys: BudgetKey[] = ['foundation','floorSlab','roofSlab','beam','column','masonry','plumbing','electrical','finish','tiling','door','window'];
  if (lines.has('membrane')) keys.push('membrane');
  const missing = keys.filter(key => !Number.isFinite(lines.get(key)?.quantity) || lines.get(key)!.quantity < 0);
  if (missing.length) return unavailable('Confirm these quantities in Cost Takeoff to estimate the complete schedule: ' + missing.map(key => lines.get(key)?.label || key).join(', ') + '.');
  const q = (key: BudgetKey) => lines.get(key)!.quantity!;
  if (!keys.some(key => q(key) > 0)) return unavailable('The project has zero scheduled work. Review the quantities in Cost Takeoff.');

  const phases: SchedulePhase[] = [];
  const cyclesById = new Map<number, Cycle[]>();
  const fast = mode === 'fast';
  // One raw work unit is one reference gang-shift. Some structural packages repeat a
  // pour and hold per storey; separate cycles keep workers off each passive hold.
  function add(id: number, title: string, rawShifts: number[], holdPerCycle: number, weatherFraction: number,
    gang: Crew, basis: string, tasks: string[], inspection: string) {
    const crewsHere = crews * (fast && [3,4,5,8].includes(id) ? 2 : 1);
    const productivity = within(outputs[id] ?? 100, 25, 400, 100);
    const cycles = rawShifts.filter(n => n > 0).map(n => ({
      workDays: Math.ceil(n / (crewsHere * productivity / 100)), holdDays: holdPerCycle,
      weatherDays: mode === 'monsoon' ? Math.ceil(n * weatherFraction) : 0,
    }));
    if (!cycles.length) return;
    const workers = Object.values(gang).reduce((sum, count) => sum + count, 0) * crewsHere;
    const crew = Object.entries(gang).map(([role,count]) => (count*crewsHere) + ' ' + role).join(', ');
    phases.push({id, title, tasks, crew, workers, productivity, basis, inspection,
      workDays: cycles.reduce((sum, cycle) => sum + cycle.workDays, 0),
      holdDays: cycles.length * holdPerCycle, weatherDays: cycles.reduce((sum, cycle) => sum + cycle.weatherDays, 0),
      startDay: 0, endDay: 0, duration: 0, critical: false, floatDays: 0});
    cyclesById.set(id, cycles);
  }

  const footprint = q('foundation');
  const groundFloor = q('floorSlab') / storeys;
  const framePerStorey = (q('column') + q('beam')) / storeys;
  const groundConcrete = groundFloor + framePerStorey;
  const roof = q('roofSlab');
  const upperConcrete = groundConcrete * (storeys - 1) + roof;
  const structuralCrew = {masons: 2, carpenters: 3, 'steel fixers': 3, helpers: 6};
  const roofArea = lines.has('membrane') ? q('membrane') : (roof > 0 ? budget.floorArea! / storeys : 0);
  const areaPerGangShift = (quantity: number, rate: number, work: string) => `${fmt(quantity)} m² ${work} at ${rate} m²/gang-shift`;

  add(1, 'Site Mobilization & Earthwork Excavation', [footprint > 0 ? 2 + footprint / 30 : 0], 0, 0.35,
    {'survey lead': 1, operators: 2, helpers: 4}, `${areaPerGangShift(footprint,30,'of foundation footprint')}, plus 2 gang-shifts for setup.`,
    ['Set out the building and confirm access', 'Excavate and prepare the foundation work area'], 'Confirm setting-out dimensions and founding level.');
  add(2, 'Substructure & Plinth Beam', [footprint / 14], 7, 0.25,
    {masons: 3, 'steel fixers': 2, carpenters: 2, helpers: 5}, areaPerGangShift(footprint,14,'of foundation and plinth') + '.',
    ['Prepare footings, reinforcement and formwork', 'Place concrete and complete plinth backfill'], 'Review footing and plinth records before releasing the frame work.');
  add(3, 'Ground Floor RCC Frame & Slab', [groundConcrete / 2.7], 7, 0.2, structuralCrew,
    `${fmt(groundConcrete)} m³ floor slab, beam and column work at 2.7 m³/gang-shift. Frame and floor slab quantities are apportioned across ${storeys} storey(s).`,
    ['Set out the ground-floor frame and formwork', 'Place reinforcement and concrete and allow for curing'], 'Confirm the ground-floor frame release with the site engineer.');
  const upperCycles = Math.max(1, storeys - 1);
  // Model geometry bounds this count. Refuse unrepresentable external inputs before allocating cycles.
  if (!Number.isSafeInteger(storeys) || storeys > 10000) return unavailable('Review the model storey count before scheduling the frame.');
  const upperShifts = Array.from({length:upperCycles}, (_,i) => ((storeys > 1 ? groundConcrete : 0) + (i === upperCycles - 1 ? roof : 0)) / 2.7);
  add(4, storeys > 1 ? 'Upper Floor RCC Frame & Roof Slab' : 'Roof Slab & Curing', upperShifts, 14, 0.2,
    structuralCrew, `${fmt(upperConcrete)} m³ at 2.7 m³/gang-shift across ${upperShifts.filter(n=>n>0).length} pour cycle(s), including ${fmt(roof)} m³ of roof concrete.`,
    ['Sequence structural work and formwork by level', 'Complete planned pours and allow each cycle to cure'], 'Obtain approval for formwork release and access to the completed areas.');
  add(5, 'External & Internal Partition Masonry', [q('masonry') / 4], 0, 0.1,
    {masons: 4, helpers: 4}, `${fmt(q('masonry'))} m³ blockwork at 4 m³/gang-shift.`,
    ['Set out wall lines and openings', 'Lay external walls and internal partitions'], 'Check wall alignment, openings and released work zones.');
  const plumbing = q('plumbing'), electrical = q('electrical');
  add(6, 'MEP Concealed Rough-Ins', [Math.max(plumbing / 22, electrical / 25)], 0, 0,
    {...(plumbing ? {plumbers: 2} : {}), ...(electrical ? {electricians: 2} : {}), helpers: 2},
    `${areaPerGangShift(plumbing,22,'plumbing')} and ${areaPerGangShift(electrical,25,'electrical')}. Separate trades work in parallel; the longer sets the duration.`,
    ['Set out service routes in released walls', 'Complete concealed services before plaster'], 'Record concealed-service tests before covering routes.');
  const finish = q('finish');
  add(7, 'Plaster & Terrace Waterproofing', [finish / 55 + roofArea / 45], roofArea ? 3 : 0, 0.15,
    {masons: 4, helpers: 5}, `${areaPerGangShift(finish,55,'plaster')} plus ${areaPerGangShift(roofArea,45,'roof waterproofing')}.`,
    ['Prepare surfaces and apply scheduled plaster', 'Complete applicable roof waterproofing and checks'], 'Inspect finished surfaces and sign off waterproofing where included.');
  const tiledArea = q('tiling'), openings = q('door') + q('window');
  add(8, 'Flooring, Doors & Glazing', [Math.max(tiledArea / 16, openings / 2.5)], 0, 0,
    {...(tiledArea ? {tilers: 3} : {}), ...(openings ? {installers: 2} : {}), helpers: 3},
    `${areaPerGangShift(tiledArea,16,'tiling')} and ${fmt(openings)} door/window sets at 2.5 sets/gang-shift. Separate trades work in parallel.`,
    ['Lay and finish scheduled floor surfaces', 'Fit and adjust door and window sets'], 'Check finished levels and operation of installed doors and windows.');
  add(9, 'Painting, Fixtures, Snagging & Handover', [finish / 95 + Math.max(plumbing / 85, electrical / 90) + 2], 0, 0,
    {...(finish ? {painters: 3} : {}), ...(plumbing ? {plumbers: 1} : {}), ...(electrical ? {electricians: 1} : {}), helpers: 2},
    `${areaPerGangShift(finish,95,'paint')}; fit-out uses ${fmt(plumbing)} m² plumbing at 85 and ${fmt(electrical)} m² electrical at 90 m²/gang-shift in parallel, plus 2 gang-shifts for handover.`,
    ['Complete paint and scheduled service fit-out', 'Close snags, clean the site and hand over'], 'Sign off the final snag list and handover records.');

  if (phases.some(p => !Number.isSafeInteger(p.workDays + p.weatherDays) || p.workDays + p.weatherDays > 1e10)) {
    return unavailable('The calculated duration exceeds the planning range. Check the drawing scale and takeoff quantities.');
  }
  // The accelerated scenario hands the first completed masonry zone to a separate MEP
  // gang halfway through the blockwork shifts. Plaster must wait for both trades to finish.
  type Link = {from: number; to: number; zone: boolean};
  const links: Link[] = phases.slice(1).map((phase,i) => ({from: phases[i].id, to: phase.id,
    zone: fast && phases[i].id === 5 && phase.id === 6}));
  const zoneLink = links.find(link => link.zone);
  if (zoneLink) {
    const join = phases.find(phase => phase.id > 6)!;
    links.push({from: 5, to: join.id, zone: false});
  }
  const release = (timing: Timing, zone: boolean) => zone
    ? lastShift(timing.start, Math.ceil(timing.shifts[0].shifts / 2)) + 1 : timing.end + 1;
  const timings = new Map<number, Timing>();
  const workersAtDay = new Map<number, number>();
  let personDays = 0;
  for (const phase of phases) {
    const earliest = Math.max(1, ...links.filter(link=>link.to===phase.id).map(link=>release(timings.get(link.from)!,link.zone)));
    const timing = place(cyclesById.get(phase.id)!, earliest);
    timings.set(phase.id, timing);
    phase.startDay = timing.start;
    phase.endDay = timing.end;
    phase.duration = timing.end - timing.start + 1;
    personDays += phase.workDays * phase.workers;
    for (const span of timing.shifts) {
      workersAtDay.set(span.first, (workersAtDay.get(span.first) || 0) + phase.workers);
      workersAtDay.set(span.last + 1, (workersAtDay.get(span.last + 1) || 0) - phase.workers);
    }
  }
  let active = 0, peakWorkers = 0;
  for (const [,delta] of [...workersAtDay.entries()].sort(([a],[b])=>a-b)) {
    active += delta;
    peakWorkers = Math.max(peakWorkers, active);
  }
  const totalDays = phases[phases.length-1].endDay;
  // Backward pass respects the weekly calendar and the intermediate zone release.
  const latest = new Map<number,number>();
  for (const phase of [...phases].reverse()) {
    const successors = links.filter(link=>link.from===phase.id);
    let low = phase.startDay, high = totalDays;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const timing = place(cyclesById.get(phase.id)!, mid);
      if (timing.end <= totalDays && successors.every(link=>release(timing, link.zone) <= latest.get(link.to)!)) low = mid;
      else high = mid - 1;
    }
    const lastStart = previousShift(low);
    latest.set(phase.id,lastStart);
    phase.floatDays = lastStart - phase.startDay;
    phase.critical = phase.floatDays === 0;
  }
  return {mode, crews, storeys, totalDays, criticalPathDays: totalDays, peakWorkers, personDays, phases, reason: null};
}
