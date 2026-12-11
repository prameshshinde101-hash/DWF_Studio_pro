import { useId, useMemo, useState } from 'react';
import type { AuditVentilationInput } from './engineeringAudit';
import './VentilationCheck.css';

type NumericField = 'floorArea' | 'openableArea' | 'targetPercent';
const labels = {
  floorArea: 'Room floor area (m²)',
  openableArea: 'Openable area (m²)',
  targetPercent: 'Project target (%)',
};
const fields: NumericField[] = ['floorArea', 'openableArea', 'targetPercent'];

function validNumber(field: NumericField, value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  if (field === 'openableArea') return value >= 0;
  return value > 0 && (field !== 'targetPercent' || value <= 100);
}

function readMeasurement(key: string | null): AuditVentilationInput {
  const result: AuditVentilationInput = {};
  if (!key) return result;
  try {
    const stored = JSON.parse(localStorage.getItem(key) || 'null');
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return result;
    if (typeof stored.room === 'string') result.room = stored.room.slice(0, 120);
    for (const field of fields) {
      if (validNumber(field, stored[field])) result[field] = stored[field];
    }
  } catch { /* Browser storage is optional. */ }
  return result;
}

export function useAuditVentilation(projectId: string | undefined, regionId: string) {
  const scope = JSON.stringify([projectId || null, regionId]);
  const storageKey = projectId ? 'dwf-studio:audit-ventilation:1:' + scope : null;
  const saved = useMemo(() => readMeasurement(storageKey), [storageKey]);
  const [edits, setEdits] = useState(() => new Map<string, AuditVentilationInput>());
  const measurement = edits.get(scope) ?? saved;

  function update(value: AuditVentilationInput) {
    setEdits(previous => new Map(previous).set(scope, value));
    if (storageKey) {
      try {
        if (Object.values(value).some(item => item !== undefined && item !== '')) {
          localStorage.setItem(storageKey, JSON.stringify(value));
        } else {
          localStorage.removeItem(storageKey);
        }
      } catch { /* The edit still applies in this session. */ }
    }
  }
  return { measurement, update };
}

function MeasurementField({ field, value, onChange }: {
  field: NumericField;
  value?: number;
  onChange: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && draft !== '' && !validNumber(field, Number(draft));
  const hintId = useId();
  return <label>{labels[field]}
    <input type="number" inputMode="decimal" min={0} max={field === 'targetPercent' ? 100 : undefined}
      step="any" aria-label={labels[field]} aria-invalid={invalid || undefined}
      aria-describedby={invalid ? hintId : undefined} placeholder={field === 'targetPercent' ? 'Optional' : undefined}
      value={draft ?? value ?? ''} onChange={event => {
        const {value: text, valueAsNumber} = event.currentTarget;
        setDraft(text);
        onChange(validNumber(field, valueAsNumber) ? valueAsNumber : undefined);
      }} onBlur={() => setDraft(null)} />
    {invalid && <small id={hintId}>{field === 'targetPercent' ? 'Enter a percentage above 0 and up to 100.' :
      field === 'openableArea' ? 'Enter zero or a positive area.' : 'Enter an area above zero.'}</small>}
  </label>;
}

export function VentilationCheck({ measurement, onChange, observation }: {
  measurement: AuditVentilationInput;
  onChange: (value: AuditVentilationInput) => void;
  observation?: string;
}) {
  return <details className="pa-vent-check recommendations-card">
    <summary>Check a room’s ventilation</summary>
    <p>Enter the floor area of one room and the clear area of its openable windows. Add a project target to compare the two areas against your design brief.</p>
    <div className="pa-vent-fields">
      <label>Room name (optional)<input type="text" maxLength={120} value={measurement.room ?? ''}
        onChange={event => onChange({...measurement, room: event.currentTarget.value || undefined})}/></label>
      {fields.map(field => <MeasurementField key={field} field={field} value={measurement[field]}
        onChange={value => onChange({...measurement, [field]: value})}/>)}
    </div>
    {observation && <p className="pa-vent-result" aria-live="polite">{observation}</p>}
    {Object.values(measurement).some(value => value !== undefined && value !== '') &&
      <button type="button" className="btn-secondary" onClick={() => onChange({})}>Clear measurements</button>}
  </details>;
}
