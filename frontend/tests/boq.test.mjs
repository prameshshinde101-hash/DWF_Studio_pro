import test from 'node:test';
import assert from 'node:assert/strict';
import { constructionBudget, editMaterialRate, editPackageRate, hasMaterialRateOverride } from '../src/building/constructionBudget.ts';
import { defaultBuildingSettings, reconstructBuilding } from '../src/building/reconstruct.ts';

function floorPlan(width = 9800, depth = 8700, storeys = 1) {
  const layers = width && depth ? [{
    name:'Floor slab', lines:[], triangles:[],
    profiles:[{outer:[[0,0],[width,0],[width,depth],[0,depth]], holes:[], z:0, thickness:150}],
  }] : [];
  const drawing = {layers, mmPerUnit:1, detectedUnit:'mm', warnings:[]};
  return reconstructBuilding(drawing, {...defaultBuildingSettings(drawing), repeatStoreys:storeys});
}

const byMaterial = budget => Object.fromEntries(budget.materials.map(row => [row.key, row]));
const byPackage = budget => Object.fromEntries(budget.categories.flatMap(group => group.items.map(row => [row.key, row])));

const packages = [
  ['concrete','steel','formwork','foundation'],
  ['masonry'],
  ['tiling'],
  ['door','window'],
  ['plumbing','electrical'],
  ['plaster','paint','membrane'],
];

function checkAmounts(budget) {
  const materials = byMaterial(budget);
  assert.equal(Object.keys(materials).length, packages.flat().length);
  assert.deepEqual(Object.keys(materials).sort(), packages.flat().sort());
  for (const row of budget.materials) {
    assert.ok(row.basis && row.category && row.unit);
    assert.equal(row.amount, row.quantity === null ? null : Math.round(row.quantity * row.rate));
  }
  const direct = budget.categories.slice(0, -1);
  for (const [index, group] of direct.entries()) {
    assert.equal(group.amount, packages[index].reduce((sum, key) => sum + materials[key].amount, 0));
    assert.equal(group.amount, group.items.reduce((sum, item) => sum + item.amount, 0));
  }
  assert.equal(budget.subtotal, budget.materials.reduce((sum, row) => sum + row.amount, 0));
  assert.equal(budget.contingency, Math.round(budget.subtotal * 0.05));
  assert.equal(budget.categories.at(-1).amount, budget.contingency);
  assert.equal(budget.total, budget.subtotal + budget.contingency);
}

test('BOQ derives concrete, steel, paint and waterproofing from the active drawing and storeys', () => {
  const one = constructionBudget(floorPlan());
  const two = constructionBudget(floorPlan(9800,8700,2));
  for (const budget of [one, two]) {
    const items = byPackage(budget), materials = byMaterial(budget);
    const volume = ['floorSlab','roofSlab','column','beam'].reduce((sum, key) => sum + items[key].quantity, 0);
    assert.ok(Math.abs(materials.concrete.quantity - volume) < 1e-8);
    assert.equal(materials.formwork.quantity, materials.concrete.quantity);
    assert.ok(Math.abs(materials.steel.quantity - volume * 85) < 1e-7);
    assert.equal(materials.paint.quantity, items.finish.quantity * 0.25);
    assert.ok(Math.abs(materials.membrane.quantity - 85.26) < 1e-8);
    checkAmounts(budget);
  }
  assert.ok(byMaterial(two).concrete.quantity > byMaterial(one).concrete.quantity);
  assert.equal(byMaterial(two).tiling.quantity, 2 * byMaterial(one).tiling.quantity);
  assert.equal(byMaterial(two).foundation.quantity, byMaterial(one).foundation.quantity);
});

test('material rate edits reprice the category, cleared input restores it, zero remains explicit', () => {
  const building = floorPlan();
  const original = constructionBudget(building);
  const edited = editMaterialRate({}, 'steel', 0);
  const freeSteel = constructionBudget(building, edited);
  assert.equal(hasMaterialRateOverride(edited, 'steel'), true);
  assert.equal(byMaterial(freeSteel).steel.rate, 0);
  assert.equal(byMaterial(freeSteel).steel.amount, 0);
  assert.equal(freeSteel.subtotal, original.subtotal - byMaterial(original).steel.amount);
  checkAmounts(freeSteel);
  const restored = editMaterialRate(edited, 'steel', undefined);
  assert.equal(hasMaterialRateOverride(restored, 'steel'), false);
  assert.deepEqual(constructionBudget(building, restored), original);
});

test('existing package rates and quantities remain represented in the live material BOQ', () => {
  const building = floorPlan();
  const inputs = {rates:{masonry:53.39,floorSlab:10000}, quantities:{masonry:0.04,roofSlab:3.75}};
  const legacy = constructionBudget(building, inputs);
  assert.equal(byMaterial(legacy).masonry.rate, 53.39);
  assert.equal(byMaterial(legacy).masonry.quantity, 0.04);
  assert.equal(byPackage(legacy).floorSlab.rate, 10000);
  assert.ok(Math.abs(byMaterial(legacy).concrete.quantity -
    ['floorSlab','roofSlab','beam','column'].reduce((sum,k) => sum + byPackage(legacy)[k].quantity,0)) < 1e-8);
  checkAmounts(legacy);
  const changed = constructionBudget(building, editPackageRate(inputs, 'masonry', 0));
  assert.equal(byMaterial(changed).masonry.rate, 0);
  assert.equal(changed.categories[1].amount,0);
  checkAmounts(changed);
});

test('fractional drawing quantities and fractional rates reconcile to whole INR on both tabs', () => {
  const building = floorPlan(6147,3857);
  const inputs = {quantities:{floorSlab:0.0023,roofSlab:0.123,beam:0.0067,column:0.0012,finish:2.381}};
  const edited = editMaterialRate(editMaterialRate(inputs,'steel',2.513),'paint',33.09);
  checkAmounts(constructionBudget(building, edited));
});

test('unavailable dimensions stay unavailable and a valid zero input produces zero', () => {
  const empty = constructionBudget(floorPlan(0,0));
  assert.equal(byMaterial(empty).tiling.quantity,null);
  assert.equal(byMaterial(empty).tiling.amount,null);
  assert.equal(empty.total,null);
  const manual = constructionBudget(floorPlan(0,0), {floorArea:120, quantities:{masonry:0}});
  assert.ok(manual.total > 0);
  assert.equal(byMaterial(manual).masonry.amount,0);
  assert.equal(byMaterial(manual).masonry.quantity,0);
  checkAmounts(manual);
});
