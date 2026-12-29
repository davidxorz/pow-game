import {
  WIDTH, TANK_RADIUS, GUN_LENGTH, WALL_NORMAL, WALL_WRAP, TANK_COLORS,
  setupPlayers, initialAim, velocityFromAim, adjustAim, startProjectile,
  stepProjectile, checkDirectHit, applyExplosionRing, settleTanks, shouldEndRound,
} from '../game.js';
import { generateTerrain, carveTerrain } from '../terrain.js';
import { penguinTurn, msKuzTurn, asinusTurn } from '../ai.js';
import { sortScores, aiPurchase, applyRoundScoring, applyWinnerBonus } from '../meta.js';
import { menuMove, roundLabel, roundsRemainingLabel } from '../ui.js';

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

const MAX_TURNS_PER_ROUND = 100;

export class GameScene extends Phaser.Scene {
  constructor() {
    super('game');
  }

  init(config) {
    this.config = config || {};
  }

  preload() {
    this.load.json('weapons', 'data/weapons.json');
    this.load.json('killed', 'data/killed.json');
  }

  create() {
    this.cameras.main.setBackgroundColor(0xffffff);
    this.weapons = this.cache.json.get('weapons').map(w => ({ ...w, radius: w.blast * 10 }));
    this.killedPhrases = this.cache.json.get('killed');
    this.wall = this.config.wall || WALL_NORMAL;
    this.trace = this.config.trace || false;
    this.numRounds = this.config.numRounds ?? 1;
    this.terrainGraphics = this.add.graphics();
    this.trailGraphics = this.add.graphics();
    this.tankGraphics = this.add.graphics();
    this.projGraphics = this.add.graphics();
    this.effectGraphics = this.add.graphics();
    this.gunGraphics = this.add.graphics();
    this.hud = this.add.text(500, 20, '', { color: '#141414', fontSize: '18px' });
    this.roundText = this.add.text(10, 10, '', { color: '#141414', fontSize: '18px' });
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
    this.roundsPlayed = 0;
    this.order = this.tanks.map((t, i) => i);
    for (let i = this.order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.order[i], this.order[j]] = [this.order[j], this.order[i]];
    }
    this.startRound();
  }

  startRound() {
    this.setMatchVisualsVisible(true);
    if (this.roundsPlayed > 0) {
      this.terrain = generateTerrain();
      this.placeTanksOnTerrain();
    }
    this.roundKills = new Array(this.tanks.length).fill(0);
    this.deathOrder = [];
    this.countedDead = this.tanks.map(() => false);
    this.turnCount = 0;
    this.turnPos = 0;
    this.currentIndex = this.order[0];
    this.roundText.setText(roundLabel(this.roundsPlayed + 1, this.numRounds));
    this.clearUi();
    this.redrawTerrain();
    this.redrawTanks();
    this.clearEffects();
    this.trailGraphics.clear();
    this.startTurn();
  }

  placeTanksOnTerrain() {
    const blocks = [1, 2, 3, 4, 5, 6, 7];
    for (let i = blocks.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    }
    this.tanks.forEach((t, i) => {
      t.x = blocks[i] * 100 - 50;
      t.y = this.terrain[t.x] + 1;
      t.xv = 0;
      t.yv = 20;
      t.health = 5;
      t.dead = false;
      t.weapon = 0;
    });
  }

  startTurn() {
    this.turnCount += 1;
    const tank = this.tanks[this.currentIndex];
    if (tank.aiLevel > 0) {
      this.state = 'ai';
      this.messageText.setText(`${tank.name} is thinking...`).setVisible(true);
      this.time.delayedCall(700, () => this.runAiTurn(tank));
      return;
    }
    tank.weapon = 0;
    this.messageText.setVisible(false);
    this.aim = initialAim(tank);
    this.state = 'aim';
    this.updateHud();
    this.drawGun();
  }

  async runAiTurn(tank) {
    if (this.state !== 'ai' || this.tanks[this.currentIndex] !== tank) return;
    this.messageText.setVisible(false);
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
    this.trailGraphics.clear();
    this.gunGraphics.clear();
    this.hud.setText('');
    await this.runFlight();
  }

  nextTurn() {
    do {
      this.turnPos = (this.turnPos + 1) % this.order.length;
    } while (this.tanks[this.order[this.turnPos]].dead);
    this.currentIndex = this.order[this.turnPos];
    this.startTurn();
  }

  handleKey(event) {
    const key = event.key;
    if (this.state === 'scoreboard') {
      const callback = this.onScoreboardDismiss;
      this.onScoreboardDismiss = null;
      if (callback) callback();
      return;
    }
    if (this.state === 'shop') {
      this.handleShopKey(key);
      return;
    }
    if (this.state === 'message') {
      const callback = this.onMessageDismiss;
      this.onMessageDismiss = null;
      if (callback) callback();
      return;
    }
    if (this.state !== 'aim') return;
    if (key === 'Tab') {
      event.preventDefault();
      this.cycleWeapon();
      return;
    }
    if (key === 'Enter' || key === ' ') {
      this.fire();
      return;
    }
    const action = KEY_ACTIONS[key];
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
    if (tank.inventory[tank.weapon] <= 0) tank.weapon = 0;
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
    this.roundKills[this.currentIndex] += victim === shooter ? -1 : 1;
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
    await Promise.race([
      new Promise(resolve => { this.onMessageDismiss = resolve; }),
      this.sleep(5000),
    ]);
    this.onMessageDismiss = null;
    this.messageText.setVisible(false);
  }

  async finishTurn() {
    this.state = 'settle';
    this.clearEffects();
    const shooter = this.tanks[this.currentIndex];
    const events = settleTanks(this.terrain, this.tanks);
    this.recordDeaths();
    if (events.some(e => e.type === 'fall')) {
      this.redrawTerrain();
      this.redrawTanks();
      await this.sleep(200);
    }
    for (const e of events.filter(e => e.type === 'death')) {
      this.roundKills[this.currentIndex] += e.tank === shooter ? -1 : 1;
      await this.tankDeathAnimation(e.tank);
      carveTerrain(this.terrain, e.tank.x, e.tank.y, 40, this.wall === WALL_WRAP);
      this.redrawTerrain();
      this.redrawTanks();
      await this.showDeathMessage(e.tank, shooter);
    }
    const alive = this.tanks.filter(t => !t.dead);
    if (shouldEndRound(alive.length, this.turnCount, MAX_TURNS_PER_ROUND)) {
      this.finishRound();
      const final = this.roundsPlayed >= this.numRounds;
      this.showScoreboard(final);
      this.state = 'scoreboard';
      this.onScoreboardDismiss = () => this.afterScoreboard(final);
      return;
    }
    this.nextTurn();
  }

  recordDeaths() {
    this.tanks.forEach((t, i) => {
      if (t.dead && !this.countedDead[i]) {
        this.countedDead[i] = true;
        this.deathOrder.push(i);
      }
    });
  }

  finishRound() {
    const alive = this.tanks.map((t, i) => (t.dead ? -1 : i)).filter(i => i >= 0);
    if (alive.length === 1) {
      applyWinnerBonus(this.tanks[alive[0]]);
      this.nextOrder = [...this.deathOrder, ...alive];
    } else if (this.deathOrder.length === this.tanks.length) {
      this.nextOrder = [...this.deathOrder];
    } else {
      this.nextOrder = [...this.order];
    }
    applyRoundScoring(this.tanks, this.roundKills);
    this.roundsPlayed += 1;
  }

  afterScoreboard(final) {
    if (final) {
      this.scene.start('menu');
      return;
    }
    this.state = 'shop';
    this.shopIndex = 0;
    this.startNextShop();
  }

  startNextShop() {
    while (this.shopIndex < this.tanks.length) {
      const tank = this.tanks[this.shopIndex];
      if (tank.money <= 0) {
        this.shopIndex += 1;
        continue;
      }
      if (tank.aiLevel > 0) {
        aiPurchase(this.weapons, tank, this.rng);
        this.shopIndex += 1;
        continue;
      }
      this.shopTank = tank;
      this.shopChoice = 0;
      this.refreshShopAffordable();
      this.state = 'shop';
      this.drawShop();
      return;
    }
    this.order = this.nextOrder;
    this.startRound();
  }

  refreshShopAffordable() {
    this.shopAffordable = this.weapons
      .map((w, i) => ({ i, w }))
      .filter(({ w }) => w.cost <= this.shopTank.money);
  }

  handleShopKey(key) {
    const rows = this.shopAffordable.length + 1;
    if (key === 'ArrowUp') {
      this.shopChoice = menuMove(this.shopChoice, -1, rows);
      this.drawShop();
    } else if (key === 'ArrowDown') {
      this.shopChoice = menuMove(this.shopChoice, 1, rows);
      this.drawShop();
    } else if (key === 'Escape') {
      this.shopIndex += 1;
      this.startNextShop();
    } else if (key === 'Enter') {
      if (this.shopChoice === this.shopAffordable.length) {
        this.shopIndex += 1;
        this.startNextShop();
        return;
      }
      const { i, w } = this.shopAffordable[this.shopChoice];
      if (w.cost > 0) {
        this.shopTank.money -= w.cost;
        this.shopTank.inventory[i] += 1;
      }
      this.refreshShopAffordable();
      this.shopChoice = Math.min(this.shopChoice, this.shopAffordable.length);
      this.drawShop();
    }
  }

  drawShop() {
    this.setMatchVisualsVisible(false);
    this.clearUi();
    const tank = this.shopTank;
    this.titleText = this.add.text(WIDTH / 2, 30, tank.name, { fontSize: '28px', color: '#141414' }).setOrigin(0.5);
    this.itemTexts = [
      this.add.text(500, 60, `Cash: $${tank.money}`, { fontSize: '20px', color: '#141414' }),
      this.add.text(10, 10, roundsRemainingLabel(this.numRounds - this.roundsPlayed), { fontSize: '18px', color: '#141414' }),
    ];
    for (const [text, x] of [['WEAPON', 50], ['COST', 350], ['INVENTORY', 450]]) {
      this.itemTexts.push(this.add.text(x, 100, text, { fontSize: '20px', color: '#141414' }));
    }
    let y = 130;
    this.shopAffordable.forEach(({ i, w }, row) => {
      if (row === this.shopChoice) this.drawCursor(35, y + 8);
      this.itemTexts.push(this.add.text(50, y, w.name, { fontSize: '20px', color: '#141414' }));
      this.itemTexts.push(this.add.text(350, y, String(w.cost), { fontSize: '20px', color: '#141414' }));
      this.itemTexts.push(this.add.text(450, y, String(tank.inventory[i]), { fontSize: '20px', color: '#141414' }));
      y += 26;
    });
    if (this.shopChoice === this.shopAffordable.length) this.drawCursor(35, y + 8);
    this.itemTexts.push(this.add.text(50, y, 'No more purchases', { fontSize: '20px', color: '#141414' }));
  }

  showScoreboard(final) {
    this.setMatchVisualsVisible(false);
    this.clearUi();
    const ordered = sortScores(this.tanks);
    this.titleText = this.add.text(WIDTH / 2, 40, final ? 'FINAL SCORE' : 'UPDATED SCORE', { fontSize: '28px', color: '#141414' }).setOrigin(0.5);
    this.itemTexts = [];
    for (const [text, x] of [['NAME', 50], ['WINS', 250], ['KILLS', 350], ['POINTS', 450]]) {
      this.itemTexts.push(this.add.text(x, 90, text, { fontSize: '20px', color: '#141414' }));
    }
    let y = 130;
    for (const tank of ordered) {
      this.itemTexts.push(this.add.text(50, y, tank.name, { fontSize: '20px', color: '#141414' }));
      this.itemTexts.push(this.add.text(250, y, String(tank.wins), { fontSize: '20px', color: '#141414' }));
      this.itemTexts.push(this.add.text(350, y, String(tank.kills), { fontSize: '20px', color: '#141414' }));
      this.itemTexts.push(this.add.text(450, y, String(tank.points), { fontSize: '20px', color: '#141414' }));
      y += 26;
    }
    this.itemTexts.push(this.add.text(220, 420, 'Press any key to continue...', { fontSize: '20px', color: '#141414' }));
  }

  drawCursor(x, y) {
    if (!this.cursor) this.cursor = this.add.graphics();
    this.cursor.clear();
    this.cursor.fillStyle(0xdc143c, 1);
    this.cursor.fillCircle(x, y, 5);
  }

  clearUi() {
    if (this.titleText && this.titleText.active) this.titleText.destroy();
    this.titleText = null;
    if (this.itemTexts) {
      this.itemTexts.forEach(t => { if (t.active) t.destroy(); });
      this.itemTexts = null;
    }
    if (this.cursor && this.cursor.active) this.cursor.destroy();
    this.cursor = null;
  }

  setMatchVisualsVisible(visible) {
    for (const g of [this.terrainGraphics, this.tankGraphics, this.projGraphics, this.effectGraphics, this.gunGraphics, this.trailGraphics]) {
      g.setVisible(visible);
    }
    this.hud.setVisible(visible);
    this.roundText.setVisible(visible);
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
