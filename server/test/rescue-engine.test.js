import assert from 'node:assert/strict';
import test from 'node:test';

const enginePath = process.env.RESCUE_ENGINE_PATH ?? '../dist/modules/rescue/engine.js';
const { assessLots, resolveDailyDemand, valueRecovered, DAY_MS } = await import(enginePath);

const now = new Date('2026-01-10T00:00:00.000Z');
const inDays = (days) => new Date(now.getTime() + days * DAY_MS);
const lot = (id, quantity, days, unitValue = 1) => ({
  id,
  lotCode: id,
  quantity,
  expiresAt: inDays(days),
  unitValue,
});

test('a lot that normal demand clears is safe', () => {
  const [result] = assessLots([lot('A', 50, 10)], { now, dailyDemand: 10 });
  assert.equal(result.riskLevel, 'safe');
  assert.equal(result.atRiskUnits, 0);
  assert.equal(result.recommendation.action, 'none');
});

test('FEFO: the earlier lot absorbs demand first, the later lot inherits the shortfall', () => {
  // 40/day. Lot A (120, 2 days) sells 80. Lot B (300, 7 days) can only use
  // 280 - 80 = 200 of the remaining capacity, leaving 100 at risk.
  const results = assessLots([lot('B', 300, 7, 1.2), lot('A', 120, 2, 1.2)], {
    now,
    dailyDemand: 40,
  });
  assert.deepEqual(
    results.map((entry) => entry.id),
    ['A', 'B'],
  );
  const [a, b] = results;
  assert.equal(a.projectedSold, 80);
  assert.equal(a.atRiskUnits, 40);
  assert.equal(a.recommendation.action, 'donate', 'two days out is too late to mark down');
  assert.equal(b.projectedSold, 200);
  assert.equal(b.atRiskUnits, 100);
  assert.equal(b.valueAtRisk, 120);
  // uplift 100 / 280 = 35.7%; / 1.5 elasticity = 23.8% -> rounded up to 25%.
  assert.equal(b.recommendation.action, 'markdown');
  assert.equal(b.recommendation.discountPct, 25);
  assert.equal(b.riskLevel, 'watch');
});

test('a markdown deeper than the cap becomes a donation', () => {
  // 10/day, 1000 units, 10 days: 900 at risk, uplift 900% -> far over 50%.
  const [result] = assessLots([lot('A', 1000, 10)], { now, dailyDemand: 10 });
  assert.equal(result.atRiskUnits, 900);
  assert.equal(result.recommendation.action, 'donate');
  assert.equal(result.riskLevel, 'urgent');
});

test('no demand at all means donate rather than divide by zero', () => {
  const [result] = assessLots([lot('A', 10, 20)], { now, dailyDemand: 0 });
  assert.equal(result.atRiskUnits, 10);
  assert.equal(result.recommendation.action, 'donate');
});

test('expired lots are flagged for removal and do not consume demand', () => {
  const results = assessLots([lot('OLD', 30, -1), lot('NEW', 50, 5)], { now, dailyDemand: 10 });
  const old = results.find((entry) => entry.id === 'OLD');
  const fresh = results.find((entry) => entry.id === 'NEW');
  assert.equal(old.riskLevel, 'expired');
  assert.equal(old.recommendation.action, 'remove');
  assert.equal(fresh.projectedSold, 50);
  assert.equal(fresh.riskLevel, 'safe');
});

test('empty lots are ignored', () => {
  assert.deepEqual(assessLots([lot('A', 0, 3)], { now, dailyDemand: 5 }), []);
});

test('demand prefers recorded sales and labels estimates', () => {
  assert.deepEqual(resolveDailyDemand({ avgDailySales: 12, reorderPoint: 70, quantity: 10 }), {
    dailyDemand: 12,
    source: 'recorded',
  });
  assert.deepEqual(resolveDailyDemand({ avgDailySales: null, reorderPoint: 70, quantity: 10 }), {
    dailyDemand: 10,
    source: 'estimated',
  });
  assert.deepEqual(resolveDailyDemand({ quantity: 90 }), { dailyDemand: 3, source: 'estimated' });
});

test('recovered value per action', () => {
  assert.equal(valueRecovered('markdown', 100, 2, 25), 150);
  assert.equal(valueRecovered('donate', 10, 1.5), 15);
  assert.equal(valueRecovered('transfer', 4, 2.5), 10);
  assert.equal(valueRecovered('writeoff', 10, 3), 0);
});

test('countable stock is reported in whole units even a few seconds into the day', () => {
  const [result] = assessLots([lot('A', 70, 0.9999)], { now, dailyDemand: 60 });
  assert.equal(result.projectedSold, 60);
  assert.equal(result.atRiskUnits, 10);
  assert.match(result.recommendation.reason, /^10 units .* expires within a day,/);
});

test('fractional stock keeps its decimals', () => {
  const [result] = assessLots([lot('A', 10.5, 5)], { now, dailyDemand: 1 });
  assert.equal(result.atRiskUnits, 5.5);
});
