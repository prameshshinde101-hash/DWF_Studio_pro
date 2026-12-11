import test from 'node:test';
import assert from 'node:assert/strict';
import { constructionSchedule } from '../src/building/constructionSchedule.ts';
import { constructionBudget } from '../src/building/constructionBudget.ts';

function budgetFor(storeys = 1, inputs = {}) {
  const budgetGeometry = {
    occupiedStoreys: storeys, floorArea: 160 * storeys, footprint: 160, storeyHeight: 3,
    slabThickness: 0.15, wallThickness: 0.2, wallFaceArea: 450 * storeys,
    areaBasis: 'Test plan',
  };
  return constructionBudget({budgetGeometry, elements: []}, inputs);
}

test('an uploaded drawing has nine phases with coherent calendar ranges, staffing and handover', () => {
  const budget = budgetFor();
  for (const mode of ['standard', 'fast', 'monsoon']) {
    const schedule = constructionSchedule(budget, 1, mode);
    assert.deepEqual(schedule.phases.map(p => p.id), [1,2,3,4,5,6,7,8,9]);
    assert.equal(schedule.phases[0].startDay, 1);
    assert.equal(schedule.totalDays, schedule.phases.at(-1).endDay);
    assert.equal(schedule.totalDays, schedule.criticalPathDays);
    assert.ok(schedule.phases.at(-1).critical);
    const staff = new Map();
    for (const p of schedule.phases) {
      assert.equal(p.duration, p.endDay - p.startDay + 1);
      assert.ok(p.workDays + p.holdDays + p.weatherDays <= p.duration);
      assert.equal(p.critical, p.floatDays === 0);
      assert.ok(p.tasks.length && p.inspection && p.basis && p.crew);
      // For one storey, each phase has a single productive interval, then its holds.
      let shifts = 0;
      for (let d = p.startDay; shifts < p.workDays; d++) {
        if (d % 7 === 0) continue;
        staff.set(d, (staff.get(d) || 0) + p.workers);
        shifts++;
        assert.ok(d <= p.endDay - p.holdDays - p.weatherDays);
      }
    }
    assert.equal(schedule.peakWorkers, Math.max(...staff.values()));
    assert.equal(schedule.personDays, Array.from(staff.values()).reduce((a,b) => a+b, 0));
  }
});

test('scenarios retain curing holds and schedule parallel crews only in released work zones', () => {
  const budget = budgetFor();
  const normal = constructionSchedule(budget, 1);
  const fast = constructionSchedule(budget, 1, 'fast');
  const wet = constructionSchedule(budget, 1, 'monsoon');
  assert.ok(fast.totalDays < normal.totalDays && normal.totalDays < wet.totalDays);
  assert.deepEqual(fast.phases.map(p => p.holdDays), wet.phases.map(p => p.holdDays));
  assert.ok(wet.phases.some(p => p.weatherDays > 0));
  for (const p of normal.phases.slice(1)) assert.ok(p.startDay > normal.phases[p.id - 2].endDay);
  const [walls, services, plaster] = fast.phases.slice(4,7);
  assert.ok(services.startDay > walls.startDay && services.startDay <= walls.endDay);
  assert.ok(plaster.startDay > Math.max(walls.endDay, services.endDay));
});

test('quantities, actual storeys, crew size and phase productivity update duration independently of prices', () => {
  const first = constructionSchedule(budgetFor(), 1);
  const two = constructionSchedule(budgetFor(2), 2);
  assert.ok(two.totalDays > first.totalDays);
  assert.equal(two.phases[1].workDays, first.phases[1].workDays);
  assert.match(two.phases[3].title, /Upper/);
  assert.match(first.phases[3].title, /Roof/);
  const changed = constructionSchedule(budgetFor(1, {quantities:{masonry:360}}), 1);
  assert.ok(changed.phases[4].workDays > first.phases[4].workDays);
  assert.ok(constructionSchedule(budgetFor(), 1, 'standard', 2).totalDays < first.totalDays);
  const recalibrated = constructionSchedule(budgetFor(), 1, 'standard', 1, {5:50});
  assert.ok(recalibrated.totalDays > first.totalDays);
  assert.deepEqual(constructionSchedule(budgetFor(1, {rates:{masonry:1}}), 1), first);
});

test('unmeasured drawings have no promised handover and zero work is excluded', () => {
  const budget = budgetFor();
  assert.equal(constructionSchedule({...budget, floorArea:null}, 1).totalDays, null);
  const partial = budgetFor();
  partial.categories[1].items[0].quantity = null;
  assert.deepEqual(constructionSchedule(partial, 1).phases, []);
  const omitted = constructionSchedule(budgetFor(1, {quantities:{door:0,window:0,tiling:0}}), 1);
  assert.ok(omitted.totalDays > 0);
  assert.ok(!omitted.phases.some(p => p.id === 8));
  for (const c of budget.categories) for (const item of c.items) item.quantity = 0;
  assert.equal(constructionSchedule(budget, 1).totalDays, null);
});
