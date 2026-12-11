import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngineeringAudit } from '../src/building/engineeringAudit.ts';
import { constructionBudget } from '../src/building/constructionBudget.ts';
import { defaultBuildingSettings, reconstructBuilding } from '../src/building/reconstruct.ts';

function outline(x, y, width, depth, z = 0) {
  return {outer:[[x,y],[x+width,y],[x+width,y+depth],[x,y+depth]], holes:[], z, thickness:null};
}
const layer = (name, profiles) => ({name, profiles, lines:[], triangles:[]});
const drawing = (layers = []) => ({detectedUnit:'mm', mmPerUnit:1, layers, warnings:[]});

function auditDrawing(source, settings = {}, measurements = {}, costs = {}) {
  const building = reconstructBuilding(source, {...defaultBuildingSettings(source), ...settings});
  return buildEngineeringAudit(source, building, constructionBudget(building, costs), measurements);
}
const finding = (audit, id) => {
  const result = audit.findings.find(item => item.id === id);
  assert.ok(result, 'Missing audit finding ' + id);
  return result;
};
const room = audit => finding(audit, 'room-ventilation');

test('audit evidence and recommended actions follow the selected plan region', () => {
  const source = drawing([
    layer('Floor slab',[outline(0,0,6000,4000),outline(35000,0,8000,6000)]),
    layer('Window',[outline(35000,0,1200,200)]),
    layer('Columns',[outline(35000,0,350,350)]),
    layer('Door',[outline(36000,0,900,180)]),
    layer('Beam',[outline(35000,0,4000,300)]),
  ]);
  const first = auditDrawing(source, {region:'view-1'});
  const second = auditDrawing(source, {region:'view-2'});
  assert.notEqual(first.region, second.region);
  assert.match(finding(first,'quantities').observation, /24 m²/);
  assert.match(finding(second,'quantities').observation, /48 m²/);
  assert.equal(finding(first,'quantities').priority, 'medium');
  assert.equal(finding(first,'access').status, 'missing');
  assert.equal(finding(second,'access').status, 'partial');
  assert.deepEqual(finding(second,'access').layers, ['Door']);
  assert.deepEqual(room(first).layers, []);
  assert.deepEqual(room(second).layers, ['Window']);
  assert.equal(room(second).status, 'missing'); // Window components alone do not describe any one room.
  assert.match(finding(second,'frame').observation, /4 m along its modeled length/);
  assert.ok(second.score > first.score);
});

test('coverage is reproducible from the checklists and independent of optional orientation evidence', () => {
  const slab = layer('Floor slab',[outline(0,0,6000,4000)]);
  const noNorth = auditDrawing(drawing([slab]));
  const withNorth = auditDrawing(drawing([slab, layer('True North',[outline(100,100,200,250)])]));
  assert.equal(noNorth.score, withNorth.score);
  assert.equal(noNorth.available, withNorth.available);
  assert.equal(finding(noNorth,'orientation').status, 'missing');
  assert.equal(finding(withNorth,'orientation').status, 'partial');
  const required = withNorth.domains.filter(domain => !domain.optional);
  assert.ok(withNorth.domains.find(domain => domain.id === 'vastu')?.optional);
  assert.equal(withNorth.available, required.reduce((sum,d) => sum+d.available, 0));
  assert.equal(withNorth.total, required.reduce((sum,d) => sum+d.total, 0));
  assert.equal(withNorth.score, Math.round(withNorth.available / withNorth.total * 100));
  for (const domain of withNorth.domains) {
    const checks = withNorth.findings.filter(f => f.domain === domain.id).flatMap(f => f.inputs);
    assert.equal(domain.total, checks.length);
    assert.equal(domain.available, checks.filter(c => c.available).length);
    assert.equal(domain.score, Math.round(domain.available / domain.total * 100));
  }
});

test('missing source geometry stays visible when cost assumptions or the working scale are entered', () => {
  const source = {...drawing(), detectedUnit:'unknown', mmPerUnit:null, warnings:['Units unknown','Units unknown']};
  const audit = auditDrawing(source, {mmPerUnit:10}, {}, {floorArea:120});
  assert.equal(finding(audit,'scale').priority, 'high');
  assert.match(finding(audit,'scale').observation, /10 mm/);
  assert.match(finding(audit,'quantities').observation, /120 m²/);
  for (const id of ['frame','foundations','access','egress','roof-drainage']) {
    assert.equal(finding(audit,id).status, 'missing');
  }
  assert.deepEqual(audit.notices.filter(note => note === 'Units unknown'), ['Units unknown']);
});

