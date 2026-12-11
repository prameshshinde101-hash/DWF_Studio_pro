import type { BudgetCategory, BudgetInputs, BudgetItem, BudgetKey } from './constructionBudget.ts';

const rccPackages = ['floorSlab', 'roofSlab', 'beam', 'column'] as const;
const componentPackages = {
  concrete: rccPackages, steel: rccPackages, formwork: rccPackages,
  plaster: ['finish'], paint: ['finish'],
} as const;
export type ComponentKey = keyof typeof componentPackages;
type DirectKey = Exclude<BudgetKey, typeof rccPackages[number] | 'finish'>;
export type MaterialKey = DirectKey | ComponentKey;
export type ComponentRates = Partial<Record<BudgetKey, Partial<Record<ComponentKey, number>>>>;
export interface MaterialRow {
  key: MaterialKey;
  label: string;
  category: string;
  quantity: number | null;
  unit: string;
  rate: number;
  amount: number | null;
  basis: string;
}

const isComponent = (key: MaterialKey): key is ComponentKey => Object.prototype.hasOwnProperty.call(componentPackages, key);
const validRate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

// A newly quoted installed rate supersedes component edits for that package only.
// Other packages and their quotations retain their shares.
export function editPackageRate(inputs: BudgetInputs, key: BudgetKey, value: number | undefined): BudgetInputs {
  if (value !== undefined && !validRate(value)) return inputs;
  const rates = {...inputs.rates}, componentRates = {...inputs.componentRates};
  if (value === undefined) delete rates[key]; else rates[key] = value;
  delete componentRates[key];
  return {...inputs, rates, componentRates};
}

export function editMaterialRate(inputs: BudgetInputs, key: MaterialKey, value: number | undefined): BudgetInputs {
  if (!isComponent(key)) return editPackageRate(inputs, key, value);
  if (value !== undefined && !validRate(value)) return inputs;
  const componentRates = {...inputs.componentRates};
  for (const parent of componentPackages[key]) {
    const rates = {...componentRates[parent]};
    if (value === undefined) delete rates[key]; else rates[key] = value;
    if (Object.keys(rates).length) componentRates[parent] = rates; else delete componentRates[parent];
  }
  return {...inputs, componentRates};
}

export function hasMaterialRateOverride(inputs: BudgetInputs, key: MaterialKey) {
  return isComponent(key) ? componentPackages[key].some(parent => validRate(inputs.componentRates?.[parent]?.[key])) : validRate(inputs.rates?.[key]);
}

interface Component {
  key: ComponentKey;
  label: string;
  unit: string;
  factor: number;
  baseRate: number | ((packageRate: number) => number);
  basis: string;
}
const frame: Component[] = [
  {key:'concrete', label:'Ready-Mix Concrete M25', unit:'m³', factor:1, baseRate:6500,
    basis:'Assumed M25 concrete for floor slabs, roof slab, beams and columns. The foundation package is priced separately.'},
  {key:'steel', label:'Fe500 TMT Reinforcement', unit:'kg', factor:85, baseRate:68,
    basis:'85 kg of Fe500 steel per m³ of frame concrete is a planning allowance. Confirm reinforcement using the bar bending schedule.'},
  {key:'formwork', label:'RCC Formwork & Placement Allowance', unit:'m³', factor:1,
    baseRate:rate => rate - 6500 - 85 * 68,
    basis:'Installed formwork and placing allowance per m³ of frame concrete. The default rate is weighted across slab, beam and column work.'},
];
const finishes: Component[] = [
  {key:'plaster', label:'Wall & Ceiling Plaster', unit:'m²', factor:1, baseRate:310,
    basis:'Plaster over both wall faces and the ceiling finish area.'},
  {key:'paint', label:'Wall & Ceiling Paint', unit:'L', factor:0.25, baseRate:320,
    basis:'Allow 0.25 L of paint per m² of plastered wall and ceiling surface.'},
];
const directLabels: Record<DirectKey, string> = {
  foundation:'Foundations, Earthwork & Plinth Allowance', masonry:'Installed Masonry with Mortar',
  tiling:'Floor Tiles with Laying', door:'Door Sets with Frames', window:'Window Sets with Glazing',
  plumbing:'Plumbing & Drainage Allowance', electrical:'Electrical Conduit & Wiring Allowance',
  membrane:'Terrace Waterproofing Membrane',
};

