import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultBuildingSettings, reconstructBuilding} from '../src/building/reconstruct.ts';

const drawing = layers => ({layers, mmPerUnit: 1, detectedUnit:'mm', warnings:[]});
const layer = (name, profiles = [], lines = [], triangles = []) => ({name, profiles, lines, triangles});
const rect = (x,y,w,d,thickness=null) => ({
  outer:[[x,y],[x+w,y],[x+w,y+d],[x,y+d]],holes:[],z:0,thickness,
});
const build = (source, changes={}) => reconstructBuilding(source, {...defaultBuildingSettings(source), ...changes});

test('an exterior outline produces perimeter walls and keeps interior furnishings on the source sheet', () => {
  const source=drawing([layer('A-WALL',[rect(20000,10000,6000,4000)]),layer('Furniture',[rect(21500,11500,1500,700)])]);
  const before=JSON.stringify(source);
  const result=build(source);
  assert.equal(result.elements.length,4);
  assert.deepEqual(result.model.layers.map(l=>l.name),['A-WALL']);
  assert.equal(result.elements.reduce((s,e)=>s+e.lengthM,0),20);
  assert.ok(Math.abs(result.elements.reduce((s,e)=>s+e.volumeM3,0)-12)<1e-8);
  assert.equal(JSON.stringify(source),before);
  const taller=build(source,{storeyHeightMm:4500});
  assert.ok(taller.elements.every(e=>e.heightM===4.5));
});

test('two parallel outlines describe one wall with the measured spacing', () => {
  const source=drawing([layer('Wall2',[],[[[0,0,0],[6000,0,0]],[[6000,250,0],[0,250,0]]])]);
  const result=build(source);
  assert.equal(result.elements.length,1);
  const [wall]=result.elements;
  assert.equal(wall.lengthM,6);
  assert.equal(wall.widthM,.25);
  assert.equal(wall.volumeM3,4.5);
  assert.match(wall.basis,/measured/);
});

test('an unlabeled layer can be assigned without touching its original coordinates or native thickness', () => {
  const source=drawing([layer('0',[{...rect(0,0,350,350),z:600}])]);
  assert.equal(build(source).elements.length,0);
  const manual=build(source,{roles:{'0':'column'}});
  assert.equal(manual.elements[0].kind,'column');
  assert.equal(manual.model.layers[0].profiles[0].z,600);
  assert.ok(Math.abs(manual.elements[0].widthM-.35)<1e-8);
  const native=drawing([layer('Columns',[{...rect(0,0,350,350,2800),z:700}])]);
  const result=build(native,{storeyHeightMm:4500});
  assert.ok(Math.abs(result.elements[0].heightM-2.8)<1e-8);
  assert.equal(result.model.layers[0].profiles[0].z,700);
});

test('separate projections are selectable and the initial choice favours the view with plan furnishings', () => {
  const source=drawing([layer('Walls',[rect(0,0,6000,4000),rect(25000,0,7000,4000)]),layer('Chairs / Furniture',[rect(27000,1000,500,500)])]);
  const initial=build(source), other=build(source,{region:'view-1'}), all=build(source,{region:'all'});
  assert.equal(initial.regions.length,2);
  assert.equal(initial.activeRegion,'view-2');
  assert.equal(initial.elements.reduce((s,e)=>s+e.lengthM,0),22);
  assert.equal(other.elements.reduce((s,e)=>s+e.lengthM,0),20);
  assert.equal(all.elements.length,8);
});

test('a native triangular surface is preserved with surface area and unknown volume', () => {
  const triangles=[[[0,0,0],[3000,0,0],[3000,0,4000]]];
  const source=drawing([layer('Mesh',[],[],triangles)]);
  const result=build(source);
  assert.deepEqual(result.model.layers[0].triangles,triangles);
  assert.equal(result.elements[0].areaM2,6);
  assert.equal(result.elements[0].volumeM3,null);
});

test('repeated storeys and a top slab use the selected footprint and update all measured quantities', () => {
  const source = drawing([layer('Walls',[rect(0,0,6000,200)]),layer('Slab',[rect(0,0,6000,4000)])]);
  const model = build(source,{repeatStoreys:2,includeRoofSlab:true});
  assert.deepEqual(model.model.layers.find(l=>l.name==='Walls').profiles.map(p=>p.z),[0,3000]);
  assert.deepEqual(model.model.layers.find(l=>l.name==='Slab').profiles.map(p=>p.z),[-150,2850,5850]);
  assert.equal(model.elements.filter(e=>e.kind==='slab').length,3);
  assert.equal(new Set(model.elements.map(e=>e.id)).size,5);
  assert.equal(build(source).elements.length,2);
});

