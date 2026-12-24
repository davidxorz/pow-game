import { test } from 'node:test';
import assert from 'node:assert/strict';

import { setupPlayers, createTank, WALL_NORMAL } from '../js/game.js';
import { penguinTurn, msKuzTurn, asinusTurn } from '../js/ai.js';

const weapons = [
  { name: 'RPG-7', blast: 1, cost: 0, radius: 10 },
  { name: 'Howitzer Shell', blast: 2, cost: 2, radius: 20 },
  { name: 'V2 Rocket', blast: 3, cost: 5, radius: 30 },
  { name: 'Cruise Missile', blast: 5, cost: 10, radius: 50 },
  { name: 'Atomic Bomb', blast: 10, cost: 25, radius: 100 },
  { name: 'Hydrogen Bomb', blast: 16, cost: 45, radius: 160 },
];

function seededRng(seed = 7) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

function flatTerrain(height = 100) {
  return new Array(702).fill(height);
}

function makeState(tanks) {
  return { tanks, terrain: flatTerrain(), weapons, wall: WALL_NORMAL, rng: seededRng() };
}

test('setupPlayers creates human and named AI tanks', () => {
  const tanks = setupPlayers(flatTerrain(), 1, [1, 2, 3], seededRng());
  assert.equal(tanks.length, 4);
  assert.equal(tanks[0].name, 'Player 1');
  assert.equal(tanks[0].aiLevel, 0);
  assert.deepEqual(tanks.slice(1).map(t => t.name), ['Penguinis1', 'Ms. Kuz2', 'Asinus3']);
  assert.deepEqual(tanks.slice(1).map(t => t.aiLevel), [1, 2, 3]);
});

test('penguinTurn shoots toward target on the right', () => {
  const human = createTank(600, 101, 0, 'Player 1');
  const penguin = createTank(100, 101, 1, 'Penguinis1');
  penguin.aiLevel = 1;
  const state = makeState([human, penguin]);
  penguinTurn(state, penguin);
  assert.ok(penguin.xv > 0);
  assert.ok(penguin.yv > 0);
  assert.ok(Math.hypot(penguin.xv, penguin.yv) <= penguin.health * 10 + 1.5);
  assert.equal(penguin.weapon, 0);
});

test('penguinTurn shoots toward target on the left', () => {
  const human = createTank(100, 101, 0, 'Player 1');
  const penguin = createTank(600, 101, 1, 'Penguinis1');
  const state = makeState([human, penguin]);
  penguinTurn(state, penguin);
  assert.ok(penguin.xv < 0);
  assert.ok(penguin.yv > 0);
});

test('msKuzTurn shoots toward the majority side', () => {
  const human = createTank(600, 101, 0, 'Player 1');
  const kuz = createTank(100, 101, 1, 'Ms. Kuz2');
  const state = makeState([human, kuz]);
  msKuzTurn(state, kuz);
  assert.ok(kuz.xv > 0);
  assert.ok(kuz.yv > 0);
  assert.ok(Math.hypot(kuz.xv, kuz.yv) <= 50);
});

test('asinusTurn fires randomly toward the target', () => {
  const human = createTank(600, 101, 0, 'Player 1');
  const asinus = createTank(100, 101, 1, 'Asinus3');
  const state = makeState([human, asinus]);
  asinusTurn(state, asinus);
  assert.ok(asinus.xv > 0);
  assert.ok(asinus.yv >= 0);
  assert.ok(Math.hypot(asinus.xv, asinus.yv) <= 31);
});