// Each material is invoiced once in whole INR. Allocate that amount to its contributing
// packages by largest fractional remainder so both views agree down to the last rupee.
function allocateAmount(raw: number[], amount: number) {
  const amounts = raw.map(Math.floor);
  const remaining = amount - amounts.reduce((a,b) => a+b, 0);
  const byRemainder = raw.map((n,i) => ({i, fraction:n-amounts[i]})).sort((a,b) => b.fraction-a.fraction);
  for (const {i} of byRemainder.slice(0,remaining)) amounts[i]++;
  return amounts;
}

export function priceMaterialBoq(categories: BudgetCategory[], inputs: BudgetInputs, defaults: Record<BudgetKey, number>): MaterialRow[] {
  const lines = new Map(categories.flatMap(group => group.items.map(item => [item.key, item] as const)));
  const item = (key: BudgetKey) => lines.get(key)!;
  const direct = (key: DirectKey, category: string): MaterialRow => {
    const row = item(key);
    return {key, label:directLabels[key], category, quantity:row.quantity, unit:row.unit,
      rate:row.rate, amount:row.amount, basis:row.basis};
  };

  function components(parents: BudgetItem[], definitions: Component[], category: string): MaterialRow[] {
    const complete = parents.every(p => p.quantity !== null);
    const knownVolume = parents.reduce((sum,p) => sum+(p.quantity ?? 0), 0);
    const installedRates = parents.map(p => p.rate);
    const rates = parents.map(() => 0), amounts = parents.map(() => 0);
    const sources = parents.map(p => p.label + ' — ' + p.basis).join(' ');
    const result = definitions.map(material => {
      const quotes = parents.map((p,i) => {
        const quoted = inputs.componentRates?.[p.key]?.[material.key];
        if (validRate(quoted)) return quoted;
        const reference = defaults[p.key];
        const base = typeof material.baseRate === 'number' ? material.baseRate : material.baseRate(reference);
        // Preserve the split of an existing installed quotation when pricing its materials.
        return base * (installedRates[i] / reference);
      });
      const componentQuantity = knownVolume * material.factor;
      const rawAmounts = parents.map((p,i) => (p.quantity ?? 0) * material.factor * quotes[i]);
      const weighted = componentQuantity > 0 && !quotes.every(rate => rate === quotes[0]);
      const rate = weighted ? rawAmounts.reduce((a,b) => a+b,0) / componentQuantity : quotes[0];
      const amount = Math.round(componentQuantity * rate);
      const allocated = allocateAmount(rawAmounts, amount);
      parents.forEach((_,i) => {
        rates[i] += material.factor * quotes[i];
        amounts[i] += allocated[i];
      });
      return {key:material.key, label:material.label, category, quantity:complete ? componentQuantity : null,
        unit:material.unit, rate, amount:complete ? amount : null, basis:material.basis + ' ' + sources};
    });
    parents.forEach((p,i) => {
      p.rate = rates[i];
      p.amount = p.quantity === null ? null : amounts[i];
    });
    return result;
  }

  return [
    ...components(rccPackages.map(item), frame, 'Structure'), direct('foundation','Structure'),
    direct('masonry','Masonry'), direct('tiling','Flooring'), direct('door','Joinery'), direct('window','Joinery'),
    direct('plumbing','MEP'), direct('electrical','MEP'), ...components([item('finish')], finishes,'Finishes'),
    direct('membrane','Finishes'),
  ];
}
