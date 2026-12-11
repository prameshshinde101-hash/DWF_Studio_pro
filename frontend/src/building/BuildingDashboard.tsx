import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, Box, Clock, ShieldCheck, Download, FileText, Server, LayoutGrid, LoaderCircle, MessageSquare, DollarSign } from 'lucide-react';
import { AnalysisTabs, type AnalysisTab } from './AnalysisTabs';
import { DrawingProgress } from './DrawingProgress';
import { BuildingView, ElementLocation } from './BuildingView';
import { defaultBuildingSettings, type BuildingElement, type BuildingResult } from './reconstruct';
import type { Drawing } from '../modeler/useCadImport';
import './dashboard.css';

type TabId = AnalysisTab | 'model';
const sections = [
  ['overview', 'Overview', LayoutGrid], ['model', '3D Model', Box], ['elements', 'Elements', Server],
  ['audit', 'Engineering Audit', ShieldCheck], ['cost', 'Cost Takeoff', DollarSign],
  ['timeline', 'Timeline Estimator', Clock], ['boq', 'BOQ Quantities', FileText],
  ['copilot', 'BIM Copilot', MessageSquare], ['report', 'Export Dossier', Download],
] as const;

interface Props {
  drawing: Drawing;
  projectId?: string;
  theme: 'light' | 'dark';
  sourceEditor: ReactNode;
}

export function BuildingDashboard({drawing, theme, sourceEditor, projectId}: Props) {
  const [tab, setTab] = useState<TabId>('overview');
  const [showSource, setShowSource] = useState(false);
  const [settings, setSettings] = useState(() => defaultBuildingSettings(drawing.model));
  const [result, setResult] = useState<BuildingResult | null>(null);
  const [located, setLocated] = useState<BuildingElement | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const worker = useRef<Worker | null>(null);
  const sequence = useRef(0);
  const tablist = useRef<HTMLElement>(null);

  useEffect(() => {
    let engine: Worker;
    try {
      engine = new Worker(new URL('./building.worker.ts', import.meta.url), {type: 'module'});
      worker.current = engine;
      engine.onmessage = event => {
        if (event.data.id !== sequence.current) return;
        setLocated(null);
        setResult(event.data.result ?? null);
        setError(event.data.error ?? '');
        setBusy(false);
      };
      engine.onerror = () => {
        setResult(null); setError('The building model could not be prepared. Retry or use the source editor.'); setBusy(false);
      };
      engine.postMessage({source: drawing.model, id: 0});
    } catch {
      setError('The model processor could not start. Retry or use the source editor.');
      setBusy(false);
    }
    return () => { sequence.current++; worker.current = null; engine?.terminate(); };
  }, [drawing.model, attempt]);

  useEffect(() => {
    if (!worker.current) return;
    const id = ++sequence.current;
    setBusy(true); setError('');
    // Send the large source once. Subsequent edits only send layer roles and dimensions.
    const timer = window.setTimeout(() => worker.current?.postMessage({id, settings}), 60);
    return () => window.clearTimeout(timer);
  }, [settings, drawing.model, attempt]);

  if (busy && !result && !error) return <DrawingProgress stage={2} message={'Building geometry from ' + drawing.name + '…'}/>;
  return <article className="building-workspace" data-theme={theme} aria-label="Drawing project">
    <header className="topbar">
      <div className="topbar-left"><div className="topbar-logo"><Box size={18} aria-hidden="true"/><span>DWF STUDIO <span className="logo-pro">PRO</span></span></div>
        <span className="topbar-divider"/><h1 className="topbar-title">{drawing.name}</h1></div>
      <div className="topbar-right"><div className="status-badge"><span className="status-dot"/>Drawing imported</div>
        <a href="/studio/" className="btn-secondary"><ChevronLeft size={14}/>Upload Drawing</a></div>
    </header>
    <nav className="tab-bar" role="tablist" aria-label="Drawing analysis" ref={tablist}>{sections.map(([id,label,Icon], index) =>
      <button key={id} className={'tab-btn' + (tab === id ? ' active' : '')} type="button" id={'bw-tab-'+id} role="tab"
        tabIndex={tab === id ? 0 : -1} aria-selected={tab === id} aria-controls="bw-panel"
        onClick={() => {setTab(id); setShowSource(false);}} onKeyDown={e => {
          const next = e.key === 'ArrowRight' ? (index+1)%sections.length : e.key === 'ArrowLeft' ? (index+sections.length-1)%sections.length : e.key === 'Home' ? 0 : e.key === 'End' ? sections.length-1 : -1;
          if (next < 0) return;
          e.preventDefault(); setTab(sections[next][0]); setShowSource(false); tablist.current?.querySelectorAll('button')[next]?.focus();
        }}><Icon size={15} aria-hidden="true"/><span>{label}</span></button>)}</nav>
    {showSource ? <div className="tab-panel active"><button className="btn-secondary" onClick={() => setShowSource(false)}>Back to analysis</button>{sourceEditor}</div> : <>
      {busy && <p className="bw-status" role="status"><LoaderCircle size={17} className="cad-spin"/> Building geometry from {drawing.name}…</p>}
      {error && <div className="bw-status" role="alert">{error} <button onClick={() => setAttempt(n => n+1)}>Retry</button> <button onClick={() => setShowSource(true)}>Source editor</button></div>}
    </>}
    {result && <section className="tab-panel active" id="bw-panel" role="tabpanel" aria-labelledby={'bw-tab-'+tab} hidden={showSource} aria-busy={busy}>
      {!showSource && tab === 'model' && <><div className="bw-model-heading"><h2 className="section-title">Interactive 3D Building Model</h2><button className="btn-secondary" onClick={() => setShowSource(true)}>Source editor</button></div><BuildingView name={drawing.name} source={drawing.model} reconstruction={result} settings={settings} onSettingsChange={setSettings} theme={theme}/></>}
      <div hidden={tab === 'model'}><AnalysisTabs projectId={projectId} tab={tab === 'model' ? 'overview' : tab} name={drawing.name} source={drawing.model} reconstruction={result} onNavigate={setTab} onLocateElement={setLocated}/></div>
      {tab === 'elements' && located && <ElementLocation source={drawing.model} model={result.model} element={located} theme={theme} onClose={() => setLocated(null)}/>}
    </section>}
  </article>;
}
