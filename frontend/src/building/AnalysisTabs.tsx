import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { CadModel } from '../modeler/model';
import type { BuildingElement, BuildingResult } from './reconstruct';
import { exportCsv, kinds, money, num, qtyText, takeoff, workItems } from './takeoff';
import type { Overrides, TakeoffRow } from './takeoff';
import { budgetRates, constructionBudget } from './constructionBudget';
import type { BudgetInputs, ConstructionBudget, MaterialKey } from './constructionBudget';
import { constructionSchedule, SCHEDULE_MODE_LABELS, type ConstructionSchedule, type PhaseProductivity, type ScheduleMode } from './constructionSchedule';
import { buildEngineeringAudit, type EngineeringAudit } from './engineeringAudit';
import { ProjectAuditPanel } from './ProjectAuditPanel';
import { VentilationCheck, useAuditVentilation } from './VentilationCheck';
import { ProjectTimelinePanel } from './ProjectTimelinePanel';
import { ProjectBoqPanel } from './ProjectBoqPanel';
import { ConstructionCostPanel } from './ConstructionCostPanel';
import { downloadProjectReport, previewProjectDossier } from './projectReport';
import './analysisTabs.css';

export type AnalysisTab = 'overview'|'elements'|'audit'|'cost'|'timeline'|'boq'|'copilot'|'report';
interface Props {
  tab: AnalysisTab;
  projectId?: string;
  name: string;
  source: CadModel;
  reconstruction: BuildingResult;
  onNavigate: (tab: AnalysisTab | 'model') => void;
  onLocateElement?: (element: BuildingElement) => void;
}

function Section({title, description, action, children}: {title: string; description?: string; action?: ReactNode; children: ReactNode}) {
  return <section className="ba-panel"><div className="ba-heading"><div><h2 className="section-title">{title}</h2>{description && <p>{description}</p>}</div>{action}</div>{children}</section>;
}

function Metric({label, value, detail, accent, onClick}: {label: string; value: string; detail: string; accent: string; onClick?: () => void}) {
  const Card = onClick ? 'button' : 'div';
  return <Card onClick={onClick} className={'stat-card accent-' + accent}><div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div><div className="stat-sub">{detail}</div></Card>;
}

function elementName(element: BuildingElement) {
  const match = /^([a-z]+)-(\d+)$/.exec(element.id);
  if (!match) return element.id;
  const role = element.isRoof ? 'Roof slab' : match[1][0].toUpperCase() + match[1].slice(1);
  return role + ' ' + match[2];
}

function elementDimensions(element: BuildingElement) {
  const {lengthM, widthM, heightM, areaM2} = element;
  if (lengthM != null && widthM != null) {
    const values = heightM == null ? [lengthM, widthM] : [lengthM, widthM, heightM];
    return values.map(value => num(value, 3)).join(' × ') + ' m';
  }
  const measures: string[] = [];
  if (areaM2 != null) measures.push(num(areaM2, 3) + (element.kind === 'surface' ? ' m² surface' : ' m² footprint'));
  if (heightM != null && heightM > 0) measures.push(num(heightM, 3) + ' m high');
  return measures.join(' · ') || 'Dimensions unavailable';
}

