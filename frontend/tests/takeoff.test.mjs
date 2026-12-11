import test from 'node:test';
import assert from 'node:assert/strict';
import { takeoff } from '../src/building/takeoff.ts';
import { constructionBudget } from '../src/building/constructionBudget.ts';
import { defaultBuildingSettings, reconstructBuilding } from '../src/building/reconstruct.ts';

const wall = {
  id: 'wall-1', kind: 'wall', layer: 'A-WALL',
  lengthM: 10, widthM: 0.2, heightM: 3, areaM2: 2, volumeM3: 6, basis: 'CAD contour and entered height',
};

test('takeoff changes with the selected geometry and keeps unmeasured components visible', () => {
  const [a] = takeoff([wall], {wall:100}, {wall:2}, 1);
  const [b] = takeoff([{...wall, volumeM3:3}, {...wall,id:'wall-2',volumeM3:null}], {wall:100}, {wall:2}, 1);
  assert.deepEqual([a.quantity,a.cost,a.days], [6,600,3]);
  assert.deepEqual([b.quantity,b.cost,b.days,b.count,b.measured], [3,300,2,2,1]);
});

test('manual rates, crew sizes and native surface exclusions apply to the report data', () => {
  const surface = {...wall, kind:'surface', id:'native-surface',volumeM3:null,areaM2:12};
  const [walls,faces] = takeoff([wall, surface], {wall:0}, {wall:2}, 2);
  assert.equal(walls.cost,null);
  assert.equal(walls.days,2);
  assert.deepEqual([faces.quantity,faces.unit,faces.cost,faces.days], [12,'m²',null,null]);
  assert.deepEqual(takeoff([], {}, {}, 1), []);
});

function rectangleLayer(name, width, depth, z = 0, thickness = null) {
  return {
    name, lines: [], triangles: [],
    profiles: [{outer: [[0,0], [width,0], [width,depth], [0,depth]], holes: [], z, thickness}],
  };
}

function build(layers, settings = {}) {
  const source = {layers, mmPerUnit: 1, detectedUnit: 'mm', warnings: []};
  return reconstructBuilding(source, {...defaultBuildingSettings(source), ...settings});
}

function budgetItem(budget, key) {
  return budget.categories.flatMap(category => category.items).find(item => item.key === key);
}

test('six work categories sum to the subtotal and contingency is added once, rounded to whole INR', () => {
  const budget = constructionBudget(build([rectangleLayer('Floor', 10000, 8000)]));
  assert.deepEqual(budget.categories.map(category => category.label), [
    'Civil & RCC Structure', 'Masonry & Blockwork', 'Flooring & Tiling', 'Doors & Windows',
    'MEP (Plumbing & Elec)', 'Paint & Plaster Finish', 'Contingencies (5%)',
  ]);
  let subtotal = 0;
  for (const category of budget.categories.slice(0, -1)) {
    const amount = category.items.reduce((sum, item) => sum + Math.round(item.quantity * item.rate), 0);
    assert.ok(amount > 0);
    assert.equal(category.amount, amount);
    subtotal += amount;
  }
  assert.equal(budget.subtotal, subtotal);
  assert.equal(budget.contingency, Math.round(subtotal * 0.05));
  assert.equal(budget.categories.at(-1).amount, budget.contingency);
  assert.equal(budget.total, subtotal + budget.contingency);
});

test('plan dimensions and repeated storeys change the allowance on its correct area basis', () => {
  const largePlan = [rectangleLayer('Floor', 10000, 8000)];
  const small = constructionBudget(build([rectangleLayer('Floor', 5000, 8000)]));
  const large = constructionBudget(build(largePlan));
  const twoFloors = constructionBudget(build(largePlan, {repeatStoreys: 2}));
  assert.deepEqual([small.floorArea, large.floorArea, twoFloors.floorArea], [40, 80, 160]);
  assert.deepEqual([small, large, twoFloors].map(b => budgetItem(b, 'tiling').quantity), [34, 68, 136]);
  assert.deepEqual([small, large, twoFloors].map(b => budgetItem(b, 'foundation').quantity), [40, 80, 80]);
  assert.deepEqual([small, large, twoFloors].map(b => budgetItem(b, 'roofSlab').quantity), [6, 12, 12]);
  assert.ok(small.total < large.total && large.total < twoFloors.total);
});

