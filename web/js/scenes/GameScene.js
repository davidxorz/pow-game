import {
  WIDTH, TANK_RADIUS, GUN_LENGTH, WALL_NORMAL, WALL_WRAP, TANK_COLORS,
  setupPlayers, initialAim, velocityFromAim, adjustAim, startProjectile,
  stepProjectile, checkDirectHit, applyExplosionRing, settleTanks,
} from '../game.js';
import { generateTerrain, carveTerrain } from '../terrain.js';
import { penguinTurn, msKuzTurn, asinusTurn } from '../ai.js';

const KEY_ACTIONS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  '4': 'coarseLeft',
  '6': 'coarseRight',
  '8': 'coarseUp',
  '5': 'coarseDown',
};

export class GameScene extends Phaser.Scene {
  constructor() {
    super('game');
  }

  preload() {
    this.load.json('weapons', 'data/weapons.json');
    this.load.json('killed', 'data/killed.json');
  }

  init(config) {
    this.config = config || {};
  }

  create() {
    this.weapons = this.cache.json.get('weapons').map(w => ({ ...w, radius: w.blast * 10 }));
    this.killedPhrases = this.cache.json.get('killed');
    this.wall = this.config.wall || WALL_NORMAL;
    this.trace = this.config.trace || false;
    this.terrainGraphics = this.add.graphics();
    this.trailGraphics = this.add.graphics();
    this.tankGraphics = this.add.graphics();
    this.projGraphics = this.add.graphics();
    this.effectGraphics = this.add.graphics();
    this.gunGraphics = this.add.graphics();
    this.hud = this.add.text(500, 20, '', { color: '#141414', fontSize: '18px' });
    this.messageText = this.add.text(100, 40, '', { color: '#141414', fontSize: '20px' }).setVisible(false);
    this.input.keyboard.addCapture([38, 40, 37, 39, 32, 9]);
    this.input.keyboard.on('keydown', this.handleKey, this);
    this.startMatch();
  }

  startMatch() {
    this.terrain = generateTerrain();
    this.rng = Math.random;
    const cfg = this.config;
    this.tanks = setupPlayers(
      this.terrain,
      cfg.numHumans ?? 1,
      cfg.aiLevels ?? [1, 2, 3],
      this.rng,
      cfg.playerNames || null
    );
    this.currentIndex = 0;
    this.messageText.setVisible(false);
    this.onMessageDismiss = null;
    this.redrawTerrain();
    this.redrawTanks();
    this.clearEffects();
    this.startTurn();
  }

  startTurn() {
    const alive = this.tanks.filter(t => !t.dead);
    if (alive.length <= 1) {
      this.gameOver(alive[0]);
      return;
    }
    const tank = this.tanks[this.currentIndex];
    if (tank.aiLevel > 0) {
      this.state = 'ai';
      this.hud.setText(`${tank.name} is thinking...`);
      this.time.delayedCall(700, () => this.runAiTurn(tank));
      return;
    }
    this.aim = initialAim(tank);
    this.state = 'aim';
    this.updateHud();
    this.drawGun();
  }

  async runAiTurn(tank) {
    if (this.state !== 'ai' || this.tanks[this.currentIndex] !== tank) return;
    if (tank.aiLevel === 1) penguinTurn(this, tank);
    else if (tank.aiLevel === 2) msKuzTurn(this, tank);
    else asinusTurn(this, tank);
    if (tank.weapon !== 0) tank.inventory[tank.weapon] -= 1;
    const theta = tank.xv === 0 ? 90 : Math.atan2(tank.yv, tank.xv) * 180 / Math.PI;
    const speed = Math.round(Math.hypot(tank.xv, tank.yv));
    this.aim = { theta: ((Math.round(theta) % 360) + 360) % 360, speed };
    this.updateHud();
    this.drawGun();
    await this.sleep(600);
    this.projectile = startProjectile(tank);
    this.state = 'flight';
    this.gunGraphics.clear();
    this.hud.setText('');
    await this.runFlight();
  }

