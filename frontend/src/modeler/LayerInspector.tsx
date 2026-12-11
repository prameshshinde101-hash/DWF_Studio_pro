import { useId, useState } from 'react';
import { Eye, EyeOff, Layers, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { DEFAULT_HEIGHT_MM, layerColor } from './model';
import type { CadLayer, CadModel, ModelSettings } from './model';

interface NumberFieldProps {
  label: string;
  id?: string;
  current: number | null;
  placeholder?: string;
  allowBlank?: boolean;
  min: number;
  max: number;
  onCommit: (value: number | null) => void;
}

function NumberField({ id, label, current, placeholder, allowBlank, min, max, onCommit }: NumberFieldProps) {
  const [text, setText] = useState(current === null ? '' : String(current));
  const commit = (field: HTMLInputElement) => {
    const blank = field.value === '' && !field.validity.badInput;
    const value = field.valueAsNumber;
    if (blank && allowBlank) { onCommit(null); return; }
    if (Number.isFinite(value) && value >= min && value <= max) { onCommit(value); return; }
    field.reportValidity();
    setText(current === null ? '' : String(current));
  };
  return <input id={id} type="number" inputMode="decimal" aria-label={label} value={text} step="any" min={min} max={max}
    required={!allowBlank} placeholder={placeholder} onChange={event => setText(event.target.value)}
    onBlur={event => commit(event.target)} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />;
}

export function ImportSettings({ model, unit, scale, onUnit, onScale }: {
  model?: CadModel; unit: string; scale: number; onUnit: (value: string) => void; onScale: (value: number) => void;
}) {
  const unitId = useId();
  const scaleId = useId();
  return <section className="cad-section" aria-label="Import settings">
    <h2><SlidersHorizontal size={16} aria-hidden="true" /> Import settings</h2>
    <div className="cad-fields">
      <div><label htmlFor={unitId}>Drawing units</label>
        <select id={unitId} value={unit} onChange={e => onUnit(e.target.value)} disabled={!model}>
          <option value="auto">{model?.mmPerUnit ? 'File · ' + model.detectedUnit : 'Auto · mm'}</option>
          <option value="mm">Millimeters</option><option value="in">Inches</option>
        </select>
      </div>
      <div><label htmlFor={scaleId}>Scale factor</label><div className="cad-field-unit">
        <NumberField id={scaleId} label="Scale factor" min={0.000001} max={1000000} current={scale} onCommit={value => onScale(value!)} />
        <span aria-hidden="true">×</span>
      </div></div>
    </div>
    {model && !model.mmPerUnit && unit === 'auto' && <p className="cad-note">Drawing units are unspecified. Assuming millimeters. Choose inches above if needed.</p>}
  </section>;
}

function heightHint(layer: CadLayer, mmPerUnit: number) {
  const values = new Set(layer.profiles.map(profile => profile.thickness == null ? DEFAULT_HEIGHT_MM : Number((profile.thickness * mmPerUnit).toPrecision(5))));
  return values.size === 1 ? String(values.values().next().value) : 'Mixed';
}

export function LayerInspector({ model, settings, changeHeight, toggleLayer }: {
  model?: CadModel; settings: ModelSettings; changeHeight: (layer: string, value: number | null) => void;
  toggleLayer: (name: string) => void;
}) {
  return <section className="cad-section cad-inspector" aria-label="Layer settings">
    <div className="cad-section-heading"><h2><Layers size={16} aria-hidden="true" /> Layers</h2>
      <span className="cad-count">{model?.layers.length ?? 0}</span></div>
    {model ? <>
      <div className="cad-list-head"><span>Visibility / name</span><span>Height (mm)</span></div>
      <div className="cad-layers">{model.layers.map((layer, index) => {
        const visible = !settings.hidden.has(layer.name);
        const customHeight = Object.prototype.hasOwnProperty.call(settings.heights, layer.name) ? settings.heights[layer.name] : null;
        return <div className={'cad-layer' + (visible ? '' : ' cad-layer-muted')} key={layer.name}>
          <button type="button" className="cad-eye" title={(visible ? 'Hide ' : 'Show ') + layer.name} aria-label={'Show layer ' + layer.name} aria-pressed={visible} onClick={() => toggleLayer(layer.name)}>
            {visible ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}</button>
          <span className="cad-swatch" style={{ backgroundColor: layerColor(index) }} />
          <span className="cad-layer-name" title={layer.name}>{layer.name}</span>
          {layer.profiles.length ? <div className="cad-height-cell">
            <NumberField key={customHeight === null ? 'native' : 'custom'} label={'Height in mm for ' + layer.name} placeholder={heightHint(layer, settings.mmPerUnit)} allowBlank min={-1e9} max={1e9} current={customHeight} onCommit={n => changeHeight(layer.name, n)} />
            {customHeight !== null && <button type="button" aria-label={'Restore file height for ' + layer.name} title="Restore file height" onClick={() => changeHeight(layer.name, null)}><RotateCcw size={11} aria-hidden="true" /></button>}
          </div> : <span className="cad-native" title="Mesh or open curve">As drawn</span>}
        </div>;
      })}</div>
      <p className="cad-note">Blank heights use file thickness, or 10 mm for flat profiles. Use 0 for a flat face. Scale applies to all heights.</p>
    </> : <p className="cad-note">Imported layers will appear here.</p>}
  </section>;
}
