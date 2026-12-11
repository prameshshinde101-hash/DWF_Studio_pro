import { useCallback, useEffect, useRef, useState } from 'react';
import type { Project } from '../types';
import { cadConnectionMessage } from '../services/cadConnection';
import type { CadModel } from './model';

const sampleName = 'mounting-plate.dxf';
type SavedProject = Pick<Project, 'id' | 'name'>;

export interface Drawing {
  id: number;
  name: string;
  model: CadModel;
  sample: boolean;
}

export function validateDrawing(file: File) {
  if (!/\.(dxf|dwg|dwfx?)$/i.test(file.name)) throw new Error('Choose a DXF, DWG, DWF or DWFx drawing.');
  if (!file.size) throw new Error('This drawing is empty. Export it again and retry.');
  const limitMiB = /\.dwfx?$/i.test(file.name) ? 32 : 8;
  if (file.size > limitMiB * 1024 * 1024) throw new Error('This drawing exceeds the ' + limitMiB + ' MiB limit. Export a smaller set of layers.');
}

async function readModel(response: Response): Promise<CadModel> {
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    if (typeof problem?.detail === 'string') throw new Error(problem.detail);
    if (response.status === 413) throw new Error('The server rejected the drawing size. Export fewer layers and try again.');
    if (response.status >= 500 || response.status === 404) throw new Error(cadConnectionMessage('Retry import'));
    throw new Error('The drawing could not be read. Check it in your CAD application and export a fresh copy.');
  }
  const model: CadModel = await response.json().catch(() => { throw new Error('The CAD service returned an unreadable response. Check the backend connection.'); });
  if (!model || !Array.isArray(model.layers) || !Array.isArray(model.warnings) || !model.warnings.every(note => typeof note === 'string') ||
      !model.layers.every(layer => layer && typeof layer.name === 'string' && Array.isArray(layer.lines) && Array.isArray(layer.triangles) &&
        Array.isArray(layer.profiles) && layer.profiles.every(profile => profile && Array.isArray(profile.outer) && Array.isArray(profile.holes)))) {
    throw new Error('The CAD service returned an incomplete model. Check the backend connection.');
  }
  if (!model.layers.length) throw new Error('No supported geometry was found in the drawing.');
  return model;
}

async function readFile(file: File, signal: AbortSignal) {
  validateDrawing(file);
  return readModel(await fetch('/api/v1/cad/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(file.name) },
    body: file,
    signal,
  }));
}

export function useCadImport(project?: SavedProject) {
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const lastFile = useRef<File>();

  const open = useCallback(async (file?: File) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const id = ++sequence.current;
    lastFile.current = file;
    const name = project?.name ?? file?.name ?? sampleName;
    const sample = !project && !file;
    let timedOut = false;
    const timeout = window.setTimeout(() => { timedOut = true; controller.abort(); }, 120000);
    setDrawing(null);
    setError('');
    setBusy('Reading geometry from ' + name + '…');
    try {
      let model: CadModel;
      if (project) {
        const url = '/api/v1/projects/' + encodeURIComponent(project.id) + '/geometry';
        model = await readModel(await fetch(url, {signal: controller.signal}));
      } else {
        if (!file) {
          const res = await fetch('/samples/' + sampleName, { signal: controller.signal });
          if (!res.ok) throw new Error('The sample drawing could not be opened. Choose a drawing from your device or retry the sample.');
          file = new File([await res.blob()], sampleName);
        }
        model = await readFile(file, controller.signal);
      }
      if (active.current === controller && !controller.signal.aborted) setDrawing({id, name, model, sample});
    } catch (problem) {
      if (active.current === controller) {
        const message = problem instanceof TypeError
          ? cadConnectionMessage('Retry import')
          : problem instanceof Error ? problem.message : 'The drawing could not be opened.';
        setError(timedOut ? 'The drawing took too long to process. Retry or export a smaller set of layers.' : message);
      }
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setBusy('');
      }
    }
  }, [project]);

  const cancel = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setBusy('');
    setError('Import canceled.');
  }, []);

  useEffect(() => {
    if (project) void open();
    return () => { active.current?.abort(); active.current = null; };
  }, [project, open]);

  return { drawing, busy, error, open, cancel, retry: () => open(lastFile.current) };
}