  nextTurn() {
    do {
      this.currentIndex = (this.currentIndex + 1) % this.tanks.length;
    } while (this.tanks[this.currentIndex].dead);
    this.startTurn();
  }

  handleKey(event) {
    if (this.state === 'message' || this.state === 'gameover') {
      const callback = this.onMessageDismiss;
      this.onMessageDismiss = null;
      if (callback) callback();
      return;
    }
    if (this.state !== 'aim') return;
    if (event.key === 'Tab') {
      event.preventDefault();
      this.cycleWeapon();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      this.fire();
      return;
    }
    const action = KEY_ACTIONS[event.key];
    if (action) {
      const tank = this.tanks[this.currentIndex];
      this.aim = adjustAim(this.aim, action, tank.health * 10);
      this.updateHud();
      this.drawGun();
    }
  }

  cycleWeapon() {
    const tank = this.tanks[this.currentIndex];
    let weapon = tank.weapon;
    do {
      weapon = (weapon + 1) % this.weapons.length;
    } while (tank.inventory[weapon] <= 0);
    tank.weapon = weapon;
    this.updateHud();
  }

  updateHud() {
    const tank = this.tanks[this.currentIndex];
    const display = this.aim.theta > 90 ? 180 - this.aim.theta : this.aim.theta;
    this.hud.setText(
      `${tank.name}\nAngle:${display}\nSpeed:${this.aim.speed}\nWeapon:${this.weapons[tank.weapon].name}`
    );
  }

  drawGun() {
    this.gunGraphics.clear();
    const tank = this.tanks[this.currentIndex];
    const radians = this.aim.theta * Math.PI / 180;
    const endX = tank.x + Math.round(GUN_LENGTH * Math.cos(radians));
    const endY = tank.y + Math.round(GUN_LENGTH * Math.sin(radians));
    this.gunGraphics.lineStyle(2, TANK_COLORS[tank.colorIndex]);
    this.gunGraphics.lineBetween(tank.x, 449 - tank.y, endX, 449 - endY);
  }

  async fire() {
    const tank = this.tanks[this.currentIndex];
    const v = velocityFromAim(this.aim.theta, this.aim.speed);
    tank.xv = v.xv;
    tank.yv = v.yv;
    if (tank.weapon !== 0) tank.inventory[tank.weapon] -= 1;
    this.projectile = startProjectile(tank);
    this.state = 'flight';
    this.trailGraphics.clear();
    this.gunGraphics.clear();
    this.hud.setText('');
    await this.runFlight();
  }

  async runFlight() {
    const shooter = this.tanks[this.currentIndex];
    const weapon = this.weapons[shooter.weapon];
    while (this.state === 'flight') {
      const p = this.projectile;
      this.drawProjectile(p);
      await this.sleep(50);
      const victim = checkDirectHit(p, this.tanks);
      if (victim) {
        await this.directHit(victim, weapon);
        return;
      }
      const next = stepProjectile(p, this.terrain, this.wall);
      this.projectile = next;
      if (next.out) {
        await this.finishTurn();
        return;
      }
      if (next.groundHit) {
        await this.groundExplosion(next, weapon);
        return;
      }
      this.drawProjectile(next);
    }
  }

  async directHit(victim, weapon) {
    this.state = 'explosion';
    victim.dead = true;
    const shooter = this.tanks[this.currentIndex];
    const p = this.projectile;
    await this.explode(p.x, p.y, weapon);
    carveTerrain(this.terrain, p.x, p.y, weapon.radius, this.wall === WALL_WRAP);
    this.redrawTerrain();
    await this.tankDeathAnimation(victim);
    carveTerrain(this.terrain, victim.x, victim.y, 40, this.wall === WALL_WRAP);
    this.redrawTerrain();
    this.redrawTanks();
    await this.showDeathMessage(victim, shooter);
    await this.finishTurn();
  }

  async groundExplosion(p, weapon) {
    this.state = 'explosion';
    await this.explode(p.x, p.y, weapon);
    carveTerrain(this.terrain, p.x, p.y, weapon.radius, this.wall === WALL_WRAP);
    this.redrawTerrain();
    this.clearEffects();
    await this.sleep(200);
    await this.finishTurn();
  }