function Register({elements, name, notices, onLocateElement}: {
  elements: BuildingElement[];
  name: string;
  notices: string[];
  onLocateElement?: Props['onLocateElement'];
}) {
  const [term, setTerm] = useState('');
  const [kind, setKind] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const query = term.trim().toLowerCase();
  const matches = elements.filter(element => (!kind || element.kind === kind) && (!query ||
    [element.layer, element.id, elementName(element), element.kind].join(' ').toLowerCase().includes(query)));
  const flagged = matches.filter(element => element.flags?.length);
  const filtered = flaggedOnly ? flagged : matches;
  const total = Math.max(1, Math.ceil(filtered.length / 40));
  const active = Math.min(page, total - 1);
  const csv = () => exportCsv(name + '-elements',
    ['Element','Role','Source layer','Length (m)','Width (m)','Height (m)','Footprint or surface (m2)','Volume (m3)','Geometry basis','Flag count','Drawing flags'],
    filtered.map(e => [e.id,e.kind,e.layer,e.lengthM,e.widthM,e.heightM,e.areaM2,e.volumeM3,e.basis,e.flags?.length ?? 0,
      (e.flags ?? []).map(flag => flag.title + ' — ' + flag.detail).join(' | ')]));
  return <Section title={'Extracted Structural Elements (' + num(elements.length, 0) + ')'}
    description="Expand a card to inspect its geometry and drawing flags."
    action={<button type="button" onClick={csv} disabled={!filtered.length}>Export register CSV</button>}>
    <div className="ba-filters">
      <label>Find an element<input type="search" value={term} placeholder="Element ID or layer name"
        onChange={event => {setTerm(event.target.value); setPage(0);}}/></label>
      <label>Role<select value={kind} onChange={event => {setKind(event.target.value); setPage(0);}}>
        <option value="">All roles</option>
        {kinds.filter(k => elements.some(e => e.kind === k)).map(k => <option key={k} value={k}>{workItems[k].label}</option>)}
      </select></label>
      <label className="element-flag-filter">
        <input type="checkbox" checked={flaggedOnly} aria-label="Flagged only"
          onChange={event => {setFlaggedOnly(event.target.checked); setPage(0);}}/>
        <span>Flagged only ({num(flagged.length, 0)})</span>
      </label>
    </div>
    {notices.length > 0 && <details className="element-import-notes"><summary>Drawing and import notes ({notices.length})</summary>
      <ul>{notices.map(note => <li key={note}>{note}</li>)}</ul>
    </details>}
    <div className="elements-grid">
      {filtered.slice(active * 40, (active + 1) * 40).map(element => {
        const flags = element.flags ?? [];
        return <details className="element-card" key={element.id} data-element-id={element.id} data-flagged={flags.length > 0}>
          <summary>
            <span className={'elem-type type-' + (element.kind === 'slab' ? 'floor' : element.kind)}>{element.kind}</span>
            <strong className="elem-name">{elementName(element)}
              {flags.length > 0 && <span className="element-flag" role="img"
                aria-label={flags.length + (flags.length === 1 ? ' drawing flag' : ' drawing flags')}
                title={flags.map(flag => flag.title).join(' · ')}>
                <AlertTriangle size={15} aria-hidden="true"/>
              </span>}
            </strong>
            <span className="elem-dims">{elementDimensions(element)}</span>
            <span className="element-layer">Layer · {element.layer}</span>
          </summary>
          <div className="element-details">
            {flags.length > 0 && <>
              <ul className="element-flag-list">{flags.map(flag => <li key={flag.code}>
                <strong>{flag.title}</strong><p>{flag.detail}</p>
              </li>)}</ul>
              {onLocateElement && element.planBounds &&
                <button type="button" onClick={() => onLocateElement(element)}>Locate in drawing</button>}
            </>}
            <p>Element ID · {element.id}</p>
            {element.areaM2 != null && <p>Area · {num(element.areaM2, 3)} m²</p>}
            {element.volumeM3 != null && <p>Volume · {num(element.volumeM3, 3)} m³</p>}
            <p>{element.basis}</p>
          </div>
        </details>;
      })}
    </div>
    {!filtered.length && <p role="status">{!elements.length ? 'No elements were reconstructed in the selected region.' :
      flaggedOnly && matches.length ? 'No elements in this selection have drawing flags.' : 'No elements match these filters.'}</p>}
    {filtered.length > 0 && <div className="ba-pager">
      <span aria-live="polite">{num(filtered.length,0)} matching elements · page {active + 1} of {total}</span>
      <button type="button" disabled={!active} onClick={() => setPage(active - 1)}>Previous</button>
      <button type="button" disabled={active + 1 >= total} onClick={() => setPage(active + 1)}>Next</button>
    </div>}
  </Section>;
}

interface ScheduleSettings {
  mode: ScheduleMode;
  crews: number;
  outputs: PhaseProductivity;
}

function readScheduleSettings(key: string | null): ScheduleSettings {
  const defaults: ScheduleSettings = {mode:'standard', crews:1, outputs:{}};
  try {
    const stored = key && JSON.parse(localStorage.getItem(key) || 'null');
    if (!stored || typeof stored !== 'object') return defaults;
    if (stored.mode === 'fast' || stored.mode === 'monsoon') defaults.mode = stored.mode;
    if (Number.isInteger(stored.crews) && stored.crews >= 1 && stored.crews <= 100) defaults.crews = stored.crews;
    for (const [id, value] of Object.entries(stored.outputs || {})) {
      if (/^[1-9]$/.test(id) && typeof value === 'number' && value >= 25 && value <= 400) defaults.outputs[Number(id)] = value;
    }
  } catch { /* Use the default schedule if this browser cannot read project preferences. */ }
  return defaults;
}

