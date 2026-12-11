import { Group, Mesh } from 'three';
import { createModelGroup, disposeModelGroup } from './geometry.ts';
import type { CadModel, ModelSettings } from './model.ts';

export type ExportFormat = 'glb' | 'stl' | 'obj';

// Binary STL writes absolute vertices as 32-bit floats. A survey origin can
// otherwise collapse a small hole or shorten a part that looks fine locally.
function needsTextStl(content: Group): boolean {
  const datum = content.position.toArray();
  for (const child of content.children) {
    if (!(child instanceof Mesh)) continue;
    const positions = child.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      for (let axis = 0; axis < 3; axis++) {
        const local = positions.getComponent(i, axis);
        const world = local + datum[axis];
        const localPrecision = Math.max(1e-12, Math.abs(local) * 2 ** -23);
        if (Math.abs(Math.fround(world) - world) > localPrecision) return true;
      }
    }
  }
  return false;
}

export async function serializeModel(model: CadModel, settings: ModelSettings, format: ExportFormat): Promise<Blob> {
  const content = createModelGroup(model, settings);
  try {
    if (!content.children.length) throw new Error('Switch on a layer with visible geometry before exporting.');
    const output = new Group();
    content.position.fromArray(content.userData.cadOriginMm);
    output.add(content);
    if (format === 'glb') {
      const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
      output.rotation.x = -Math.PI/2;
      output.scale.setScalar(0.001);
      output.updateMatrixWorld(true);
      const data = await new GLTFExporter().parseAsync(output, {binary: true, onlyVisible: true});
      if (!(data instanceof ArrayBuffer)) throw new Error('GLB export did not produce a binary file.');
      return new Blob([data], {type:'model/gltf-binary'});
    }
    output.updateMatrixWorld(true);
    if (format === 'obj') {
      const { OBJExporter } = await import('three/examples/jsm/exporters/OBJExporter.js');
      return new Blob([new OBJExporter().parse(output)], {type:'text/plain'});
    }
    if (!content.children.some(child => child instanceof Mesh)) {
      throw new Error('STL needs at least one visible surface. Use GLB or OBJ for an open drawing.');
    }
    const { STLExporter } = await import('three/examples/jsm/exporters/STLExporter.js');
    const exporter = new STLExporter();
    if (needsTextStl(content)) {
      return new Blob([exporter.parse(output)], {type:'model/stl'});
    }
    const data = exporter.parse(output, {binary: true});
    return new Blob([data.buffer as ArrayBuffer], {type:'model/stl'});
  } finally {
    disposeModelGroup(content);
  }
}

export async function downloadModel(model: CadModel, settings: ModelSettings, format: ExportFormat, name: string) {
  const blob = await serializeModel(model, settings, format);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  try {
    link.href = url;
    link.download = (name.replace(/\.[^./\\]+$/, '').replace(/[/\\\r\n]/g, '_') || 'drawing') + '.' + format;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