test('quantity and rate edits reprice the chosen lines, including explicit zero overrides', () => {
  const building = build([rectangleLayer('Floor', 10000, 8000)]);
  const original = constructionBudget(building);
  const edited = constructionBudget(building, {
    rates: {tiling: 2000, electrical: 0}, quantities: {plumbing: 12, foundation: 0},
  });
  assert.equal(budgetItem(edited, 'tiling').amount, 68 * 2000);
  assert.equal(budgetItem(edited, 'electrical').amount, 0);
  assert.equal(budgetItem(edited, 'plumbing').amount, 12 * budgetItem(original, 'plumbing').rate);
  assert.match(budgetItem(edited, 'plumbing').basis, /entered/i);
  assert.equal(budgetItem(edited, 'foundation').quantity, 0);
  assert.equal(budgetItem(edited, 'foundation').amount, 0);
  const changedItems = ['tiling', 'electrical', 'plumbing', 'foundation'];
  const change = changedItems.reduce((sum, key) =>
    sum + budgetItem(edited, key).amount - budgetItem(original, key).amount, 0);
  assert.equal(edited.subtotal, original.subtotal + change);
  assert.equal(edited.total, edited.subtotal + Math.round(edited.subtotal * 0.05));
  assert.deepEqual(constructionBudget(building), original);
});

test('empty drawings stay unpriced and an isolated measured component cannot price the whole project', () => {
  const empty = constructionBudget(build([]));
  assert.equal(empty.floorArea, null);
  assert.ok(empty.categories.every(category => category.amount === null));
  assert.deepEqual([empty.subtotal, empty.contingency, empty.total], [null, null, null]);
  const isolated = build([rectangleLayer('Columns', 300, 300)]);
  const partial = constructionBudget(isolated);
  assert.ok(budgetItem(partial, 'column').amount > 0);
  assert.equal(budgetItem(partial, 'tiling').quantity, null);
  assert.equal(partial.total, null);
  const entered = constructionBudget(isolated, {floorArea: 64});
  assert.match(entered.areaBasis, /entered/i);
  assert.equal(budgetItem(entered, 'plumbing').quantity, 64);
  assert.ok(entered.total > 0);
});

test('a measured roof covers only its own footprint and the allowance fills the uncovered area once', () => {
  const floor = rectangleLayer('Floor', 10000, 8000, 0, 150);
  const partialRoof = rectangleLayer('Roof slab', 5000, 4000, 3000, 300);
  const fullRoof = rectangleLayer('Roof slab', 10000, 8000, 3000, 300);
  const partial = constructionBudget(build([floor, partialRoof]));
  const full = constructionBudget(build([floor, fullRoof]));
  assert.equal(partial.floorArea, 80);
  assert.equal(budgetItem(partial, 'floorSlab').quantity, 80 * 0.15);
  assert.equal(budgetItem(partial, 'roofSlab').quantity, 20 * 0.30 + 60 * 0.15);
  assert.equal(budgetItem(full, 'roofSlab').quantity, 80 * 0.30);
});

test('coincident slab layers do not duplicate the priced slab volume', () => {
  const first = rectangleLayer('Floor slab', 10000, 8000, 0, 150);
  const copy = rectangleLayer('Slabs copy', 10000, 8000, 0, 150);
  const base = constructionBudget(build([first]));
  const duplicated = constructionBudget(build([first, copy]));
  assert.equal(budgetItem(duplicated,'floorSlab').quantity, budgetItem(base,'floorSlab').quantity);
  assert.equal(duplicated.total,base.total);
});
