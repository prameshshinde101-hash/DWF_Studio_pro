import { useEffect, useRef, useState } from 'react';
import { money, num, exportCsv } from './takeoff';
import { editPackageRate } from './constructionBudget';
import type { BudgetInputs, BudgetKey, ConstructionBudget } from './constructionBudget';

const colors = ['#2563eb','#f59e0b','#10b981','#06b6d4','#f97316','#8b5cf6','#64748b'];
const amount = (value: number | null) => value === null ? 'Needs quantity' : money(value);

declare const Chart: new (canvas: HTMLCanvasElement, config: object) => {destroy(): void};
function CostChart({budget,type}: {budget: ConstructionBudget; type: 'bar'|'doughnut'}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current || typeof Chart === 'undefined') return;
    const chart = new Chart(canvas.current, {
      type, data: {labels:budget.categories.map(row=>row.label),
        datasets:[{data:budget.categories.map(row=>row.amount), backgroundColor:type === 'bar' ? '#2d87b1' : colors, borderWidth:0}]},
      options: {responsive:true,maintainAspectRatio:false,animation:false,
        plugins:{legend:{display:type==='doughnut',position:'right',labels:{color:'#94a3b8'}}},
        ...(type==='bar' ? {scales:{y:{beginAtZero:true,ticks:{color:'#94a3b8'}},x:{ticks:{color:'#94a3b8'}}}} : {cutout:'65%'})}
    });
    return () => chart.destroy();
  }, [budget,type]);
  return <div className="ba-chart"><canvas ref={canvas} role="img" aria-label="Construction budget by category in INR"/></div>;
}

export function BudgetNumber({label, value, changed, update, count=false, positive=false}: {
  label:string; value:number|null; changed:boolean; update:(value:number|undefined)=>void; count?:boolean; positive?:boolean
}) {
  const [draft,setDraft] = useState<string|null>(null);
  return <input className={'ba-number'+(changed?' budget-entered':'')} aria-label={label} type="number"
    min={positive?0.01:0} step={count?'1':'any'} placeholder="Enter value"
    value={draft ?? (value===null?'':String(Number(value.toFixed(4))))}
    onChange={event=>{
      const input=event.currentTarget;
      setDraft(input.value);
      if (input.validity.badInput) return;
      if (input.value==='') update(undefined);
      else if (input.validity.valid && Number.isFinite(input.valueAsNumber)) update(input.valueAsNumber);
    }} onBlur={()=>setDraft(null)} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}/>;
}

export function exportConstructionBudget(name: string, budget: ConstructionBudget) {
  const entries: (string|number|null)[][] = [];
  for (const category of budget.categories) {
    for (const item of category.items) {
      entries.push([category.label,item.label,item.quantity,item.unit,item.rate,item.amount,item.basis]);
    }
    entries.push([category.label,'Category total',null,'',null,category.amount,'']);
  }
  entries.push(['','Direct works subtotal',null,'',null,budget.subtotal,'Six construction categories'],
    ['','Total including contingency',null,'',null,budget.total,'5% of direct works, rounded to INR'],
    ['','Gross floor area',budget.floorArea,'m²',null,null,budget.areaBasis]);
  exportCsv(name+'-construction-budget',['Category','Item','Quantity','Unit','Installed rate (INR)','Amount (INR)','Quantity basis'],entries);
}

