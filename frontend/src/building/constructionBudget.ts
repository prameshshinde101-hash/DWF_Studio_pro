import type { BuildingResult } from './reconstruct.ts';
import { priceMaterialBoq, type ComponentRates, type MaterialRow } from './materialBoq.ts';
export { editMaterialRate, editPackageRate, hasMaterialRateOverride } from './materialBoq.ts';
export type { MaterialKey, MaterialRow } from './materialBoq.ts';

// Installed INR planning allowances for a conventional residential RCC frame.
// Concrete rates include reinforcement, formwork and placing. Masonry excludes finishes.
export const budgetRates = {
  foundation: 1850, floorSlab: 15500, roofSlab: 15500, beam: 16500, column: 17000,
  masonry: 6800, tiling: 1500, door: 18000, window: 12000,
  plumbing: 850, electrical: 950, finish: 390, membrane: 450,
};
export type BudgetKey = keyof typeof budgetRates;
export type BudgetValues = Partial<Record<BudgetKey, number>>;
export interface BudgetInputs {
  floorArea?: number;
  quantities?: BudgetValues;
  rates?: BudgetValues;
  componentRates?: ComponentRates;
}
export interface BudgetItem {
  key: BudgetKey;
  label: string;
  unit: string;
  quantity: number | null;
  rate: number;
  basis: string;
  amount: number | null;
}
export interface BudgetCategory {label: string; items: BudgetItem[]; amount: number | null}
export interface ConstructionBudget {
  categories: BudgetCategory[];
  materials: MaterialRow[];
  floorArea: number | null;
  areaBasis: string;
  subtotal: number | null;
  contingency: number | null;
  total: number | null;
}

const valid = (n: number | undefined | null): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0;
const scaled = (quantity: number | null, factor: number) => quantity === null ? null : quantity * factor;
function sumKnown(values: (number | null)[]) {
  let sum = 0;
  for (const value of values) {
    if (value === null) return null;
    sum += value;
  }
  return sum;
}

