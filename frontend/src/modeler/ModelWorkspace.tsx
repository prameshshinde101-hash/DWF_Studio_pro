import "./workspace.css";

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowDownToLine, Box, ChevronDown, EyeOff, FileBox, FileText, Focus, FolderOpen, Grid2X2, Info, LoaderCircle, Maximize, MousePointer2, Upload, X } from 'lucide-react';
import { ImportSettings, LayerInspector } from './LayerInspector';
import { ModelViewport, type ViewportHandle } from './ModelViewport';
import type { Project } from '../types';
import { DrawingProgress } from '../building/DrawingProgress';
import { BuildingDashboard } from '../building/BuildingDashboard';
import type { ModelSettings } from './model';
import { useCadImport, type Drawing } from './useCadImport';

export interface ModelWorkspaceProps {
  theme: 'dark' | 'light';
  initialFile?: File | null;
  onInitialFileConsumed?: () => void;
}

function DrawingSource({ open }: { open: (file?: File) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  return <section className="cad-section cad-source" aria-label="Drawing source">
    <h2><FolderOpen size={16} aria-hidden="true" /> Drawing source</h2>
    <button type="button" className={'cad-drop' + (over ? ' cad-drop-over' : '')}
      onDragEnter={event => { event.preventDefault(); depth.current++; setOver(true); }}
      onDragLeave={event => { event.preventDefault(); if (--depth.current <= 0) { depth.current = 0; setOver(false); } }}
      onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }}
      onDrop={event => { event.preventDefault(); depth.current = 0; setOver(false); const file = event.dataTransfer.files[0]; if (file) void open(file); }}
      onClick={() => input.current?.click()}>
      <span className="cad-drop-icon"><Upload size={21} strokeWidth={1.65} aria-hidden="true" /></span>
      <strong>{over ? 'Drop to open drawing' : 'Drop a CAD drawing'}</strong>
      <span>or <b>browse files</b></span>
      <small>DXF, DWG · 8 MiB<br />DWF, DWFx · 32 MiB</small>
    </button>
    <input ref={input} type="file" accept=".dxf,.dwg,.dwf,.dwfx" aria-label="Select a CAD drawing" hidden onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void open(file);
    }} />
    <button type="button" className="cad-sample" onClick={() => void open()}><FileBox size={14} aria-hidden="true" /> Open sample drawing</button>
  </section>;
}

const formats = ['glb', 'stl', 'obj'] as const;
type Format = typeof formats[number];

function ExportPanel({ drawing, settings, busy }: { drawing: Drawing | null; settings: ModelSettings; busy: boolean }) {
  const [format, setFormat] = useState<Format | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const exportLock = useRef(false);
  const disabled = !drawing || settings.hidden.size === drawing.model.layers.length || busy || !!format;
  const save = async (kind: Format) => {
    if (disabled || !drawing || exportLock.current) return;
    exportLock.current = true;
    setFormat(kind); setError(''); setMessage('');
    try {
      const { downloadModel } = await import('./exportModel');
      await downloadModel(drawing.model, settings, kind, drawing.name);
      setMessage(kind.toUpperCase() + ' download started.');
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The model could not be exported.');
    } finally { setFormat(null); exportLock.current = false; }
  };
  return <section className="cad-export" aria-label="Model export">
    <div className="cad-export-title"><span className="cad-export-symbol"><ArrowDownToLine size={19} aria-hidden="true" /></span>
      <div><h2>Export model</h2><p>Download the visible layers.</p></div></div>
    <div className="cad-export-actions">{formats.map(kind => <button type="button" className={'cad-format cad-format-' + kind} key={kind} disabled={disabled} onClick={() => void save(kind)} aria-label={'Download ' + kind.toUpperCase()}>
      {format === kind ? <LoaderCircle size={14} className="cad-spin" aria-hidden="true" /> : <ArrowDownToLine size={14} aria-hidden="true" />}{kind.toUpperCase()}</button>)}</div>
    {message && <p role="status" className="cad-export-msg">{message}</p>}{error && <p role="alert" className="cad-export-error">{error}</p>}
  </section>;
}

