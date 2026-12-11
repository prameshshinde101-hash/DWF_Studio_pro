import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { EngineeringAudit } from './engineeringAudit';
import './projectAudit.css';

interface Props {
  name: string;
  audit: EngineeringAudit;
  onNavigate: (tab: 'model' | 'boq' | 'cost' | 'elements') => void;
  ventilationEditor?: ReactNode;
}

const destinations = { model: '3D Model', boq: 'BOQ Quantities', cost: 'Cost Takeoff', elements: 'Elements' };
const statusLabels = { available: 'Available', partial: 'Partial', missing: 'Missing' };
const priorityLabels = { high: 'High', medium: 'Medium', low: 'Low' };

export function ProjectAuditPanel({ name, audit, onNavigate, ventilationEditor }: Props) {
  const [domainId, setDomainId] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const listHeading = useRef<HTMLHeadingElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const domainById = new Map(audit.domains.map(domain => [domain.id, domain]));
  const activeDomain = domainById.get(domainId);
  const domainFindings = audit.findings.filter(item => !activeDomain || item.domain === activeDomain.id);
  const findings = domainFindings.filter(item => (!priority || priority === item.priority) && (!status || status === item.status));
  const observations = domainFindings.filter(item => item.inputs.some(input => input.available));
  const filtering = Boolean(activeDomain || priority || status);

  function clearFilters() { setDomainId(''); setPriority(''); setStatus(''); }
  function selectDomain(id: string) {
    setDomainId(current => current === id ? '' : id);
    if (window.matchMedia('(max-width: 780px)').matches) listHeading.current?.focus();
  }
  function openVentilationEditor() {
    const details = editor.current?.querySelector('details');
    if (details) {
      details.open = true;
      details.querySelector('summary')?.focus();
    }
  }

  return <section className="project-audit" aria-labelledby="pa-title">
    <header className="pa-heading"><h2 id="pa-title" className="section-title">Structural &amp; Code Review</h2>
      <p>{name} · {audit.region}</p></header>
    <div className="analysis-layout pa-grid">
      <div className="pa-left">
        <section className="score-card pa-score-card" aria-labelledby="pa-coverage">
          <div className="score-ring pa-ring">
            <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
              <circle className="bg-circle" cx="60" cy="60" r="50" fill="none" strokeWidth="8"/>
              <circle className="prog-circle" cx="60" cy="60" r="50" fill="none" strokeWidth="8" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - audit.score}/>
            </svg>
            <span className="score-number pa-score">{audit.score}<small>%</small></span>
          </div>
          <h3 id="pa-coverage">Audit evidence coverage</h3>
          <p className="score-label">{audit.available} of {audit.total} required inputs available</p>
          <div className="mini-scores" role="group" aria-label="Filter by audit category">
            {audit.domains.map(domain => <button type="button" key={domain.id} className="mini-score pa-domain"
              data-domain={domain.id} aria-pressed={activeDomain?.id === domain.id} onClick={() => selectDomain(domain.id)}>
              <span className="mini-score-val">{domain.score}%</span>
              <span className="mini-score-lbl">{domain.label}{domain.optional && <small> · optional</small>}</span>
            </button>)}
          </div>
          <details className="pa-method"><summary>How coverage is calculated</summary><p>{audit.methodology}</p>
            <p><a href="https://www.bis.gov.in/standards/national-building-code/" target="_blank" rel="noreferrer">National Building Code scope · Bureau of Indian Standards ↗</a></p>
          </details>
        </section>
        {ventilationEditor && <div id="pa-ventilation-editor" className="pa-editor" ref={editor}>{ventilationEditor}</div>}
        <section className="recommendations-card pa-observations">
          <h3 className="section-title">Engineering observations</h3>
          {observations.length ? <ul>{observations.slice(0,4).map(item => <li key={item.id}><strong>{item.title}</strong>{item.observation}</li>)}</ul>
            : <p>The selected scope has no available evidence inputs. Expand a finding to see what to supply.</p>}
          {audit.notices.length > 0 && <details><summary>Drawing notices ({audit.notices.length})</summary>
            <ul>{audit.notices.map(note => <li key={note}>{note}</li>)}</ul></details>}
          {audit.assumptions.length > 0 && <details><summary>Geometry assumptions ({audit.assumptions.length})</summary>
            <ul>{audit.assumptions.map(note => <li key={note}>{note}</li>)}</ul></details>}
        </section>
      </div>
      <section className="recommendations-card pa-recs" aria-labelledby="pa-recommendations">
        <h3 className="section-title" id="pa-recommendations" ref={listHeading} tabIndex={-1}>Design recommendations</h3>
        <div className="pa-controls">
          <label>Priority<select value={priority} aria-label="Filter by priority" onChange={event => setPriority(event.target.value)}>
            <option value="">All priorities</option>{Object.entries(priorityLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Evidence<select value={status} aria-label="Filter by evidence" onChange={event => setStatus(event.target.value)}>
            <option value="">All evidence</option>{Object.entries(statusLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          {filtering && <button type="button" className="pa-clear" onClick={clearFilters}>Clear filters</button>}
        </div>
        <div className="pa-count" role="status">{findings.length} of {audit.findings.length} findings{activeDomain && ' · ' + activeDomain.label}</div>
        {findings.map(item => <details className="pa-finding" key={item.id} data-finding={item.id} data-priority={item.priority} data-status={item.status}>
          <summary><span className={'sev-badge sev-' + item.priority}>{priorityLabels[item.priority]}</span>
            <span className="pa-summary-text"><span className="rec-cat">{domainById.get(item.domain)?.label}</span>
              <strong>{item.title}</strong><span className="pa-action">{item.observation}</span></span>
            <span className="pa-chevron" aria-hidden="true">›</span>
          </summary>
          <div className="pa-evidence">
            <h4>Recommended action</h4><p>{item.action}</p><h4>{statusLabels[item.status]} evidence</h4>
            <ul>{item.inputs.map(input => <li key={input.label}><span className={input.available ? 'pa-known' : 'pa-needed'}>{input.available ? 'Available' : 'Needed'}</span>{input.label}</li>)}</ul>
            {item.layers.length > 0 && <p><strong>Source layers</strong> · {item.layers.join(', ')}</p>}
            {ventilationEditor && item.id.includes('ventilation') && <button className="btn-secondary" type="button" onClick={openVentilationEditor}>Review room measurements</button>}
            {item.target && <button className="btn-secondary" type="button" onClick={() => onNavigate(item.target!)}>Open {destinations[item.target]}</button>}
          </div>
        </details>)}
        {!findings.length && <p className="pa-empty">No findings match these filters.</p>}
      </section>
    </div>
    <p className="disclaimer-box pa-note">This preliminary review describes the evidence available for the selected drawing. Structural capacity and code compliance require verification by the project’s qualified design professionals.</p>
  </section>;
}