const materialTerms: Partial<Record<MaterialKey, RegExp>> = {
  concrete: /concrete|ready.mix|m25/, steel: /steel|reinforcement|rebar|fe500/, formwork: /formwork|shuttering/,
  foundation: /foundation|plinth/, masonry: /masonry|blockwork|brick/, tiling: /tiling|tiles?\b/,
  door: /doors?\b/, window: /windows?\b|glazing/, plumbing: /plumbing|drainage/, electrical: /wiring|electrical/,
  plaster: /plaster/, paint: /paint/, membrane: /waterproof|membrane/,
};

const auditTopics: [RegExp, string[]][] = [
  [/ventilat|openable|airflow|daylight/, ['room-ventilation', 'envelope']],
  [/vastu|true north|orientation/, ['orientation']],
  [/energy|glazing|solar|envelope/, ['envelope']],
  [/drainage|waterproof|roof falls/, ['roof-drainage']],
  [/egress|escape|fire safety|occupancy/, ['egress']],
  [/accessib|clearance/, ['access']],
  [/ground condition|bearing capacity|footing|foundation/, ['foundations']],
  [/structural|load path|load capacity|reinforcement|span/, ['frame']],
  [/scale|calibrat/, ['scale']],
  [/services|mep|service coordination|plumbing|electrical/, ['services']],
];

function answer(question: string, props: Props, rows: TakeoffRow[], budget: ConstructionBudget, schedule: ConstructionSchedule, audit: EngineeringAudit): string {
  const q = question.trim().toLowerCase(), building = props.reconstruction;
  const layers = props.source.layers.map(l => l.name);
  const requested = kinds.filter(kind => new RegExp('\\b' + kind + '(?:s|es)?\\b').test(q) || q.includes(workItems[kind].label.toLowerCase()));
  const matched = rows.filter(row => requested.includes(row.kind));
  const materialMatches = budget.materials.filter(item => materialTerms[item.key]?.test(q));
  if (/\bboq\b|bill of quantities|material quantities/.test(q) ||
      (materialMatches.length && /how much|quantity|quantities|unit rate|litres|liters|kilograms/.test(q))) {
    const items = materialMatches.length ? materialMatches : budget.materials;
    return props.name + ' · Material BOQ. ' + items.map(item => item.label + ' — ' +
      (item.quantity === null ? 'quantity needed' : num(item.quantity) + ' ' + item.unit) +
      ' at ₹' + num(item.rate, 2) + ' per ' + item.unit +
      (item.amount === null ? '' : ' (' + money(item.amount) + ')')).join('. ') + '.';
  }
  if (/rate|cost|price|budget|expens|contingen|allowance/.test(q)) {
    const patterns = [/civil|rcc|concrete|column|beam|slab|foundation/, /masonry|wall|block/, /til(e|ing)|flooring/,
      /door|window/, /mep|plumb|elec/, /paint|plaster|finish/, /contingen/];
    const selected = budget.categories.filter((category,index) => patterns[index].test(q) || q.includes(category.label.toLowerCase()));
    const totals = budget.total === null ? 'The budget needs additional quantities.' : 'The total for '+props.name+' is '+money(budget.total)+', including 5% contingency.';
    const details = (selected.length ? selected : [...budget.categories].sort((a,b)=>(b.amount??0)-(a.amount??0))).map(category=>
      category.label+' · '+(category.amount===null?'needs quantity':money(category.amount))+
      (selected.length && /rate|quantity|how|basis/.test(q) ? ' ('+category.items.map(item=>item.label+' '+(item.quantity===null?'unknown':num(item.quantity))+' '+item.unit+' × '+money(item.rate)).join(', ')+')':''));
    return totals+' '+details.join('. ')+'.';
  }
  const auditIntent = /audit|check|missing|risk|safe|complian|assum|uncertain|issue/.test(q);
  const topic = auditTopics.find(([pattern]) => pattern.test(q));
  const scheduleIntent = /timeline|\btime\b|schedul|\bdays?\b|durat|crew|how long|handover|critical path|phase|workforce/.test(q);
  if ((auditIntent || topic) && !scheduleIntent && (auditIntent || !/how many|quantity|quantities|volume/.test(q))) {
    const findings = topic ? topic[1].flatMap(id => audit.findings.filter(item => item.id === id))
      : audit.findings.filter(item => item.status !== 'available').slice(0, 3);
    return props.name + ' · ' + audit.region + ' · ' + audit.available + ' of ' + audit.total +
      ' audit inputs available. ' + findings.map(item => item.title + ' — ' + item.observation + ' ' + item.action).join(' ');
  }
  if (scheduleIntent) {
    if (schedule.totalDays === null) return schedule.reason || 'Enter the floor area in Cost Takeoff to estimate this project’s timeline.';
    const scenario = SCHEDULE_MODE_LABELS[schedule.mode];
    const phase = /phase\s*([1-9])\b/.exec(q);
    const relevant = phase ? schedule.phases.filter(p => p.id === Number(phase[1])) : schedule.phases;
    const details = relevant.map(p => p.title + ' (days ' + p.startDay + '–' + p.endDay + ')').join(', ');
    return props.name + ' has an estimated ' + scenario + ' schedule of ' + schedule.totalDays + ' calendar days, with a peak of ' + schedule.peakWorkers + ' workers. ' + (details || 'This phase has no scheduled work in this drawing.') + '.';
  }
  if (requested.length && !matched.length) {
    return 'This model contains zero assigned ' + requested.map(k => workItems[k].label.toLowerCase()).join(' or ') + '. Review the source layers and assignments in 3D Model.';
  }
  const namedLayer = [...layers].sort((a,b) => b.length-a.length).find(n => n.length > 2 && q.includes(n.toLowerCase()));
  if (namedLayer && (!matched.length || q.includes('layer'))) {
    const layer = props.source.layers.find(l => l.name === namedLayer)!;
    return namedLayer + ' contains ' + layer.profiles.length + ' closed profiles, ' + layer.lines.length + ' line strings and ' + layer.triangles.length + ' native triangles. ' + building.elements.filter(e => e.layer === namedLayer).length + ' modeled elements reference this layer.';
  }
  if (/layer|scale|unit/.test(q)) return 'The source has ' + layers.length + ' layers' + (layers.length ? ', including ' + layers.slice(0,8).join(', ') : '') + '. The model uses ' + (building.model.mmPerUnit ?? 1) + ' mm per drawing unit. Check this against a known plan dimension.';
  if (matched.length || /quantit|boq|how many|element|summar|overview|component|volume/.test(q)) {
    return props.name + ' contains ' + building.elements.length + ' modeled elements. ' + (matched.length ? matched : rows).map(r => r.label + ' — ' + r.count + ' elements, ' + qtyText(r)).join('. ') + (rows.length ? '.' : 'Assign source layer roles in 3D Model to calculate quantities.');
  }
  return 'I can look up element counts, quantities, costs, schedule assumptions and source layers for ' + props.name + '. Ask about a layer by name, or ask “Which work items cost the most?”';
}