export function constructionBudget(building: BuildingResult, inputs: BudgetInputs = {}): ConstructionBudget {
  const geo = building.budgetGeometry;
  const manualArea = valid(inputs.floorArea) && inputs.floorArea > 0;
  const floorArea = manualArea ? inputs.floorArea! : geo.floorArea;
  const areaBasis = manualArea ? 'Entered gross floor area for all occupied storeys.' : geo.areaBasis;
  const footprint = manualArea && floorArea !== null
    ? (geo.floorArea && geo.footprint ? floorArea * geo.footprint / geo.floorArea : floorArea)
    : geo.footprint;
  const items = building.elements;
  function line(key: BudgetKey, label: string, unit: string, modelQuantity: number | null, basis: string): BudgetItem {
    const entered = inputs.quantities?.[key];
    const quantity = valid(entered) ? entered : modelQuantity;
    const rate = valid(inputs.rates?.[key]) ? inputs.rates![key]! : budgetRates[key];
    return {key,label,unit,quantity,rate,basis:valid(entered) ? 'Quantity entered for this drawing.' : basis,
      amount:quantity === null ? null : Math.round(quantity * rate)};
  }
  function category(label: string, ...lines: BudgetItem[]): BudgetCategory {
    return {label,items:lines,amount:sumKnown(lines.map(item=>item.amount))};
  }
  // Fill uncovered slab area only. A tiny detail on a slab layer cannot supply a whole floor.
  let roofCoverage: number | null = null;
  function slab(roof: boolean) {
    const slabs = items.filter(el=>el.kind === 'slab' && !el.duplicateSlab && Boolean(el.isRoof) === roof && (el.volumeM3 ?? 0) > 0);
    const measured = slabs.reduce((sum,el)=>sum+el.volumeM3!,0);
    const covered = slabs.reduce((sum,el)=>sum+(el.areaM2 ?? 0),0);
    const target = roof ? footprint : floorArea;
    const missing = target === null ? null : Math.max(0,target-covered);
    const quantity = missing === null ? (measured || null) : measured + missing * geo.slabThickness;
    const basis = missing === null ? 'Modeled slab volume where identified. Confirm the plan area to allow for coverage.'
      : 'Modeled '+measured.toFixed(2)+' m³ plus '+missing.toFixed(2)+' m² uncovered × '+geo.slabThickness.toFixed(3)+' m assumed slab thickness.';
    const item = line(roof?'roofSlab':'floorSlab',roof?'Roof slab':'Floor slabs','m³',quantity,basis);
    if (roof) {
      const planArea = target === null ? (covered || null) : Math.max(target, covered);
      roofCoverage = planArea;
      if (valid(inputs.quantities?.roofSlab)) {
        const thickness = planArea && quantity ? quantity / planArea : geo.slabThickness;
        roofCoverage = thickness > 0 ? item.quantity! / thickness : null;
      }
    }
    return item;
  }
  function frame(kind: 'beam'|'column', factor: number) {
    const measured = items.filter(el=>el.kind===kind).reduce((sum,el)=>sum+(el.volumeM3??0),0);
    return line(kind,kind === 'beam' ? 'RCC beams' : 'RCC columns','m³',
      measured || scaled(floorArea,factor), measured ? 'Volume of modeled '+kind+' solids.' : factor+' m³ per m² of gross floor area for the assumed RCC frame.');
  }
  function openings(kind: 'door'|'window', areaPerUnit: number) {
    const count = items.filter(el=>el.kind===kind).length;
    const allowance = floorArea === null ? null : Math.ceil(floorArea/areaPerUnit);
    return line(kind,kind==='door'?'Door sets':'Window sets','each',count || allowance,
      count ? 'Count of modeled '+kind+' components.' : 'One '+kind+' set per '+areaPerUnit+' m² of gross floor area, rounded up.');
  }
  const doors = openings('door',20), windows = openings('window',16);
  const walls = items.filter(el=>el.kind==='wall');
  const wallVolume = walls.reduce((sum,el)=>sum+(el.volumeM3??0),0);
  // When wall contours exist, use their geometry as drawn. Applying another blanket
  // opening deduction would undercount drawings whose wall contours already have gaps.
  const openingArea = (doors.quantity??0)*0.9*2.1 + (windows.quantity??0)*1.2*1.2;
  const estimatedFace = floorArea === null ? null : Math.max(0,floorArea*0.45*geo.storeyHeight-openingArea);
  const wallFace = geo.wallFaceArea || estimatedFace;
  const masonry = line('masonry','Blockwork with mortar','m³',wallVolume || scaled(wallFace,geo.wallThickness),
    wallVolume ? 'Volume of modeled walls, with openings and junctions as drawn.'
      : 'Assumed 0.45 m of wall per m² of floor × storey height, less 0.9 × 2.1 m doors and 1.2 × 1.2 m windows, × '+geo.wallThickness.toFixed(3)+' m wall thickness.');
  const usableArea = scaled(floorArea,0.85);
  const finishArea = wallFace === null || usableArea === null ? null : wallFace*2+usableArea;
  const floorSlab = slab(false), roofSlab = slab(true);
  const membrane = line('membrane','Terrace waterproofing membrane','m²',roofCoverage,
    valid(inputs.quantities?.roofSlab)
      ? 'Entered roof concrete volume divided by the average roof slab thickness.'
      : 'Modeled roof slab plan coverage, with any uncovered ground footprint allowed as a flat terrace.');
  const categories = [
    category('Civil & RCC Structure',
      line('foundation','Foundations, earthwork & plinth','m² footprint',footprint,
        'Installed substructure allowance per m² of ground footprint. Assumes a conventional shallow foundation.'),
      floorSlab, roofSlab, frame('beam',0.045), frame('column',0.035)),
    category('Masonry & Blockwork',masonry),
    category('Flooring & Tiling',line('tiling','Floor tile supply & laying','m²',usableArea,'85% of gross floor area allowed for usable tiled floors.')),
    category('Doors & Windows',doors,windows),
    category('MEP (Plumbing & Elec)',
      line('plumbing','Internal plumbing & sanitary fittings','m² served',floorArea,'Internal water, drainage and fittings allowance per m² of serviced floor area.'),
      line('electrical','Internal electrical installation','m² served',floorArea,'Wiring, points and distribution allowance per m² of serviced floor area.')),
    category('Paint & Plaster Finish',line('finish','Wall & ceiling plaster and paint','m²',finishArea,
      (geo.wallFaceArea ? 'Both faces of modeled walls' : 'Both faces of estimated net walls')+' plus ceiling finish over 85% of gross floor area.'),membrane),
  ];
  const materials = priceMaterialBoq(categories,inputs,budgetRates);
  for (const group of categories) group.amount = sumKnown(group.items.map(item => item.amount));
  const subtotal = sumKnown(categories.map(group=>group.amount));
  const contingency = subtotal === null ? null : Math.round(subtotal * 0.05);
  categories.push({label:'Contingencies (5%)',items:[],amount:contingency});
  return {categories, materials, floorArea, areaBasis, subtotal, contingency,
    total:subtotal === null || contingency === null ? null : subtotal+contingency};
}
