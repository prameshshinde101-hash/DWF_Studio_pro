import { reconstructBuilding, type BuildingSettings } from './reconstruct';
import type { CadModel } from '../modeler/model';

let drawing: CadModel | undefined;
self.onmessage = ({data}: MessageEvent<{source?: CadModel; settings?: BuildingSettings; id: number}>) => {
  if (data.source) drawing = data.source;
  if (!drawing || !data.settings) return;
  try {
    self.postMessage({id: data.id, result: reconstructBuilding(drawing, data.settings)});
  } catch (problem) {
    self.postMessage({id: data.id, error: problem instanceof Error ? problem.message : 'Could not build this drawing.'});
  }
};