test('a generated terrace changes modeled quantities without establishing a documented roof', () => {
  const floor = layer('Floor slab',[outline(0,0,6000,4000)]);
  const generated = auditDrawing(drawing([floor]), {repeatStoreys:2, includeRoofSlab:true});
  const drawn = auditDrawing(drawing([floor, layer('Roof slab',[outline(0,0,6000,4000,3000)])]));
  assert.equal(finding(generated,'roof-drainage').status, 'missing');
  assert.match(finding(generated,'roof-drainage').observation, /1 generated roof/);
  assert.match(finding(generated,'egress').observation, /2 estimated occupied storeys/);
  assert.ok(generated.assumptions.some(note => /assumed top slab/i.test(note)));
  assert.equal(finding(drawn,'roof-drainage').status, 'partial');
  assert.deepEqual(finding(drawn,'roof-drainage').layers, ['Roof slab']);
  assert.match(finding(drawn,'roof-drainage').observation, /24 m²/);
});

test('service layers identify available drawings without implying coordinated routes', () => {
  const floor = layer('Floor slab',[outline(0,0,6000,4000)]);
  const emptyLayer = layer('Electrical',[]);
  assert.equal(finding(auditDrawing(drawing([floor, emptyLayer])), 'services').status, 'missing');
  const source = drawing([floor, emptyLayer, layer('M-Plumbing',[outline(2000,1800,200,480)]),
    layer('E-Lighting',[outline(600,800,300,300)])]);
  const result = finding(auditDrawing(source), 'services');
  assert.equal(result.status, 'partial');
  assert.deepEqual(result.layers, ['M-Plumbing','E-Lighting']);
  assert.match(result.observation, /across all views/i);
  assert.equal(result.inputs.filter(check => check.available).length, 2);
});

test('room ventilation compares user measurements with the entered project target', () => {
  const source = drawing();
  const original = auditDrawing(source);
  const entered = auditDrawing(source, {}, {room:'Bedroom', floorArea:20, openableArea:1.5, targetPercent:10});
  const result = room(entered);
  assert.equal(result.status, 'partial');
  assert.match(result.observation, /User measurements for Bedroom/);
  assert.match(result.observation, /7\.5% of this room/);
  assert.match(result.observation, /0\.5 m² shortfall/);
  assert.equal(entered.available, original.available + 2);
  assert.equal(entered.total, original.total);
  const withoutTarget = auditDrawing(source, {}, {floorArea:20, openableArea:1.5});
  assert.equal(withoutTarget.available, entered.available);
  assert.doesNotMatch(room(withoutTarget).observation, /target|shortfall|surplus/);
  const equal = auditDrawing(source, {}, {floorArea:3, openableArea:0.3, targetPercent:10});
  assert.match(room(equal).observation, /exactly meets the target/);
  const above = auditDrawing(source, {}, {floorArea:1, openableArea:1.5, targetPercent:50});
  assert.match(room(above).observation, /150% of this room/);
  assert.match(room(above).observation, /1 m² surplus/);
});

test('zero openable area is a measurement and invalid room data cannot improve coverage', () => {
  const source = drawing();
  const zero = room(auditDrawing(source, {}, {floorArea:20, openableArea:0, targetPercent:10}));
  assert.match(zero.observation, /Openable area is 0%/);
  assert.match(zero.observation, /2 m² shortfall/);
  const partial = room(auditDrawing(source, {}, {floorArea:0, openableArea:0, targetPercent:10}));
  assert.equal(partial.inputs.filter(check => check.available).length, 1);
  assert.doesNotMatch(partial.observation, /of this room’s floor area/);
  for (const values of [
    {floorArea:-1, openableArea:-2, targetPercent:101},
    {floorArea:NaN, openableArea:Infinity, targetPercent:0},
    {floorArea:'10', openableArea:'0', targetPercent:-1},
  ]) {
    const invalid = room(auditDrawing(source, {}, values));
    assert.equal(invalid.status, 'missing');
    assert.doesNotMatch(invalid.observation, /NaN|Infinity|target|%/);
  }
});
