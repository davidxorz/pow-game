import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sortScores, applyWinnerBonus, applyRoundScoring, aiPurchase } from '../js/meta.js';
import { createTank } from '../js/game.js';

const weapons = [
  { name: 'RPG-7', blast: 1, cost: 0, radius: 10 },
  { name: 'Howitzer Shell', blast: 2, cost: 2, radius: 20 },
  { name: 'V2 Rocket', blast: 3, cost: 5, radius: 30 },
  { name: 'Cruise Missile', blast: 5, cost: 10, radius: 50 },
  { name: 'Atomic Bomb', blast: 10, cost: 25, radius: 100 },
  { name: 'Hydrogen Bomb', blast: 16, cost: 45, radius: 160 },
];

test('sortScores orders by points then wins', () => {
  const a = createTank(0, 0, 0, 'A');
  a.points = 10;
  const b = createTank(0, 0, 1, 'B');
  b.points = 30;
  b.wins = 1;
  const c = createTank(0, 0, 2, 'C');
  c.points = 30;
  c.wins = 2;
  assert.deepEqual(sortScores([a, b, c]).map(t => t.name), ['C', 'B', 'A']);
});

test('applyWinnerBonus credits win, points, and cash', () => {
  const t = createTank(0, 0, 0, 'W');
  applyWinnerBonus(t);
  assert.equal(t.wins, 1);
  assert.equal(t.points, 10);
  assert.equal(t.money, 10);
});

test('applyRoundScoring applies kills to points and money', () => {
  const a = createTank(0, 0, 0, 'A');
  const b = createTank(0, 0, 1, 'B');
  applyRoundScoring([a, b], [2, -1]);
  assert.equal(a.kills, 2);
  assert.equal(a.points, 10);
  assert.equal(a.money, 10);
  assert.equal(b.kills, -1);
  assert.equal(b.points, -5);
  assert.equal(b.money, -5);
});

test('aiPurchase buys most powerful affordable', () => {
  const t = createTank(0, 0, 0, 'AI');
  t.money = 50;
  aiPurchase(weapons, t, () => 0);
  assert.equal(t.inventory[5], 1);
  assert.equal(t.money, 5);
});

test('aiPurchase saves when the roll is high', () => {
  const t = createTank(0, 0, 0, 'AI');
  t.money = 50;
  aiPurchase(weapons, t, () => 0.99);
  assert.equal(t.money, 50);
  assert.equal(t.inventory[5], 0);
});
