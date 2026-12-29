export const WIDTH = 700;
export const HEIGHT = 450;
export const GRAVITY = 1;
export const TANK_RADIUS = 20;
export const GUN_LENGTH = 30;
export const DIRECT_HIT_DIST = 22;
export const WALL_NORMAL = 1;
export const WALL_WRAP = 2;
export const WALL_RUBBER = 3;

export const TANK_COLORS = [0xdc322f, 0x268bd2, 0x859900, 0xd33682, 0x2aa198, 0xcb4b16];
export const AI_NAMES = { 1: 'Penguinis', 2: 'Ms. Kuz', 3: 'Asinus' };

export function createTank(x, y, index, name) {
  return {
    x, y, xv: 0, yv: 20, health: 5, dead: false, weapon: 0, aiLevel: 0,
    wins: 0, kills: 0, points: 0, money: 0,
    inventory: [32767, 0, 0, 0, 0, 0], colorIndex: index, name,
  };
}

export function placeTanks(terrain, count, rng = Math.random) {
  const blocks = [1, 2, 3, 4, 5, 6, 7];
  for (let i = blocks.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
  }
  return blocks.slice(0, count).map((block, i) => {
    const x = block * 100 - 50;
    return createTank(x, terrain[x] + 1, i, `Player ${i + 1}`);
  });
}

export function setupPlayers(terrain, numHumans, aiLevels, rng = Math.random, playerNames = null) {
  const total = numHumans + aiLevels.length;
  const tanks = placeTanks(terrain, total, rng);
  return tanks.map((tank, i) => {
    if (i < numHumans) {
      tank.name = playerNames && playerNames[i] ? playerNames[i] : `Player ${i + 1}`;
      tank.aiLevel = 0;
    } else {
      const level = aiLevels[i - numHumans];
      tank.aiLevel = level;
      tank.name = `${AI_NAMES[level]}${i - numHumans + 1}`;
    }
    return tank;
  });
}

export function initialAim(tank) {
  const theta = ((Math.round(Math.atan2(tank.yv, tank.xv) * 180 / Math.PI) % 360) + 360) % 360;
  const speed = Math.min(Math.round(Math.hypot(tank.xv, tank.yv)), tank.health * 10);
  return { theta, speed };
}

export function velocityFromAim(theta, speed) {
  const radians = theta * Math.PI / 180;
  return {
    xv: speed * Math.cos(radians),
    yv: speed * Math.sin(radians),
  };
}

export function adjustAim(aim, action, maxSpeed) {
  let { theta, speed } = aim;
  switch (action) {
    case 'up': speed = Math.min(speed + 1, maxSpeed); break;
    case 'down': speed = Math.max(speed - 1, 0); break;
    case 'left': theta = theta >= 180 ? 0 : theta + 1; break;
    case 'right': theta = theta <= 0 ? 180 : theta - 1; break;
    case 'coarseLeft': theta = theta > 170 ? 0 : theta + 10; break;
    case 'coarseRight': theta = theta < 10 ? 180 : theta - 10; break;
    case 'coarseUp': speed = Math.min(speed + 5, maxSpeed); break;
    case 'coarseDown': speed = Math.max(speed - 5, 0); break;
  }
  return { theta, speed };
}

export function startProjectile(tank) {
  const xv = Math.round(tank.xv);
  const yv = Math.round(tank.yv);
  if (xv === 0) {
    return { x: tank.x, y: tank.y + GUN_LENGTH, xv, yv };
  }
  const length = Math.hypot(xv, yv);
  return {
    x: Math.round(tank.x + GUN_LENGTH * xv / length),
    y: Math.round(tank.y + GUN_LENGTH * yv / length),
    xv,
    yv,
  };
}

export function stepProjectile(p, terrain, wall) {
  let { x, y, xv, yv } = p;
  if (x > WIDTH) {
    if (wall === WALL_NORMAL) return { x, y, xv, yv, out: true, groundHit: false };
    if (wall === WALL_WRAP) x = 1;
    else { xv = -xv; x = WIDTH; }
  } else if (x < 1) {
    if (wall === WALL_NORMAL) return { x, y, xv, yv, out: true, groundHit: false };
    if (wall === WALL_WRAP) x = WIDTH;
    else { xv = -xv; x = 1; }
  }
  if (y > HEIGHT && wall === WALL_RUBBER) yv = -yv;
  const groundHit = x >= 1 && x <= WIDTH && y <= terrain[x];
  if (groundHit) return { x, y, xv, yv, out: false, groundHit: true };
  yv -= GRAVITY;
  x += xv;
  y += yv;
  return { x, y, xv, yv, out: false, groundHit: false };
}

export function shouldEndRound(aliveCount, turnCount, maxTurns) {
  return aliveCount <= 1 || turnCount >= maxTurns;
}

export function checkDirectHit(p, tanks) {
  for (const t of tanks) {
    if (t.dead) continue;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d <= DIRECT_HIT_DIST && p.y >= t.y - 2) return t;
  }
  return null;
}

export function applyExplosionRing(tanks, x, y, radius, wrap = false) {
  for (const t of tanks) {
    if (t.dead) continue;
    const d = Math.hypot(t.x - x, t.y - y);
    if (d <= radius + 20 || (wrap && Math.abs(d - WIDTH) <= radius + 20)) t.health -= 1;
  }
}

export function settleTanks(terrain, tanks) {
  const events = [];
  for (const t of tanks) {
    if (t.dead) continue;
    const groundY = terrain[t.x] + 1;
    if (t.y !== groundY) {
      t.health -= Math.floor((t.y - groundY) / 20);
      t.y = groundY;
      for (let dx = -20; dx <= 20; dx++) {
        const nx = t.x + dx;
        if (nx >= 0 && nx <= WIDTH + 1 && terrain[nx] >= t.y) terrain[nx] = t.y - 1;
      }
      events.push({ type: 'fall', tank: t });
    }
  }
  for (const t of tanks) {
    if (t.health <= 0 && !t.dead) {
      t.dead = true;
      events.push({ type: 'death', tank: t });
    }
  }
  return events;
}