function WorkspaceEditor({ theme, importer, saved = false }: { saved?: boolean; theme: ModelWorkspaceProps['theme']; importer: ReturnType<typeof useCadImport> }) {
  const { drawing, busy, error, open, cancel } = importer;
  const model = drawing?.model;
  const [unit, setUnit] = useState('auto');
  const [scale, setScale] = useState(1);
  const [heights, setHeights] = useState<Record<string, number | null>>(() => Object.create(null));
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [wireframe, setWireframe] = useState(false);
  const view = useRef<ViewportHandle>(null);
  const settings: ModelSettings = useMemo(() => ({ mmPerUnit: unit === 'auto' ? model?.mmPerUnit ?? 1 : unit === 'in' ? 25.4 : 1, scale, heights, hidden }), [model, unit, scale, heights, hidden]);
  const viewId = useId();
  const profileCount = model?.layers.reduce((total, layer) => total + layer.profiles.length, 0) ?? 0;
  const toggleLayer = (name: string) => setHidden(old => {
    const next = new Set(old);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });
  const changeHeight = (name: string, value: number | null) => setHeights(old => {
    const next = Object.assign(Object.create(null), old);
    if (value === null) delete next[name]; else next[name] = value;
    return next;
  });

  return <>
    <div className="cad-layout">
      <aside className="cad-sidebar" aria-label="Drawing controls">
        {!saved && <DrawingSource open={open} />}
        <ImportSettings model={model} unit={unit} scale={scale} onUnit={setUnit} onScale={setScale} />
        <LayerInspector model={model} settings={settings} toggleLayer={toggleLayer} changeHeight={changeHeight} />
      </aside>
      <div className="cad-main-column">
        {error && <div role="alert" className="cad-alert"><AlertCircle size={17} aria-hidden="true" /><div><strong>Drawing could not be opened</strong><p>{error}</p>
          <button type="button" onClick={() => void importer.retry()}>Retry import</button></div></div>}
        {busy && <div className="cad-loading" role="status"><LoaderCircle className="cad-spin" size={17} aria-hidden="true" /><span>{busy}</span>
          <button type="button" aria-label="Cancel import" title="Cancel import" onClick={cancel}><X size={16} aria-hidden="true" /></button></div>}
        <section className="cad-viewport-card" aria-label="Model viewport">
          <div className="cad-file-bar"><div className="cad-file-title"><span className="cad-file-icon"><FileText size={18} aria-hidden="true" /></span>
            <h2 title={drawing?.name}>{drawing?.name || 'Model viewport'}</h2>{drawing?.sample && <span className="cad-sample-badge">Sample</span>}</div>
            <div role="group" aria-label="Surface display" className="cad-modes">
              <button type="button" aria-pressed={!wireframe} onClick={() => setWireframe(false)}><Box size={14} aria-hidden="true" /> Solid</button>
              <button type="button" aria-pressed={wireframe} onClick={() => setWireframe(true)}><Grid2X2 size={14} aria-hidden="true" /> Wireframe</button>
            </div></div>
          <div className="cad-stage">
            {model && <ModelViewport model={model} settings={settings} theme={theme} wireframe={wireframe} ref={view} />}
            {drawing && <div className="cad-camera-tools"><div className="cad-camera-select"><Focus size={14} aria-hidden="true" />
              <select id={viewId} aria-label="Set camera view" value="" onChange={event => view.current?.orient(event.target.value as 'iso' | 'top' | 'front' | 'right')}>
                <option value="" disabled>Camera view</option><option value="iso">Isometric</option><option value="top">Top</option><option value="front">Front</option><option value="right">Right</option>
              </select><ChevronDown size={12} aria-hidden="true" /></div>
              <button type="button" title="Fit visible geometry" aria-label="Fit visible geometry" onClick={() => view.current?.fit()}><Maximize size={15} aria-hidden="true" /></button>
            </div>}
            {!drawing && !busy && !error && !saved && <div className="cad-empty"><FileBox size={24} aria-hidden="true" /><strong>Open a drawing to begin</strong><span>Choose a CAD file or try the mounting plate sample.</span></div>}
            {drawing && hidden.size === model!.layers.length && <div className="cad-empty"><EyeOff size={22} aria-hidden="true" /><strong>All layers are hidden</strong><span>Show a layer in the sidebar to see its geometry.</span></div>}
          </div>
          <div className="cad-stage-footer"><div><MousePointer2 size={13} aria-hidden="true" /><span>Drag to orbit <i>·</i> Shift-drag to pan <i>·</i> Scroll to zoom</span></div><span className="cad-zup">Z-up <i>·</i> mm</span></div>
        </section>
        {model && model.warnings.length > 0 && <details className="cad-warnings"><summary><AlertCircle size={15} aria-hidden="true" /> Import notes ({model.warnings.length})</summary>
          <ul>{model.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></details>}
        <ExportPanel drawing={drawing} settings={settings} busy={!!busy} />
        <div className="cad-info"><Info size={16} aria-hidden="true" /><p><strong>Working from a 2D drawing?</strong> Set a height for each layer. Existing elevations and mesh faces retain their Z coordinates. Separate drawing views need manual interpretation.</p></div>
      </div>
    </div>
    <div className="cad-readout" role="status">
      <span><b aria-hidden="true" className={'cad-status-dot' + (model ? ' is-ready' : '')} />{busy ? 'Importing' : drawing ? 'Model ready' : error ? 'Import stopped' : 'Awaiting drawing'}</span>
      {model && <><span>{model.layers.length - hidden.size} / {model.layers.length} layers visible</span><span>{profileCount} closed {profileCount === 1 ? 'profile' : 'profiles'}</span></>}
    </div>
  </>;
}

export function ModelWorkspace({ theme, initialFile, onInitialFileConsumed }: ModelWorkspaceProps) {
  const importer = useCadImport();
  const { open } = importer;
  useEffect(() => {
    if (initialFile) {
      void open(initialFile);
      onInitialFileConsumed?.();
    }
  }, [initialFile, onInitialFileConsumed, open]);
  const drawing = importer.drawing;
  const editor = <WorkspaceEditor key={drawing?.id ?? 'empty'} theme={theme} importer={importer} />;
  if (drawing && !drawing.sample) {
    return <div className="cad-workspace bw-host" data-theme={theme}><BuildingDashboard key={drawing.id}
      drawing={drawing} theme="dark" sourceEditor={editor} /></div>;
  }
  return <div className="cad-workspace" data-theme={theme}>
    <div className="cad-page-heading"><h1>Open a drawing</h1><p>View a building model beside its floor plan and review the project quantities.</p></div>
    {editor}
  </div>;
}

export function ProjectDrawing({ project, theme }: { project: Project; theme: ModelWorkspaceProps['theme'] }) {
  const importer = useCadImport(project);
  const drawing = importer.drawing;
  if (!drawing && !importer.error) return <DrawingProgress stage={1} message={'Reading geometry from ' + project.name + '…'}/>;
  const editor = <WorkspaceEditor key={drawing?.id ?? 'empty'} theme={theme} importer={importer} saved />;
  return <div className="cad-workspace bw-host" data-theme={theme}>
    {drawing ? <BuildingDashboard key={project.id} projectId={project.id} drawing={drawing} theme={theme} sourceEditor={editor}/> : editor}
  </div>;
}

export default ModelWorkspace;
