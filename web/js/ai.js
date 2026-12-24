import { WALL_RUBBER } from './game.js';

const cosd = deg => Math.cos(deg * Math.PI / 180);
const sind = deg => Math.sin(deg * Math.PI / 180);
const atand = ratio => Math.atan(ratio) * 180 / Math.PI;

function randInt(low, high, rng) {
  return Math.floor(rng() * (high - low + 1)) + low;
}

function selectWeapon(state, tank, speed) {
  if (speed < 20) return 0;
  let weapon = state.weapons.length - 1;
  while (tank.inventory[weapon] <= 0) weapon -= 1;
  return weapon;
}

export function penguinTurn(state, tank) {
  const ground = state.terrain;
  const x2 = tank.x;
  const y2 = tank.y;
  let target = null;
  let distance = 1000;
  for (const t of state.tanks) {
    if (t !== tank && !t.dead && Math.abs(t.x - x2) < distance) {
      distance = Math.abs(t.x - x2);
      target = t;
    }
  }
  const x1 = target.x;
  const y1 = target.y;
  let lowTheta;
  let direction;
  if (x1 - x2 < 0) {
    if (ground[x2 - 51] - y2 > ground[x1 + 51] - y1) {
      lowTheta = Math.round(atand((ground[x2 - 51] - y2) / 50));
    } else {
      lowTheta = Math.round(atand((ground[x1 + 51] - y1) / 50));
    }
    direction = -1;
  } else {
    if (ground[x2 + 51] - y2 > ground[x1 - 51] - y1) {
      lowTheta = Math.round(atand((ground[x2 + 51] - y2) / 50));
    } else {
      lowTheta = Math.round(atand((ground[x1 - 51] - y1) / 50));
    }
    direction = 1;
  }
  if (lowTheta < 30) lowTheta = 30;
  else if (lowTheta > 50 && state.wall === WALL_RUBBER) lowTheta = 50;
  else if (lowTheta > 70) lowTheta = 70;
  const theta = randInt(lowTheta, 75, state.rng);
  const cosTheta = cosd(theta);
  const sinTheta = sind(theta);
  const dx = x1 - x2;
  const angleTerm = (y1 - (y2 + sinTheta * 30)) + (dx + cosTheta * 30) * direction * sinTheta / cosTheta;
  const denominator = ((2 * cosTheta ** 2 * angleTerm) ** 2) ** 0.25;
  let speed;
  if (denominator === 0) {
    speed = tank.health * 10;
  } else {
    speed = Math.abs(Math.round(dx / denominator));
  }
  if (speed > tank.health * 10) speed = tank.health * 10;
  tank.weapon = selectWeapon(state, tank, speed);
  tank.xv = Math.round(speed * cosTheta) * direction;
  tank.yv = Math.round(speed * sinTheta);
}

export function msKuzTurn(state, tank) {
  let left = 0;
  let right = 0;
  for (const t of state.tanks) {
    if (t.dead) continue;
    if (t.x < tank.x) left += 1;
    else if (t.x > tank.x) right += 1;
  }
  let shootLeft;
  if (right > left || (tank.x >= 350 && left === right)) {
    shootLeft = false;
  } else {
    shootLeft = true;
  }
  let maxSpeed = 10;
  let minSpeed = 25;
  for (const t of state.tanks) {
    if (t.dead) continue;
    if ((t.x > tank.x && !shootLeft) || (t.x < tank.x && shootLeft)) {
      const root = Math.round(Math.sqrt(Math.abs(t.x - tank.x)));
      maxSpeed = Math.max(maxSpeed, root + 2);
      minSpeed = Math.min(minSpeed, root - 2);
    }
  }
  if (minSpeed > maxSpeed) [minSpeed, maxSpeed] = [maxSpeed, minSpeed];
  const theta = randInt(30, 60, state.rng);
  let speed = randInt(minSpeed, maxSpeed, state.rng);
  if (speed > tank.health * 10) speed = tank.health * 10;
  tank.weapon = selectWeapon(state, tank, speed);
  tank.xv = Math.round(cosd(theta) * speed);
  tank.yv = Math.round(sind(theta) * speed);
  if (shootLeft) tank.xv = -tank.xv;
}

export function asinusTurn(state, tank) {
  const targets = state.tanks.filter(t => t !== tank && !t.dead);
  const target = targets[Math.floor(state.rng() * targets.length)];
  const theta = randInt(0, 75, state.rng);
  let speed = randInt(10, 30, state.rng);
  if (speed > tank.health * 10) speed = tank.health * 10;
  tank.weapon = selectWeapon(state, tank, speed);
  tank.xv = Math.round(cosd(theta) * speed);
  tank.yv = Math.round(sind(theta) * speed);
  if (target.x - tank.x < 0) tank.xv = -tank.xv;
}
