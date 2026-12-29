import { test } from 'node:test';
import assert from 'node:assert/strict';

import { generateTerrain, carveTerrain } from '../js/terrain.js';
import {
  WALL_NORMAL, WALL_WRAP,
  createTank, placeTanks, initialAim, velocityFromAim, adjustAim,
  startProjectile, stepProjectile, checkDirectHit, applyExplosionRing, settleTanks, shouldEndRound,
} from '../js/game.js';

function seededRng(seed = 42) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

function flatTerrain(height = 100) {
  return new Array(702).fill(height);
}

test('terrain generation respects ranges and block continuity', () => {
  const h = generateTerrain(seededRng());
  assert.equal(h[0], 0);
  assert.equal(h[701], 0);
  for (let x = 1; x <= 700; x++) {
    assert.ok(h[x] >= 1 && h[x] <= 300, `height range at ${x}`);
  }
  for (let b = 1; b < 7; b++) {
    assert.ok(Math.abs(h[b * 100 + 1] - h[b * 100]) <= 150, `block diff at ${b}`);
  }
});

test('carveTerrain reduces heights and floors at 1', () => {
  const h = flatTerrain();
  carveTerrain(h, 350, 100, 50);
  assert.equal(h[350], 50);
  carveTerrain(h, 350, 1, 50);
  assert.ok(Math.min(...h) >= 1);
});

test('carveTerrain wrap affects the opposite edge', () => {
  const h = flatTerrain();
  carveTerrain(h, 1, 100, 50);
  assert.equal(h[700], 100);
  carveTerrain(h, 1, 100, 50, true);
  assert.ok(h[700] < 100);
});

test('placeTanks puts tanks on distinct blocks on the ground', () => {
  const terrain = generateTerrain(seededRng());
  const tanks = placeTanks(terrain, 2, seededRng(7));
  assert.equal(tanks.length, 2);
  assert.notEqual(tanks[0].x, tanks[1].x);
  for (const t of tanks) {
    assert.equal(t.y, terrain[t.x] + 1);
    assert.equal(t.health, 5);
  }
});

test('initialAim and velocityFromAim round-trip', () => {
  const tank = createTank(100, 101, 0, 'Player 1');
  assert.deepEqual(initialAim(tank), { theta: 90, speed: 20 });
  const v = velocityFromAim(90, 20);
  assert.ok(Math.abs(v.xv) < 1e-9);
  assert.ok(Math.abs(v.yv - 20) < 1e-9);
  tank.xv = 10;
  tank.yv = 0;
  assert.deepEqual(initialAim(tank), { theta: 0, speed: 10 });
});

test('adjustAim clamps speed and wraps angle', () => {
  let aim = { theta: 90, speed: 50 };
  aim = adjustAim(aim, 'up', 50);
  assert.equal(aim.speed, 50);
  aim = adjustAim(aim, 'coarseDown', 50);
  assert.equal(aim.speed, 45);
  aim = { theta: 180, speed: 20 };
  aim = adjustAim(aim, 'left', 50);
  assert.equal(aim.theta, 0);
  aim = adjustAim(aim, 'right', 50);
  assert.equal(aim.theta, 180);
  aim = { theta: 175, speed: 20 };
  aim = adjustAim(aim, 'coarseLeft', 50);
  assert.equal(aim.theta, 0);
});

test('startProjectile offsets 30 pixels along velocity', () => {
  const tank = createTank(100, 101, 0, 'Player 1');
  tank.xv = 10;
  tank.yv = 0;
  const p = startProjectile(tank);
  assert.equal(p.x, 130);
  assert.equal(p.y, 101);
  const vertical = createTank(100, 101, 0, 'Player 1');
  const pv = startProjectile(vertical);
  assert.equal(pv.x, 100);
  assert.equal(pv.y, 131);
});

