import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createModelGroup, disposeModelGroup } from '../src/modeler/geometry.ts';
import { serializeModel } from '../src/modeler/exportModel.ts';

const datum = 6_000_000;
const ring = (a, b) => [[a, a], [b, a], [b, b], [a, b]].map(([x, y]) => [datum + x, datum + y]);
const model = {
  detectedUnit: 'in', mmPerUnit: 25.4, warnings: [],
  layers: [
    { name: 'Plate', profiles: [{ outer: ring(0, 10), holes: [ring(2, 8)], z: 5, thickness: -2 }], lines: [], triangles: [] },
    { name: 'Lines', profiles: [], lines: [[[datum, datum, 0], [datum, datum + 2, 1]]], triangles: [] },
    { name: 'Face', profiles: [], lines: [], triangles: [[[datum,datum,0],[datum+3,datum,0],[datum,datum,3]]] },
  ]
};
const settings = {mmPerUnit: 25.4, scale: 2, heights: {}, hidden: new Set()};
const solidOnly = {...settings, hidden: new Set(['Lines','Face'])};

test('holed extrusion keeps square bore open and file thickness gives a watertight solid', () => {
  const group = createModelGroup(model, solidOnly);
  const positions = group.children[0].geometry.getAttribute('position');
  const edges = new Map();
  let volume = 0;
  for (let v = 0; v < positions.count; v += 3) {
    const triangle = [0,1,2].map(j => [positions.getX(v+j),positions.getY(v+j),positions.getZ(v+j)]);
    const [a,b,c] = triangle;
    volume += (a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    for (let j=0;j<3;j++) {
      const edge = [triangle[j].join(','),triangle[(j+1)%3].join(',')].sort().join('|');
      edges.set(edge, (edges.get(edge) || 0)+1);
    }
  }
  assert.ok(Math.abs(volume / ((100-36)*2*50.8**3) - 1) < 1e-5);
  assert.ok([...edges.values()].every(count => count === 2));
  disposeModelGroup(group);
});

test('original coordinates, units, layer selection and user heights reach exports', async () => {
  const obj = await (await serializeModel(model, {...solidOnly, heights:{Plate:15}}, 'obj')).text();
  const vertices = [...obj.matchAll(/^v (\S+) (\S+) (\S+)$/gm)].map(m => m.slice(1).map(Number));
  assert.ok(Math.abs(Math.min(...vertices.map(v=>v[0])) - datum*50.8) < 1e-4);
  assert.equal(Math.min(...vertices.map(v=>Math.round(v[2]))), 254);
  assert.equal(Math.max(...vertices.map(v=>Math.round(v[2]))), 284);
  assert.doesNotMatch(obj, /^l /m);
  const text = await (await serializeModel(model, solidOnly, 'stl')).text();
  assert.equal([...text.matchAll(/facet normal/g)].length, 32);
  const positions = [...text.matchAll(/vertex (\S+) (\S+) (\S+)/g)].map(m => m.slice(1).map(Number));
  const width = Math.max(...positions.map(v => v[0])) - Math.min(...positions.map(v => v[0]));
  assert.ok(Math.abs(width - 508) < 1e-4, 'STL preserves dimensions at a survey origin');
  const small = { ...model, layers: [{ ...model.layers[0], profiles: [{outer:[[0,0],[10,0],[10,10],[0,10]],holes:[],z:0,thickness:4}] }] };
  const data = await (await serializeModel(small, {...settings,mmPerUnit:1,scale:1}, 'stl')).arrayBuffer();
  assert.equal(new DataView(data).getUint32(80,true), 12);
  assert.equal(data.byteLength, 84+12*50);
});

test('native faces keep elevations and open geometry is exported only by suitable formats', async () => {
  const obj = await (await serializeModel(model, {...settings, hidden:new Set(['Plate'])}, 'obj')).text();
  assert.match(obj,/^l /m);
  assert.match(obj,/^f /m);
  await assert.rejects(serializeModel(model, {...settings, hidden:new Set(['Plate','Face'])}, 'stl'), /surface|mesh|profile/i);
  await assert.rejects(serializeModel(model, {...settings, hidden:new Set(model.layers.map(l=>l.name))}, 'obj'), /visible/i);
});

test('binary glTF maps native 3D face vertices to meters and Y-up', async () => {
  const nativeReader = globalThis.FileReader;
  globalThis.FileReader = class {
    async readAsArrayBuffer(blob) {
      this.result = await blob.arrayBuffer();
      this.onloadend();
    }
  };
  try {
    const bytes = await (await serializeModel(model, {...settings, hidden:new Set(['Plate','Lines'])}, 'glb')).arrayBuffer();
    const view = new DataView(bytes);
    assert.equal(view.getUint32(0,true), 0x46546c67);
    assert.equal(view.getUint32(4,true), 2);
    assert.equal(view.getUint32(8,true), bytes.byteLength);
    const jsonLength = view.getUint32(12,true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,jsonLength)));
    const binaryStart = 20+jsonLength+8;
    const worldPoints = [];
    function collect(index, parent) {
      const node = json.nodes[index];
      const world = parent.clone();
      if (node.matrix) world.multiply(new Matrix4().fromArray(node.matrix));
      if (node.mesh !== undefined) {
        const primitive = json.meshes[node.mesh].primitives[0];
        const accessor = json.accessors[primitive.attributes.POSITION];
        const bufferView = json.bufferViews[accessor.bufferView];
        const offset = binaryStart + (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
        for (let i=0; i<accessor.count; i++) {
          const p = offset+i*(bufferView.byteStride || 12);
          worldPoints.push(new Vector3(view.getFloat32(p,true),view.getFloat32(p+4,true),view.getFloat32(p+8,true)).applyMatrix4(world).toArray());
        }
      }
      for (const child of node.children || []) collect(child, world);
    }
    for (const root of json.scenes[json.scene].nodes) collect(root,new Matrix4());
    const expected = model.layers[2].triangles[0].map(([x,y,z]) => [x*0.0508,z*0.0508,-y*0.0508]);
    assert.equal(worldPoints.length, 3);
    worldPoints.forEach((p,i) => p.forEach((value,j) => assert.ok(Math.abs(value-expected[i][j]) < 1e-6)));
  } finally {
    if (nativeReader === undefined) delete globalThis.FileReader;
    else globalThis.FileReader = nativeReader;
  }
});

test('thin curved profiles from architectural details can be triangulated', () => {
  const arc = radius => Array.from({length: 33}, (_, i) => {
    const angle = i * Math.PI / 64;
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  });
  const outer = [...arc(25), ...arc(25 - 1e-9).reverse()];
  const profile = {outer, holes: [], z: 0, thickness: 1};
  const layer = {name: 'Curved detail', profiles: [profile], lines: [], triangles: []};
  const group = createModelGroup({...model, layers: [layer]}, {...settings, mmPerUnit: 1, scale: 1});
  const positions = group.children[0].geometry.getAttribute('position');
  assert.equal(positions.count / 3, 4 * outer.length - 4);
  disposeModelGroup(group);
});
