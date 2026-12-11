import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, Download, Focus, Layers, Map, Minus, Plus, Settings2 } from 'lucide-react';
import { ModelViewport, type ViewportHandle } from '../modeler/ModelViewport';
import type { Orientation } from '../modeler/viewportScene';
import { layerColor, type CadModel, type ModelSettings } from '../modeler/model';
import { detectBuildingRole, type BuildingElement, type BuildingResult, type BuildingRole, type BuildingSettings } from './reconstruct';
import './building-view.css';

type Theme = 'light' | 'dark';
type Point = readonly [number, number] | readonly [number, number, number];
type Outline = (points: readonly Point[], closed: boolean) => void;
type ExportFormat = 'glb' | 'obj' | 'stl';
const roleNames: Record<BuildingRole, string> = {
  wall: 'Wall', column: 'Column', beam: 'Beam', slab: 'Slab',
  door: 'Door', window: 'Window', surface: 'Native surface', reference: 'Flat reference',
};

function traceLayer(layer: CadModel['layers'][number], visit: Outline) {
  for (const shape of layer.profiles) {
    visit(shape.outer, true);
    shape.holes.forEach(hole => visit(hole, true));
  }
  layer.lines.forEach(line => visit(line, false));
  layer.triangles.forEach(triangle => visit(triangle, true));
}

// Keep paths near a local origin, especially on survey-coordinate drawings.
function preparePlan(source: CadModel) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  source.layers.forEach(layer => traceLayer(layer, points => {
    for (const [x, y] of points) {
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
  }));
  if (!Number.isFinite(minX)) return null;
  const centerX = minX + (maxX - minX) / 2, centerY = minY + (maxY - minY) / 2;
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const paths = source.layers.map(layer => {
    const path = new Path2D();
    traceLayer(layer, (points, closed) => {
      if (!points.length) return;
      path.moveTo((points[0][0] - centerX) / span, (centerY - points[0][1]) / span);
      for (let i = 1; i < points.length; i++) path.lineTo((points[i][0] - centerX) / span, (centerY - points[i][1]) / span);
      if (closed) path.closePath();
    });
    return path;
  });
  return { paths, centerX, centerY, span, width: (maxX-minX)/span, height: (maxY-minY)/span };
}

