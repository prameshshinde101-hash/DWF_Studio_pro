import { BudgetNumber } from './ConstructionCostPanel';
import { editMaterialRate, hasMaterialRateOverride, type BudgetInputs, type ConstructionBudget } from './constructionBudget';
import { exportCsv, money, num, qtyText, type TakeoffRow } from './takeoff';
import './projectBoq.css';

interface Props {
  name: string;
  budget: ConstructionBudget;
  rows: TakeoffRow[];
  inputs: BudgetInputs;
  onChange: (next: BudgetInputs) => void;
  onEditQuantities: () => void;
}

const exactQuantity = new Intl.NumberFormat('en-IN', {maximumSignificantDigits: 15});

function totalRows(budget: ConstructionBudget): [string, number | null][] {
  return [
    ['Direct works subtotal', budget.subtotal],
    ['Contingency (5%)', budget.contingency],
    ['Total before GST', budget.total],
  ];
}

function downloadMaterialBoq(name: string, budget: ConstructionBudget) {
  const headers = ['Material / Item', 'Category', 'Quantity', 'Unit', 'Unit rate (INR)', 'Amount (INR)', 'Quantity and rate basis'];
  const entries = budget.materials.map(item => [
    item.label, item.category, item.quantity, item.unit, item.rate, item.amount, item.basis,
  ]);
  for (const [label, value] of totalRows(budget)) entries.push([label, '', null, '', null, value, value === null ? 'Incomplete quantity coverage' : '']);
  exportCsv(name + '-material-boq', headers, entries);
}

function MeasuredElements({name, rows}: Pick<Props, 'name' | 'rows'>) {
  const download = () => exportCsv(name + '-quantities',
    ['Work item', 'Elements', 'Measured elements', 'Quantity', 'Unit', 'Rate (INR)', 'Subtotal (INR)', 'Source layers'],
    rows.map(row => [row.label, row.count, row.measured, row.measured ? row.quantity : null, row.unit, row.rate, row.cost, row.layers.join(', ')]));
  return <details className="boq-source">
    <summary>Measured drawing elements and source layers</summary>
    {rows.length > 0 ? <>
      <div className="ba-table-box"><table aria-label="Measured drawing elements">
        <thead><tr>{['Work item', 'Quantity', 'Elements measured', 'Source layers'].map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.kind}>
          <td>{row.label}</td><td>{qtyText(row)}</td><td>{row.measured} / {row.count}</td><td>{row.layers.join(', ')}</td>
        </tr>)}</tbody>
      </table></div>
      <button type="button" onClick={download}>Download measured quantities CSV</button>
    </> : <p>Assign architectural layers in 3D Model to see directly measured elements.</p>}
  </details>;
}

export function ProjectBoqPanel({name, budget, rows, inputs, onChange, onEditQuantities}: Props) {
  return <section className="ba-panel project-boq" aria-labelledby="project-boq-title">
    <div className="ba-heading">
      <div><h2 className="section-title" id="project-boq-title">Material Quantity Takeoff</h2>
        <p>{name}{budget.floorArea !== null && ' · ' + num(budget.floorArea) + ' m² gross floor area'}</p></div>
      <div className="boq-actions">
        <button type="button" onClick={onEditQuantities}>Edit quantities</button>
        <button type="button" onClick={() => downloadMaterialBoq(name, budget)}>Download BOQ CSV</button>
      </div>
    </div>
    <p className="boq-guidance">Select an item to see how its quantity was calculated. Edit a unit rate to update Cost Takeoff, or clear it to restore the calculated rate.</p>
    {budget.total === null && <p className="ba-note" role="status">The total needs more quantities. Check the floor area and missing items in Cost Takeoff.</p>}
    <div className="stat-card boq-materials" role="region" aria-label="Material quantities and rates" tabIndex={0}>
      <table className="quantity-table" aria-label="Material bill of quantities">
        <thead><tr>{['Material / Item', 'Category', 'Quantity', 'Unit', 'Unit rate (INR, editable)', 'Amount (INR)'].map(title =>
          <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>{budget.materials.map(item => <tr key={item.key} data-material={item.key}>
          <td className="boq-item"><details><summary>{item.label}</summary><p>{item.basis}</p>
            {item.quantity !== null && <p>{exactQuantity.format(item.quantity)} {item.unit} × ₹{exactQuantity.format(item.rate)} per {item.unit}</p>}
          </details></td>
          <td className="boq-category">{item.category}</td>
          <td className="boq-quantity">{item.quantity === null ? 'Needs quantity' : item.quantity > 0 && item.quantity < 0.01 ? '< 0.01' : num(item.quantity)}</td>
          <td className="boq-unit">{item.unit}</td>
          <td><span className="boq-unit-rate"><span aria-hidden="true">₹</span>
            <BudgetNumber label={item.label + ' unit rate'} value={item.rate} changed={hasMaterialRateOverride(inputs, item.key)}
              update={value => onChange(editMaterialRate(inputs, item.key, value))}/>
          </span></td>
          <td className="boq-amount">{item.amount === null ? '—' : money(item.amount)}</td>
        </tr>)}</tbody>
        <tfoot>{totalRows(budget).map(([label, value]) => <tr key={label}>
          <th colSpan={5} scope="row">{label}</th><td>{value === null ? 'Incomplete' : money(value)}</td>
        </tr>)}</tfoot>
      </table>
    </div>
    <MeasuredElements name={name} rows={rows}/>
  </section>;
}