  async explode(x, y, weapon) {
    for (let ring = 1; ring <= weapon.blast; ring++) {
      const radius = ring * 10;
      this.drawExplosionCircle(x, y, radius);
      applyExplosionRing(this.tanks, x, y, radius, this.wall === WALL_WRAP);
      await this.sleep(50);
    }
  }

  async tankDeathAnimation(t) {
    for (let r = TANK_RADIUS + 2; r <= TANK_RADIUS + 20; r += 2) {
      this.drawExplosionCircle(t.x, t.y, r);
      await this.sleep(40);
    }
    this.clearEffects();
    this.redrawTanks();
  }

  async showDeathMessage(victim, shooter) {
    const phrase = this.killedPhrases[Math.floor(Math.random() * this.killedPhrases.length)];
    this.messageText.setText(`${victim.name}${phrase}${shooter.name}!`).setVisible(true);
    this.state = 'message';
    await new Promise(resolve => { this.onMessageDismiss = resolve; });
    this.messageText.setVisible(false);
  }

  async finishTurn() {
    this.state = 'settle';
    this.clearEffects();
    const events = settleTanks(this.terrain, this.tanks);
    if (events.some(e => e.type === 'fall')) {
      this.redrawTerrain();
      this.redrawTanks();
      await this.sleep(200);
    }
    const shooter = this.tanks[this.currentIndex];
    for (const e of events.filter(e => e.type === 'death')) {
      await this.tankDeathAnimation(e.tank);
      carveTerrain(this.terrain, e.tank.x, e.tank.y, 40, this.wall === WALL_WRAP);
      this.redrawTerrain();
      this.redrawTanks();
      await this.showDeathMessage(e.tank, shooter);
    }
    const alive = this.tanks.filter(t => !t.dead);
    if (alive.length <= 1) {
      this.gameOver(alive[0]);
      return;
    }
    this.nextTurn();
  }

  gameOver(winner) {
    this.state = 'gameover';
    this.clearEffects();
    this.gunGraphics.clear();
    this.hud.setText('');
    const text = winner ? `${winner.name} wins!` : 'It is a draw!';
    this.messageText.setText(`${text} Press any key for the main menu.`).setVisible(true);
    this.onMessageDismiss = () => this.scene.start('menu');
  }

  sleep(ms) {
    return new Promise(resolve => this.time.delayedCall(ms, resolve));
  }

  redrawTerrain() {
    this.terrainGraphics.clear();
    this.terrainGraphics.lineStyle(1, 0x228b22);
    for (let x = 1; x <= WIDTH; x++) {
      this.terrainGraphics.lineBetween(x - 1, 449, x - 1, 449 - this.terrain[x]);
    }
  }

  redrawTanks() {
    this.tankGraphics.clear();
    for (const t of this.tanks) {
      if (t.dead) continue;
      this.tankGraphics.fillStyle(TANK_COLORS[t.colorIndex], 1);
      this.tankGraphics.beginPath();
      this.tankGraphics.arc(t.x, 449 - t.y, TANK_RADIUS, Math.PI, 2 * Math.PI, false);
      this.tankGraphics.closePath();
      this.tankGraphics.fillPath();
    }
  }

  drawProjectile(p) {
    this.projGraphics.clear();
    this.projGraphics.fillStyle(0xdc143c, 1);
    this.projGraphics.fillCircle(p.x, 449 - p.y, 2);
    if (this.trace) {
      this.trailGraphics.fillStyle(0xdc143c, 0.5);
      this.trailGraphics.fillCircle(p.x, 449 - p.y, 1);
    }
  }

  drawExplosionCircle(x, y, radius) {
    this.effectGraphics.fillStyle(0xdc143c, 1);
    this.effectGraphics.fillCircle(x, 449 - y, radius);
  }

  clearEffects() {
    this.projGraphics.clear();
    this.effectGraphics.clear();
  }
}
