import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultBuildingSettings, reconstructBuilding } from '../src/building/reconstruct.ts';

function rect(x, y, length, width, thickness = null) {
  return {outer: [[x,y], [x+length,y], [x+length,y+width], [x,y+width]], holes: [], z: 0, thickness};
}
const layer = (name, profiles, triangles = []) => ({name, profiles, lines: [], triangles});
function build(layers, settings = {}) {
  const source = {layers, warnings: [], detectedUnit: 'mm', mmPerUnit: 1};
  return reconstructBuilding(source, {...defaultBuildingSettings(source), ...settings});
}
const codes = element => (element.flags ?? []).map(flag => flag.code);

test('coincident same-role solids flag every affected ID and leave separate, overlapping and different-role components clear', () => {
  const wall = rect(0, 0, 3000, 200, 2700);
  const [a,b,c,d] = wall.outer;
  const copy = {...wall, outer: [b,a,d,c,b], z: 2700, thickness: -2700};
  const model = build([
    layer('Walls', [wall, rect(50,0,3000,200,2700), rect(0,400,3000,200,2700), {...wall,z:3000}, {...wall,thickness:2600}]),
    layer('Wall copy', [copy]),
    layer('Wall overlay', [wall]),
    layer('Beams', [wall]),
  ]);
  assert.deepEqual(model.elements.filter(e => codes(e).includes('coincident-solid')).map(e => e.id),
    ['wall-1', 'wall-6', 'wall-7']);
  for (const element of model.elements.filter(e => codes(e).includes('coincident-solid'))) {
    const flag = element.flags.find(f => f.code === 'coincident-solid');
    assert.ok(flag.title.trim() && flag.detail.trim());
    assert.equal(codes(element).filter(code => code === 'coincident-solid').length, 1);
  }
});

test('slab coincidence distinguishes openings, occupied levels and roof copies', () => {
  const outline = rect(0,0,5000,4000);
  const hole = rect(400,500,600,600).outer;
  const slab = {...outline, holes: [hole]};
  const same = {...slab, holes: [[...hole].reverse()]};
  const other = {...slab, holes: [rect(800,500,600,600).outer]};
  const withCopies = build([layer('Slabs', [slab, same, other])], {repeatStoreys:2, includeRoofSlab:true});
  assert.equal(withCopies.elements.length, 9);
  assert.deepEqual(withCopies.elements.map(e => codes(e).includes('coincident-solid')),
    [true,true,false, true,true,false, true,true,false]);
  const profiles = withCopies.model.layers.find(layer => layer.name === 'Slabs').profiles;
  withCopies.elements.forEach((element, index) => {
    assert.deepEqual(element.highlight, {layer:'Slabs', profileIndex:index});
    assert.equal(profiles[element.highlight.profileIndex].z, -150 + 3000 * Math.floor(index / 3));
    assert.equal(Boolean(element.isRoof), index >= 6);
  });
  const single = build([layer('Slabs', [slab])], {repeatStoreys:3, includeRoofSlab:true});
  assert.equal(single.elements.length, 4);
  assert.ok(single.elements.every(e => !codes(e).includes('coincident-solid')));

  const shared = build([layer('Roof slab', [slab]), layer('Floor slab', [same])]);
  assert.ok(shared.elements.every(e => codes(e).includes('coincident-solid')));
  assert.equal(shared.elements.filter(e => e.duplicateSlab).length, 1);
});

test('a narrow floor detail gets the slab review flag while a usable irregular slab retains its measured area', () => {
  const outline = {outer:[[0,0],[4000,0],[4000,2000],[2000,2000],[2000,3500],[0,3500]], holes:[], z:0, thickness:null};
  const strip = rect(100,100,2100,20);
  const model = build([layer('Floor', [outline,strip])]);
  const [irregular, detail] = model.elements;
  assert.equal(irregular.lengthM, null);
  assert.equal(irregular.widthM, null);
  assert.equal(irregular.areaM2, 11);
  assert.deepEqual(codes(irregular), []);
  assert.deepEqual(codes(detail), ['narrow-floor-contour']);
  assert.equal(model.budgetGeometry.floorArea, 11);
  assert.deepEqual(detail.planBounds, [100,100,2200,120]);
});