test('budget area uses net slab geometry per built storey and keeps the optional roof structural only', () => {
  const slab = {...rect(0,0,10000,8000), holes:[rect(2000,2000,1000,1000).outer]};
  const source = drawing([layer('Floor slabs',[slab]),layer('Walls',[rect(0,0,10000,200)])]);
  const result = build(source,{repeatStoreys:2,includeRoofSlab:true});
  const geometry = result.budgetGeometry;
  assert.equal(geometry.floorArea,158);
  assert.equal(geometry.occupiedStoreys,2);
  assert.equal(geometry.footprint,79);
  assert.equal(geometry.wallFaceArea,60);
  assert.equal(geometry.storeyHeight,3);
  assert.equal(geometry.wallThickness,0.2);
  assert.equal(geometry.slabThickness,0.15);
  assert.equal(result.elements.filter(e=>e.isRoof).length,1);
  assert.match(geometry.areaBasis,/slab contours/);
  assert.deepEqual(build(source,{mmPerUnit:2}).budgetGeometry.floorArea,316);
});

test('estimated floor envelopes use each occupied drawing region and reject detail strips', () => {
  const walls = layer('Walls',[rect(0,0,6000,4000),rect(25000,0,7000,4000)]);
  const source = drawing([walls,layer('Floor',[rect(1000,500,2110,20)])]);
  const a = build(source,{region:'view-1'}).budgetGeometry;
  const b = build(source,{region:'view-2'}).budgetGeometry;
  const both = build(source,{region:'all'}).budgetGeometry;
  assert.ok(a.floorArea >= 24 && a.floorArea < 28);
  assert.ok(b.floorArea >= 28 && b.floorArea < 32);
  assert.equal(both.floorArea,a.floorArea+b.floorArea);
  assert.equal(both.occupiedStoreys,1);
  assert.equal(both.footprint,both.floorArea);
  assert.match(a.areaBasis,/Estimated outer/);
  assert.equal(build(source,{region:'view-1',repeatStoreys:3}).budgetGeometry.floorArea,3*a.floorArea);
});

test('actual native elevations and explicit roof roles control the occupied floor estimate', () => {
  const base = rect(0,0,9000,6000,150);
  const top = {...rect(0,0,8000,6000,150),z:3000};
  const roof = {...top,z:6000};
  const result = build(drawing([layer('Floor',[base,top]),layer('RoofSlab',[roof])]),{repeatStoreys:5});
  assert.equal(result.budgetGeometry.floorArea,102);
  assert.equal(result.budgetGeometry.occupiedStoreys,2);
  assert.equal(result.budgetGeometry.footprint,54);
  assert.equal(result.elements.filter(e=>e.isRoof).length,1);
  const onlyRoof = build(drawing([layer('roof slab',[roof])]));
  assert.equal(onlyRoof.budgetGeometry.floorArea,null);
  assert.equal(onlyRoof.budgetGeometry.occupiedStoreys,0);
});

test('unresolved meshes, isolated walls and single columns do not seed a whole-house allowance', () => {
  for (const input of [
    layer('Wall',[],[[[0,0,0],[10000,0,0]]]),
    layer('Column',[rect(0,0,350,350)]),
    layer('Floor',[rect(0,0,2110,20)]),
    layer('mesh',[],[],[[[0,0,0],[2000,0,0],[0,3000,0]]]),
  ]) {
    const {budgetGeometry} = build(drawing([input]));
    assert.equal(budgetGeometry.floorArea,null);
    assert.equal(budgetGeometry.footprint,null);
  }
});

test('coincident slab contours count once per solid for each modeled floor and roof', () => {
  const outline = rect(0,0,10000,8000);
  const copy = {...outline,outer:[outline.outer[1],outline.outer[0],outline.outer[3],outline.outer[2],outline.outer[1]]};
  const source = drawing([layer('Floor slabs',[outline]), layer('SLAB - duplicate',[copy])]);
  const model = build(source,{repeatStoreys:2,includeRoofSlab:true});
  assert.equal(model.budgetGeometry.floorArea,160);
  assert.equal(model.elements.length,6);
  assert.equal(model.model.layers.reduce((n,l)=>n+l.profiles.length,0),6);
  const solids = model.elements.filter(el=>!el.duplicateSlab);
  assert.equal(solids.filter(el=>el.isRoof).length,1);
  assert.equal(solids.filter(el=>!el.isRoof).length,2);
  assert.equal(solids.reduce((n,el)=>n+el.volumeM3,0),36);
});

test('slab coincidence checks openings and both vertical limits', () => {
  const solid = rect(0,0,4000,3000,150);
  const source = drawing([layer('Slabs',[solid, {...solid,z:150,thickness:-150}, {...solid,thickness:250},
    {...solid,holes:[rect(500,500,500,500).outer]}, {...solid,z:3000}])]);
  const parts = build(source).elements;
  assert.deepEqual(parts.map(el=>Boolean(el.duplicateSlab)),[false,true,false,false,false]);
});