test('stepProjectile applies gravity and detects ground', () => {
  const terrain = flatTerrain();
  let p = { x: 130, y: 101, xv: 10, yv: 0 };
  p = stepProjectile(p, terrain, WALL_NORMAL);
  assert.equal(p.x, 140);
  assert.equal(p.y, 100);
  assert.equal(p.yv, -1);
  assert.equal(p.groundHit, false);
  p = stepProjectile(p, terrain, WALL_NORMAL);
  assert.equal(p.groundHit, true);
  assert.equal(p.x, 140);
});

test('stepProjectile handles out-of-bounds and wrap walls', () => {
  const terrain = flatTerrain(1);
  let p = { x: 695, y: 400, xv: 10, yv: 0 };
  p = stepProjectile(p, terrain, WALL_NORMAL);
  assert.equal(p.out, false);
  p = stepProjectile(p, terrain, WALL_NORMAL);
  assert.equal(p.out, true);
  p = { x: 705, y: 400, xv: 10, yv: 0 };
  p = stepProjectile(p, terrain, WALL_WRAP);
  assert.equal(p.out, false);
  assert.equal(p.x, 11);
});

test('checkDirectHit detects a tank within range', () => {
  const tank = createTank(160, 101, 1, 'Player 2');
  const tanks = [createTank(100, 101, 0, 'Player 1'), tank];
  const hit = checkDirectHit({ x: 140, y: 100 }, tanks);
  assert.equal(hit, tank);
  assert.equal(checkDirectHit({ x: 400, y: 400 }, tanks), null);
});

test('applyExplosionRing damages only tanks in range', () => {
  const near = createTank(160, 101, 1, 'Near');
  const far = createTank(600, 101, 2, 'Far');
  const tanks = [near, far];
  applyExplosionRing(tanks, 140, 100, 10);
  assert.equal(near.health, 4);
  assert.equal(far.health, 5);
  near.dead = true;
  applyExplosionRing(tanks, 160, 101, 10);
  assert.equal(near.health, 4);
});

test('settleTanks applies falling damage and deaths', () => {
  const terrain = flatTerrain();
  const faller = createTank(400, 200, 1, 'Faller');
  const tanks = [createTank(100, 101, 0, 'Shooter'), faller];
  const events = settleTanks(terrain, tanks);
  assert.equal(faller.y, 101);
  assert.equal(faller.health, 1);
  assert.equal(events.filter(e => e.type === 'fall').length, 1);
  faller.y = 200;
  faller.health = 1;
  const events2 = settleTanks(terrain, tanks);
  assert.equal(faller.dead, true);
  assert.ok(events2.some(e => e.type === 'death' && e.tank === faller));
});

test('aim angle and speed are restored exactly from float velocities', () => {
  const tank = createTank(100, 101, 0, 'Player 1');
  for (const theta of [15, 30, 45, 60, 75, 120, 135]) {
    for (const speed of [10, 15, 20, 33]) {
      const v = velocityFromAim(theta, speed);
      tank.xv = v.xv;
      tank.yv = v.yv;
      const aim = initialAim(tank);
      assert.equal(aim.theta, theta, `theta ${theta} at speed ${speed}`);
      assert.equal(aim.speed, speed, `speed ${speed} at theta ${theta}`);
    }
  }
});

test('startProjectile rounds float velocities to integers', () => {
  const tank = createTank(100, 101, 0, 'Player 1');
  const v = velocityFromAim(45, 15);
  tank.xv = v.xv;
  tank.yv = v.yv;
  const p = startProjectile(tank);
  assert.ok(Number.isInteger(p.xv));
  assert.ok(Number.isInteger(p.yv));
  assert.equal(p.xv, Math.round(v.xv));
  assert.equal(p.yv, Math.round(v.yv));
});

test('shouldEndRound honors elimination and the turn limit', () => {
  assert.equal(shouldEndRound(1, 10, 100), true);
  assert.equal(shouldEndRound(2, 99, 100), false);
  assert.equal(shouldEndRound(2, 100, 100), true);
  assert.equal(shouldEndRound(0, 100, 100), true);
});
