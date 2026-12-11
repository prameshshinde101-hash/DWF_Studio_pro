import type { BuildingElement } from './reconstruct';

export type Kind = BuildingElement['kind'];
type Unit = 'm³' | 'm²' | 'each';

interface WorkItem {
  label: string;
  unit: Unit;
  rate: number;
  dailyOutput: number;
}

// Starting allowances for a single crew. Material specifications and supplier
// prices are unknown until the user confirms them.
export const workItems: Record<Kind, WorkItem> = {
  column: {label: 'Columns', unit: 'm³', rate: 9500, dailyOutput: 4},
  wall: {label: 'Walls', unit: 'm³', rate: 6800, dailyOutput: 5},
  beam: {label: 'Beams', unit: 'm³', rate: 9500, dailyOutput: 4},
  slab: {label: 'Slabs', unit: 'm³', rate: 8700, dailyOutput: 12},
  door: {label: 'Doors', unit: 'each', rate: 9500, dailyOutput: 4},
  window: {label: 'Windows', unit: 'each', rate: 6500, dailyOutput: 6},
  surface: {label: 'Native surfaces', unit: 'm²', rate: 0, dailyOutput: 0},
};
export const kinds = Object.keys(workItems) as Kind[];
export type Overrides = Partial<Record<Kind, number>>;

export interface TakeoffRow {
  kind: Kind;
  label: string;
  count: number;
  measured: number;
  quantity: number;
  unit: Unit;
  rate: number;
  output: number;
  cost: number | null;
  days: number | null;
  layers: string[];
}

export function takeoff(elements: BuildingElement[], rates: Overrides, outputs: Overrides, crews: number): TakeoffRow[] {
  const groups = new Map<Kind, {count: number; measured: number; quantity: number; layers: Set<string>}>();
  for (const el of elements) {
    const unit = workItems[el.kind].unit;
    const quantity = unit === 'each' ? 1 : unit === 'm²' ? el.areaM2 : el.volumeM3;
    let group = groups.get(el.kind);
    if (!group) {
      group = {count: 0, measured: 0, quantity: 0, layers: new Set()};
      groups.set(el.kind, group);
    }
    group.count++;
    group.layers.add(el.layer);
    if (quantity !== null && Number.isFinite(quantity) && quantity > 0) {
      group.measured++;
      group.quantity += quantity;
    }
  }
  return kinds.filter(kind => groups.has(kind)).map(kind => {
    const group = groups.get(kind)!;
    const item = workItems[kind];
    const rate = rates[kind] ?? item.rate;
    const output = outputs[kind] ?? item.dailyOutput;
    return {
      kind, label: item.label, unit: item.unit, rate, output, count: group.count,
      quantity: group.quantity, measured: group.measured, layers: [...group.layers],
      cost: group.measured && rate > 0 ? group.quantity * rate : null,
      days: group.measured && output > 0 ? Math.ceil(group.quantity / (output * crews)) : null,
    };
  });
}

export const num = (value: number, digits = 2) => value.toLocaleString('en-IN', {maximumFractionDigits: digits});
export const money = (value: number) => '₹' + num(value, 0);
export const qtyText = (row: TakeoffRow) => row.measured ? num(row.quantity) + ' ' + row.unit : 'Unmeasured';

export function exportCsv(name: string, headers: string[], rows: (string | number | null)[][]) {
  const quote = (value: string | number | null) => {
    let text = value == null ? '' : String(value);
    if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const text = [headers, ...rows].map(row => row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], {type: 'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(/[/\\:*?"<>|]/g, '_') + '.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