function FlatPlan({ source, theme, highlight }: { source: CadModel; theme: Theme; highlight?: BuildingElement['planBounds'] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const plan = useMemo(() => preparePlan(source), [source]);
  const tracking = useRef(Boolean(highlight));
  const pose = useRef({ x: 0, y: 0, zoom: 1 });
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const frame = useRef(0);
  const draw = useCallback(() => {
    const el = canvas.current;
    if (!el || !plan) return;
    const ctx = el.getContext('2d');
    const w = el.clientWidth, h = el.clientHeight;
    if (!ctx || !w || !h) return;
    const dpi = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpi), ph = Math.round(h * dpi);
    if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, el.width, el.height);
    const fit = Math.min((w - 32) / Math.max(plan.width, .001), (h - 32) / Math.max(plan.height, .001));
    const baseScale = Math.max(1, fit);
    if (highlight && tracking.current) {
      const [left, bottom, right, top] = highlight;
      // Leave surrounding linework visible and keep point and line extents locatable.
      const width = (right - left) / plan.span;
      const height = (top - bottom) / plan.span;
      const zoom = Math.max(.2, Math.min(4096, .55 * w / (Math.max(width, 1e-9) * baseScale),
        .55 * h / (Math.max(height, 1e-9) * baseScale)));
      pose.current = {zoom, x: -(left - plan.centerX + (right - left) / 2) / plan.span * baseScale * zoom,
        y: (bottom - plan.centerY + (top - bottom) / 2) / plan.span * baseScale * zoom};
    }
    const scale = baseScale * pose.current.zoom;
    ctx.setTransform(dpi * scale, 0, 0, dpi * scale, dpi * (w / 2 + pose.current.x), dpi * (h / 2 + pose.current.y));
    ctx.lineWidth = .95 / scale;
    plan.paths.forEach((path, i) => {
      // The extra contrast keeps fine linework readable on the dark sheet.
      ctx.strokeStyle = theme === 'dark' && i % 7 === 0 ? '#77d4c9' : layerColor(i);
      ctx.stroke(path);
    });
    if (highlight) {
      const [left, bottom, right, top] = highlight;
      const x = (left - plan.centerX) / plan.span, y = (plan.centerY - top) / plan.span;
      const pad = 4 / scale;
      ctx.strokeStyle = theme === 'dark' ? '#ffb84a' : '#9a5100';
      ctx.fillStyle = 'rgba(255, 177, 45, .14)';
      ctx.lineWidth = 2 / scale;
      ctx.beginPath();
      ctx.rect(x - pad, y - pad, (right - left) / plan.span + 2*pad, (top - bottom) / plan.span + 2*pad);
      ctx.fill();
      ctx.stroke();
    }
  }, [plan, theme, highlight]);
  const schedule = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(draw);
  }, [draw]);
  const fit = () => { tracking.current = false; pose.current = { x: 0, y: 0, zoom: 1 }; schedule(); };
  const zoom = useCallback((factor: number, x = 0, y = 0) => {
    tracking.current = false;
    const p = pose.current;
    const next = Math.max(.2, Math.min(4096, p.zoom * factor));
    const ratio = next / p.zoom;
    pose.current = { zoom: next, x: x - (x - p.x) * ratio, y: y - (y - p.y) * ratio };
    schedule();
  }, [schedule]);
  useEffect(() => { tracking.current = Boolean(highlight); pose.current = { x: 0, y: 0, zoom: 1 }; }, [source, highlight]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const resize = new ResizeObserver(schedule);
    resize.observe(el); schedule();
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const bounds = el.getBoundingClientRect();
      zoom(Math.exp(Math.max(-1, Math.min(1, -e.deltaY * .0025))), e.clientX - bounds.left - bounds.width / 2, e.clientY - bounds.top - bounds.height / 2);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { resize.disconnect(); el.removeEventListener('wheel', wheel); cancelAnimationFrame(frame.current); };
  }, [schedule, zoom]);
  return <section className="bview-card" aria-label="Flat drawing">
    <header><h3><Map size={17} />Flat drawing</h3><span>Top · XY</span></header>
    <div className="bview-stage bview-plan">
      <canvas ref={canvas} tabIndex={0} aria-label="Original flat CAD drawing. Drag to pan, scroll to zoom, or press F to fit."
        onPointerDown={e => { if (e.button !== 0 || pointer.current) return; e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }}
        onPointerMove={e => { const p = pointer.current; if (!p || p.id !== e.pointerId) return; tracking.current = false; pose.current.x += e.clientX - p.x; pose.current.y += e.clientY - p.y; p.x=e.clientX; p.y=e.clientY; schedule(); }}
        onLostPointerCapture={() => { pointer.current = null; }}
        onKeyDown={e => {
          if (e.key === '+' || e.key === '=') zoom(1.4);
          else if (e.key === '-') zoom(1/1.4);
          else if (e.key.toLowerCase() === 'f') fit();
          else if (e.key.startsWith('Arrow')) {
            tracking.current = false;
            pose.current.x += e.key === 'ArrowLeft' ? 35 : e.key === 'ArrowRight' ? -35 : 0;
            pose.current.y += e.key === 'ArrowUp' ? 35 : e.key === 'ArrowDown' ? -35 : 0;
            schedule();
          } else return;
          e.preventDefault();
        }} />
      <div className="bview-tools">
        {highlight && <button type="button" onClick={() => { tracking.current = true; schedule(); }}>Locate flag</button>}
        <button type="button" title="Zoom out" aria-label="Zoom out on flat drawing" onClick={() => zoom(1/1.4)}><Minus size={15}/></button>
        <button type="button" title="Zoom in" aria-label="Zoom in on flat drawing" onClick={() => zoom(1.4)}><Plus size={15}/></button>
        <button type="button" title="Fit drawing" aria-label="Fit flat drawing" onClick={fit}><Focus size={15}/></button>
      </div>
    </div>
    <footer>{highlight ? 'Amber outline marks the flagged area' : 'Drag to pan · Scroll to zoom'}</footer>
  </section>;
}