export function AnalysisTabs(props: Props) {
  const {tab,name,source,reconstruction: building,onNavigate} = props;
  const storageKey = props.projectId ? 'dwf-studio:construction-budget:1:' + props.projectId : null;
  const [budgetInputs,setBudgetInputs] = useState<BudgetInputs>(() => {
    try {
      const stored = storageKey && JSON.parse(localStorage.getItem(storageKey) || 'null');
      return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
    } catch { return {}; }
  });
  const changeBudget = (next: BudgetInputs) => {
    setBudgetInputs(next);
    try { if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Edits still apply for this session. */ }
  };
  const budget = useMemo(()=>constructionBudget(building,budgetInputs),[building,budgetInputs]);
  const rates = useMemo<Overrides>(() => {
    const r = {...budgetRates};
    for (const category of budget.categories) for (const item of category.items) r[item.key] = item.rate;
    let slabValue=0, slabVolume=0;
    for (const el of building.elements) if (el.kind==='slab' && el.volumeM3) {
      slabValue += el.volumeM3*(el.isRoof ? r.roofSlab : r.floorSlab);
      slabVolume += el.volumeM3;
    }
    return {slab:slabVolume ? slabValue/slabVolume : r.floorSlab, column:r.column, beam:r.beam, wall:r.masonry, door:r.door, window:r.window};
  }, [building.elements,budget]);
  const scheduleKey = props.projectId ? 'dwf-studio:construction-schedule:1:' + props.projectId : null;
  const [settings,setSettings] = useState(() => readScheduleSettings(scheduleKey));
  useEffect(() => {
    try { if (scheduleKey) localStorage.setItem(scheduleKey, JSON.stringify(settings)); } catch { /* Settings still apply in this session. */ }
  }, [scheduleKey, settings]);
  const storeys = building.budgetGeometry.occupiedStoreys || 1;
  const schedules = useMemo(() => ({
    standard: constructionSchedule(budget,storeys,'standard',settings.crews,settings.outputs),
    fast: constructionSchedule(budget,storeys,'fast',settings.crews,settings.outputs),
    monsoon: constructionSchedule(budget,storeys,'monsoon',settings.crews,settings.outputs),
  }),[budget,storeys,settings.crews,settings.outputs]);
  const schedule = schedules[settings.mode];
  const changeOutput = (id: number, value: number | undefined) => setSettings(current => {
    const outputs = {...current.outputs};
    if (value === undefined) delete outputs[id]; else outputs[id] = value;
    return {...current, outputs};
  });
  const [questions,setQuestions] = useState<string[]>([]);
  const [input,setInput] = useState('');
  const [reportMessage,setReportMessage] = useState('');
  const rows = useMemo(() => takeoff(building.elements, rates, {}, 1),[building.elements,rates]);
  const {measurement, update: updateVentilation} = useAuditVentilation(props.projectId, building.activeRegion);
  const audit = useMemo(() => buildEngineeringAudit(source, building, budget, measurement),
    [source, building, budget, measurement]);
  const totalCost = budget.total === null ? 'Needs quantities' : money(budget.total);
  const days = schedule.totalDays === null ? 'Insufficient quantities' : schedule.totalDays + ' calendar days';
  const assigned = new Set(building.elements.map(el => el.layer));
  const region = building.regions.find(r => r.id === building.activeRegion)?.label || 'Full drawing';
  const ask = (question:string) => {if (question.trim()) {setQuestions(old => [...old,question.trim()]);setInput('');}};
  const submit = (event: FormEvent) => {event.preventDefault();ask(input);};
  const report = () => {
    try {
      previewProjectDossier(name,source,building,rows,schedule,budget,audit);
      setReportMessage('');
    } catch {
      setReportMessage('The dossier could not be opened. Download the PDF directly.');
    }
  };
  const empty = !building.elements.length && <div className="ba-note"><strong>No building elements assigned.</strong> Open 3D Model to assign wall, column or slab layers and check the plan region. The flat source drawing remains available.</div>;
  let content: ReactNode;
  switch(tab) {
    case 'overview': {
      content = <>
        <div className="dashboard-grid">
          <Metric accent="cyan" label="📐 Gross floor area" value={budget.floorArea === null ? '—' : num(budget.floorArea) + ' m²'} detail={budget.areaBasis}/>
          <Metric accent="purple" label="🧱 Structural Elements" value={num(building.elements.length,0)} detail={assigned.size + (assigned.size === 1 ? ' contributing layer' : ' contributing layers')}/>
          <Metric onClick={() => onNavigate('audit')} accent="green" label="📐 Engineering Audit" value={audit.score + '%'} detail={audit.available + ' of ' + audit.total + ' review inputs available'}/>
          <Metric onClick={() => onNavigate('cost')} accent="orange" label="💰 Est. Total Cost" value={totalCost} detail="Six work categories + 5% contingency"/>
          <Metric onClick={() => onNavigate('timeline')} accent="teal" label="⏱️ Est. Timeline" value={schedule.totalDays === null ? '—' : schedule.totalDays + ' Days'} detail={SCHEDULE_MODE_LABELS[settings.mode] + ' · calendar days to handover'}/>
        </div>
        <div className="ba-overview-pair">
          <section><h2 className="section-title">Project Information</h2><dl className="stat-card ba-info">
          {[['Project Name',name],['Drawing Type',name.split('.').pop()?.toUpperCase()],['Plan Region',region],['Source Layers',source.layers.length],['Model Scale',num(building.model.mmPerUnit ?? 1,5)+' mm / unit'],['Est. Duration',days],['Est. Cost (INR)',totalCost]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl></section>
          <section><h2 className="section-title">Quick Recommendations</h2><div className="stat-card ba-recommendations">
            {audit.findings.filter(item => item.status !== 'available').slice(0,3).map(item =>
              <div key={item.id} className="rec-item"><span className={'sev-badge sev-'+item.priority}>{item.priority.toUpperCase()}</span>
                <div className="rec-content"><strong>{item.title}</strong><p>{item.observation}</p></div></div>)}
            </div><button className="btn-secondary" onClick={() => onNavigate('audit')}>Open Engineering Audit</button>
            <button className="btn-secondary" onClick={() => onNavigate('model')}>Open 3D Model</button>
          </section>
        </div>{empty}</>;
      break;
    }
    case 'elements': content = <Register name={name} elements={building.elements} notices={audit.notices} onLocateElement={props.onLocateElement}/>; break;
    case 'audit': content = <ProjectAuditPanel name={name} audit={audit} onNavigate={onNavigate}
      ventilationEditor={<VentilationCheck key={building.activeRegion} measurement={measurement} onChange={updateVentilation}
        observation={audit.findings.find(item => item.id === 'room-ventilation')!.observation}/>}/>; break;
    case 'cost': content=<ConstructionCostPanel name={name} budget={budget} inputs={budgetInputs} onChange={changeBudget}/>; break;
    case 'timeline': content=<ProjectTimelinePanel name={name} budget={budget} schedules={schedules} mode={settings.mode}
      onModeChange={mode=>setSettings(current=>({...current, mode}))} crews={settings.crews}
      onCrewsChange={crews=>setSettings(current=>({...current, crews}))}
      outputs={settings.outputs} onOutputChange={changeOutput} onEditQuantities={()=>onNavigate('cost')}/>; break;
    case 'boq': content=<ProjectBoqPanel name={name} budget={budget} rows={rows} inputs={budgetInputs}
      onChange={changeBudget} onEditQuantities={()=>onNavigate('cost')}/>; break;
    case 'copilot': content=<><h2 className="section-title">BIM &amp; Structural Engineering Copilot</h2>
      <div className="chat-layout"><div className="chat-messages" role="log" aria-label="Drawing questions">
        <div className="msg ai"><span className="msg-avatar">AI</span><div className="msg-bubble">I can answer questions about <strong>{name}</strong> using its {source.layers.length} source layers and {num(building.elements.length,0)} modeled elements. Ask about quantities, cost allowances, schedules or drawing assumptions.</div></div>
        {questions.map((q,i)=><div className="ba-exchange" key={i}><div className="msg user"><span className="msg-avatar">You</span><div className="msg-bubble">{q}</div></div><div className="msg ai"><span className="msg-avatar">AI</span><div className="msg-bubble">{answer(q,props,rows,budget,schedule,audit)}</div></div></div>)}
      </div><form className="chat-input-row" onSubmit={submit}><input className="chat-input" aria-label="Question about this drawing" value={input} maxLength={600} placeholder="Ask anything about this drawing…" onChange={e=>setInput(e.target.value)}/><button className="chat-send-btn" type="submit">Send ↗</button></form></div>
      <div className="ba-suggestions">{['Summarize the elements','Which work items cost the most?','How long will this project take?','Which audit findings need review?'].map(q=><button key={q} className="btn-secondary" onClick={()=>ask(q)}>{q}</button>)}</div></>; break;
    case 'report': content=<div className="ba-dossier"><h2 className="section-title">Generate Executive Engineering Dossier</h2>
      <div className="report-card"><div className="report-icon">📑</div><h3>Comprehensive Structural &amp; BOQ Dossier</h3><p>{name} — Technical Audit &amp; Takeoff</p>
        <div className="ba-included">{['Project Overview & Dimensions','Element Schedule ('+num(building.elements.length,0)+' Classified Items)','Engineering Audit Findings','Material BOQ with quantities, rates and amounts','Itemized Cost Estimate (INR ₹)','Construction Schedule ('+SCHEDULE_MODE_LABELS[settings.mode]+')'].map(item=><div key={item}>{item}<span>✓ Included</span></div>)}</div>
        <div className="disclaimer-box">⚠️ Automated observations and cost projections are for preliminary design review and must be verified by a licensed structural engineer and quantity surveyor before construction.</div>
        <button className="btn-primary" onClick={report}>⇩ Download Engineering Dossier (PDF)</button>
        {reportMessage && <p role="alert">{reportMessage} <button onClick={() => downloadProjectReport(name,source,building,rows,schedule,budget,audit)}>Download PDF</button></p>}
      </div></div>; break;
  }
  return <div className="building-analysis">{content}</div>;
}