test('near-square wall footprints prompt a role check only on the affected walls', () => {
  const compact = rect(0,0,226,219);
  const longer = rect(300,0,1003,279);
  const drawnColumn = rect(1600,0,226,219);
  const {elements} = build([layer('Wall',[compact, longer]), layer('Columns',[drawnColumn])]);
  const [wall, normal, column] = elements;
  assert.deepEqual(codes(wall), ['compact-wall']);
  assert.match(wall.flags[0].detail, /0\.226 × 0\.219 m/);
  assert.deepEqual(codes(normal), []);
  assert.deepEqual(codes(column), []);
});

test('mesh flags use 3D triangle area and preserve the source XY extent and measured area', () => {
  const standingFace = [[0,0,0],[2000,0,0],[2000,0,3000]];
  const collapsedFace = [[4000,0,0],[4000,500,0],[4000,900,0]];
  const {elements} = build([layer('Mesh A', [], [standingFace, collapsedFace]), layer('Mesh B', [], [standingFace])]);
  const [damaged, upright] = elements;
  assert.deepEqual(codes(damaged), ['degenerate-faces']);
  assert.deepEqual(codes(upright), []);
  assert.equal(damaged.areaM2, 3);
  assert.deepEqual(damaged.planBounds, [0,0,4000,900]);
  assert.deepEqual(damaged.flags[0].planBounds, [4000,0,4000,900]);
  assert.deepEqual(damaged.highlight, {layer:'Mesh A', triangleIndices:[1]});
  assert.deepEqual(upright.planBounds, [0,0,2000,0]);
});

test('flags rebuild with the selected region and retain source coordinates after scale changes', () => {
  const first = rect(-4000, 100, 3000, 3000);
  const second = rect(12000, 200, 4000, 3000);
  const layers = [layer('Floor', [first, first, second])];
  const left = build(layers, {region:'view-1', mmPerUnit:2}).elements;
  const right = build(layers, {region:'view-2', mmPerUnit:2}).elements;
  assert.equal(left.length, 2);
  assert.ok(left.every(e => codes(e).includes('coincident-solid')));
  assert.deepEqual(left[0].planBounds, [-4000,100,-1000,3100]);
  assert.equal(right.length, 1);
  assert.deepEqual(codes(right[0]), []);
  assert.deepEqual(right[0].planBounds, [12000,200,16000,3200]);
  assert.equal(right[0].areaM2, 48);
  assert.deepEqual(left.map(element => element.highlight), [{layer:'Floor',profileIndex:0},{layer:'Floor',profileIndex:1}]);
  assert.deepEqual(right[0].highlight, {layer:'Floor',profileIndex:0});
});

test('mesh selection resolves the flagged faces after off-region triangles are removed', () => {
  const point = (x, y, z) => [[x,y,z],[x,y,z],[x,y,z]];
  const outOfRegion = point(14000,1200,0);
  const horizontal = [[1400,1200,0],[1600,1200,0],[1600,1500,0]];
  const line = [[1500,1800,0],[1500,1800,200],[1500,1800,400]];
  const pin = point(1800,1300,350);
  const result = build([
    layer('Floor', [rect(0,0,3500,3500), rect(12000,0,3500,3500)]),
    layer('Mesh', [], [outOfRegion, horizontal, line, outOfRegion, pin]),
  ], {region:'view-1'});
  const surface = result.elements.find(element => element.kind === 'surface');
  assert.deepEqual(surface.highlight, {layer:'Mesh', triangleIndices:[1,2]});
  const triangles = result.model.layers.find(layer => layer.name === surface.highlight.layer).triangles;
  assert.deepEqual(surface.highlight.triangleIndices.map(index => triangles[index]), [line,pin]);
});