export function ElementLocation({source, model, element, theme, onClose}: {
  source: CadModel; model: CadModel; element: BuildingElement; theme: Theme; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<ViewportHandle>(null);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  const settings = useMemo<ModelSettings>(() => ({
    mmPerUnit: model.mmPerUnit ?? 1, scale: 1, heights: {}, hidden: new Set(),
  }), [model.mmPerUnit]);
  const bounds = element.flags?.find(flag => flag.planBounds)?.planBounds ?? element.planBounds;
  return <dialog ref={dialog} className="bview element-location" aria-labelledby="element-location-title" onClose={onClose}>
    <header><div><h2 id="element-location-title">{element.id} · {element.layer}</h2>
      <p>{element.flags?.map(flag => flag.title).join(' · ')}</p></div>
      <button type="button" className="btn-secondary" autoFocus onClick={() => dialog.current?.close()}>Back to elements</button></header>
    <div className="bview-pair">
      <section className="bview-card" aria-label="Built-up model">
        <header><h3><Box size={17}/>Built-up model</h3><span>3D</span></header>
        <div className="bview-stage">
          {element.highlight ? <>
            <ModelViewport ref={viewport} model={model} settings={settings} theme={theme} wireframe={false} highlight={element.highlight}/>
            <div className="bview-tools">
              <button type="button" aria-label="Focus flagged element in 3D" onClick={() => viewport.current?.focusHighlight()}>Locate flag</button>
              <button type="button" aria-label="Fit entire 3D model" title="Fit entire 3D model" onClick={() => viewport.current?.fit()}><Focus size={15}/></button>
            </div>
          </> : <p className="bview-empty">This element has no associated 3D geometry.</p>}
        </div>
        <footer>Drag to orbit · Scroll to zoom</footer>
      </section>
      <FlatPlan source={source} theme={theme} highlight={bounds}/>
    </div>
  </dialog>;
}

function Dimension({ label, value, change }: { label: string; value: number; change: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return <label>{label}<input type="number" step="any" min="0.000001" value={text} onChange={e => setText(e.target.value)}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    onBlur={() => { const n = Number(text); if (Number.isFinite(n) && n >= .000001 && n <= 1e9) change(n); else setText(String(value)); }} /></label>;
}

interface Props {
  source: CadModel;
  reconstruction: BuildingResult;
  settings: BuildingSettings;
  onSettingsChange: (next: BuildingSettings) => void;
  theme: Theme;
  name?: string;
}

export function BuildingView({ source, reconstruction, settings, onSettingsChange, theme, name = 'drawing' }: Props) {
  const view = useRef<ViewportHandle>(null);
  const [wireframe, setWireframe] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('glb');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const viewSettings = useMemo<ModelSettings>(() => ({ mmPerUnit: settings.mmPerUnit, scale: 1, heights: {}, hidden: new Set() }), [settings.mmPerUnit]);
  const hasModel = reconstruction.model.layers.some(layer => layer.profiles.length || layer.triangles.length || layer.lines.length);
  const update = <K extends keyof BuildingSettings>(key: K, value: BuildingSettings[K]) => onSettingsChange({ ...settings, [key]: value });
  const exportBuilt = async () => {
    setExporting(true); setExportError('');
    try {
      const { downloadModel } = await import('../modeler/exportModel');
      await downloadModel(reconstruction.model, viewSettings, format, name.replace(/\.[^./\\]+$/, '') + '-building.cad');
    } catch (e) { setExportError(e instanceof Error ? e.message : 'The model could not be exported.'); }
    finally { setExporting(false); }
  };
  return <div className="bview" data-theme={theme}>
    <div className="bview-pair">
      <section className="bview-card">
        <header><h3><Box size={17}/>Built-up model</h3>
          <label className="bview-inline"><input type="checkbox" checked={wireframe} onChange={e => setWireframe(e.target.checked)}/>Wireframe</label>
        </header>
        <div className="bview-stage">
          {hasModel ? <><ModelViewport ref={view} model={reconstruction.model} settings={viewSettings} theme={theme} wireframe={wireframe}/>
            <div className="bview-tools">
              <select aria-label="Building camera view" defaultValue="" onChange={e => { view.current?.orient(e.target.value as Orientation); e.currentTarget.value = ''; }}>
                <option value="" disabled>Camera</option><option value="iso">Isometric</option><option value="top">Top</option><option value="front">Front</option><option value="right">Right</option>
              </select>
              <button type="button" title="Fit model" aria-label="Fit built-up model" onClick={() => view.current?.fit()}><Focus size={15}/></button>
            </div></> : <div className="bview-empty"><Layers size={28}/><strong>Assign a building layer</strong><p>Choose a wall, column or slab layer in the controls below to build from this drawing.</p></div>}
        </div>
        <footer>Drag to orbit · Shift-drag to pan · Scroll to zoom</footer>
      </section>
      <FlatPlan source={source} theme={theme}/>
    </div>
    <div className="bview-settings">
      <h3><Settings2 size={17}/>Reconstruction settings</h3>
      <div className="bview-fields">
        <Dimension label="Scale (mm / drawing unit)" value={settings.mmPerUnit} change={v => update('mmPerUnit', v)}/>
        <Dimension label="Storey height (mm)" value={settings.storeyHeightMm} change={v => update('storeyHeightMm', v)}/>
        <Dimension label="Wall width (mm)" value={settings.wallWidthMm} change={v => update('wallWidthMm', v)}/>
        <Dimension label="Slab thickness (mm)" value={settings.slabThicknessMm} change={v => update('slabThicknessMm', v)}/>
      </div>
      <div className="bview-storeys">
        <label>Storeys using this plan<select value={settings.repeatStoreys} onChange={e => update('repeatStoreys', Number(e.target.value))}>
          {Array.from({length: 12}, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
        </select></label>
        <label className="bview-inline"><input type="checkbox" checked={settings.includeRoofSlab} onChange={e => update('includeRoofSlab', e.target.checked)}/>Add top slab from floor outline</label>
      </div>
      <p>Each additional storey repeats the selected plan. Enter known dimensions to replace the assumed values.</p>
      {reconstruction.regions.length > 1 && <label className="bview-region">Building area<select value={settings.region} onChange={e => update('region', e.target.value)}>
        <option value="auto">Automatically selected area</option>
        {reconstruction.regions.filter(region => !['auto','all'].includes(region.id)).map(region => <option key={region.id} value={region.id}>{region.label}</option>)}
        <option value="all">All areas</option>
      </select></label>}
      <details className="bview-mapping" open={!hasModel || undefined}><summary>Layer assignments <span>({source.layers.length})</span></summary>
        <div className="bview-layers">{source.layers.map((layer, i) => <label key={layer.name}>
          <span><i style={{background:layerColor(i)}}/>{layer.name}</span>
          <select aria-label={'Building role for ' + layer.name} value={Object.prototype.hasOwnProperty.call(settings.roles, layer.name) ? settings.roles[layer.name] : 'auto'}
            onChange={e => {
              const roles = Object.assign(Object.create(null), settings.roles);
              if (e.target.value === 'auto') delete roles[layer.name]; else roles[layer.name] = e.target.value as BuildingRole;
              update('roles', roles);
            }}>
            <option value="auto">Auto · {roleNames[detectBuildingRole(layer)]}</option>
            {Object.entries(roleNames).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </label>)}</div></details>
      {reconstruction.warnings.length > 0 && <details className="bview-mapping"><summary>Model notes <span>({reconstruction.warnings.length})</span></summary>
        <ul>{reconstruction.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></details>}
    </div>
    {hasModel && <div className="bview-download"><label>Model format<select aria-label="Model download format" value={format} onChange={e => setFormat(e.target.value as ExportFormat)}>
      <option value="glb">GLB</option><option value="obj">OBJ</option><option value="stl">STL</option></select></label>
      <button type="button" disabled={exporting} onClick={() => void exportBuilt()}><Download size={15}/>{exporting ? 'Preparing model…' : 'Download built-up model'}</button>
      {exportError && <p role="alert">{exportError}</p>}</div>}
  </div>;
}
