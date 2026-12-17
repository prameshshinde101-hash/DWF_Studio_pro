import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createHighlightGroup, createModelGroup } from './geometry.ts';
import type { CadModel, ModelHighlight, ModelSettings } from './model.ts';
import { ViewportScene } from './viewportScene.ts';
import type { Orientation } from './viewportScene.ts';

export interface ViewportHandle {
  fit(): void;
  focusHighlight(): void;
  orient(view: Orientation): void;
}

interface ViewportProps {
  model: CadModel | null;
  settings: ModelSettings;
  theme: 'light' | 'dark';
  wireframe: boolean;
  highlight?: ModelHighlight;
}

export const ModelViewport = forwardRef<ViewportHandle, ViewportProps>(function ModelViewport(
  {model, settings, theme, wireframe, highlight}, ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ViewportScene | null>(null);
  const last = useRef<{model: CadModel | null; factor: number} | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useImperativeHandle(ref, () => ({
    fit: () => scene.current?.fit(),
    focusHighlight: () => scene.current?.focusHighlight(),
    orient: (view: Orientation) => scene.current?.orient(view),
  }), []);

  useEffect(() => {
    if (!host.current) return;
    const container = host.current;
    try {
      scene.current = new ViewportScene(container);
    } catch {
      setError('3D preview needs WebGL. Enable graphics acceleration in your browser, or download the model.');
      return;
    }
    const contextLost = (event: Event) => {
      event.preventDefault();
      setError('The browser paused its 3D graphics context. Retry the preview or download the model.');
    };
    const canvas = container.querySelector('canvas');
    canvas?.addEventListener('webglcontextlost', contextLost);
    return () => {
      canvas?.removeEventListener('webglcontextlost', contextLost);
      scene.current?.dispose();
      scene.current = null;
      last.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (!scene.current) return;
    try {
      const factor = settings.mmPerUnit * settings.scale;
      const frame = last.current?.model !== model || last.current?.factor !== factor;
      scene.current.setModel(model ? createModelGroup(model, settings) : null, frame);
      last.current = {model, factor};
      setError('');
    } catch (problem) {
      scene.current.setModel(null, false);
      scene.current.setHighlight(null);
      setError(problem instanceof Error ? problem.message : 'The drawing could not be displayed.');
    }
  }, [model, settings, attempt]);
  useEffect(() => {
    const viewport = scene.current;
    if (!viewport) return;
    try {
      viewport.setHighlight(model && highlight ? createHighlightGroup(model, settings, highlight) : null);
    } catch {
      viewport.setHighlight(null);
    }
  }, [model, settings, highlight, attempt]);
  useEffect(() => scene.current?.setTheme(theme), [theme, attempt]);
  useEffect(() => scene.current?.setWireframe(wireframe), [model, settings, wireframe, attempt]);

  return <div className="cad-model-viewport" style={{position:'relative', width:'100%', height:'100%', background:theme === 'dark' ? '#18272d' : '#f0f3f0'}}>
    <div ref={host} style={{width:'100%', height:'100%'}} />
    {error && <div role="alert" style={{position:'absolute', inset:0, display:'grid', placeContent:'center', textAlign:'center', padding:'1.5rem', background:'inherit'}}>
      <p style={{maxWidth:'28rem'}}>{error}</p>
      <button type="button" style={{textDecoration:'underline', padding:'0.5rem'}} onClick={() => setAttempt(n => n+1)}>Retry preview</button>
    </div>}
  </div>;
});