export function ConstructionCostPanel({name,budget,inputs,onChange}: {
  name:string;budget:ConstructionBudget;inputs:BudgetInputs;onChange:(inputs:BudgetInputs)=>void
}) {
  const anyEdits = inputs.floorArea!==undefined || Object.keys(inputs.rates??{}).length>0 || Object.keys(inputs.quantities??{}).length>0 || Object.keys(inputs.componentRates??{}).length>0;
  const edit = (field:'rates'|'quantities',key:BudgetKey,value:number|undefined) => {
    if (field === 'rates') {
      onChange(editPackageRate(inputs,key,value));
      return;
    }
    const next={...inputs[field]};
    if(value===undefined) delete next[key]; else next[key]=value;
    onChange({...inputs,[field]:next});
  };
  const shareTotal = budget.categories.reduce((sum,group)=>sum+(group.amount??0),0);
  return <div className="ba-panel ba-construction-cost"><h2 className="section-title">Construction Cost Estimation (INR)</h2>
    <div className="cost-layout"><div>
      <div className="cost-total-card"><div className="cost-total-label">Total Estimated Project Cost</div>
        <div className="cost-total-value" aria-live="polite">{budget.total === null ? 'Estimate incomplete' : money(budget.total)}</div>
        <div className="cost-total-sub">{name} · {budget.floorArea === null ? 'Enter the gross floor area or missing quantities below.' : num(budget.floorArea)+' m² gross floor area'}</div></div>
      <div className="cost-breakdown"><h3 className="section-title">Category Breakdown</h3>
        {budget.categories.map((group,i)=><div className="cost-row" key={group.label}><span className="cost-cat">{group.label}</span>
          <div className="cost-bar-track"><div className="cost-bar-fill" style={{width:(shareTotal?100*(group.amount??0)/shareTotal:0)+'%',background:colors[i]}}/></div>
          <span className="cost-val">{amount(group.amount)}</span></div>)}
        <div className="budget-subtotal">Direct works subtotal <strong>{amount(budget.subtotal)}</strong></div></div>
    </div><div>{(['doughnut','bar'] as const).map(type=><div className="chart-card" key={type}><h3 className="section-title">{type==='doughnut'?'Cost Distribution':'Work Package Cost Allocation (INR)'}</h3>
      {shareTotal>0 ? <CostChart type={type} budget={budget}/> : <p>Enter quantities to plot the budget.</p>}</div>)}</div></div>
    <div className="ba-heading budget-controls"><div><h2 className="section-title">Quantities &amp; Installed Rates</h2>
      <p>Residential RCC planning allowances include supply and installation. Replace them with local quotations. Rates exclude GST.</p></div>
      <button onClick={()=>exportConstructionBudget(name,budget)}>Download cost CSV</button></div>
    <div className="budget-area"><label>Gross floor area across storeys (m²)
      <BudgetNumber label="Gross floor area (m²)" value={budget.floorArea} changed={inputs.floorArea!==undefined} positive update={floorArea=>onChange({...inputs,floorArea})}/></label>
      <p>{budget.areaBasis}</p></div>
    <p className="ba-note">Quantities follow the current 3D model. Enter a quantity to fix it for this drawing, or clear the field to restore the calculated value. Contingency is 5% of the six direct works categories.</p>
    <div className="ba-table-box"><table><thead><tr>{['Work item','Quantity','Unit','Rate (₹/unit)','Amount (₹)','Quantity basis'].map(title=><th scope="col" key={title}>{title}</th>)}</tr></thead>
    {budget.categories.filter(group=>group.items.length>0).map(group=><tbody key={group.label}>
      <tr className="budget-group"><th colSpan={6} scope="rowgroup">{group.label}</th></tr>
      {group.items.map(item=><tr key={item.key}><td>{item.label}</td>
        <td><BudgetNumber label={item.label+' quantity'} value={item.quantity} changed={inputs.quantities?.[item.key]!==undefined} count={item.unit==='each'} update={v=>edit('quantities',item.key,v)}/></td>
        <td>{item.unit}</td><td><BudgetNumber label={item.label+' rate'} value={item.rate} changed={inputs.rates?.[item.key]!==undefined} update={v=>edit('rates',item.key,v)}/></td>
        <td>{amount(item.amount)}</td><td>{item.basis}</td></tr>)}</tbody>)}</table></div>
    {anyEdits && <button className="budget-reset" onClick={()=>onChange({})}>Restore model quantities and default rates</button>}
  </div>;
}
