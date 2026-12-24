import { WIDTH, WALL_NORMAL, WALL_WRAP, WALL_RUBBER } from '../game.js';
import { menuMove, applyTextKey, digitInRange } from '../ui.js';

const MAIN_ITEMS = ['Declare War', 'Mission Briefing', 'View Intro', 'Options', 'Declare Ceasefire'];
const BRIEFING_ITEMS = ['Controls', 'Walls & AI', 'Back'];
const AI_MENU_NAMES = ['Penguinis', 'Ms. Kuz', 'Asinus'];
const WALL_NAMES = { [WALL_NORMAL]: 'NORMAL', [WALL_WRAP]: 'WRAP-AROUND', [WALL_RUBBER]: 'RUBBER' };
const LINES_PER_PAGE = 8;
const ROUND_ITEMS = ['10', '20', '50', '100', 'Other (1-100)'];

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
    this.settings = { wall: WALL_NORMAL, trace: false };
  }

  preload() {
    this.load.json('instructions', 'data/instructions.json');
    this.load.json('walls', 'data/wallsandai.json');
  }

  create() {
    this.cameras.main.setBackgroundColor(0xffffff);
    this.input.keyboard.addCapture([38, 40, 37, 39, 32]);
    this.input.keyboard.on('keydown', this.handleKey, this);
    this.showMain();
  }

  showMain() {
    this.state = 'main';
    this.index = 0;
    this.drawMenu('THE PHYSICS OF WAR', MAIN_ITEMS, this.index);
  }

  showBriefing() {
    this.state = 'briefing';
    this.index = 0;
    this.drawMenu('MISSION BRIEFING', BRIEFING_ITEMS, this.index);
  }

  showOptions() {
    this.state = 'options';
    this.index = 0;
    this.drawOptions();
  }

  showIntro() {
    this.state = 'intro';
    this.clearUi();
    this.titleText = this.add.text(WIDTH / 2, 200, 'THE PHYSICS OF WAR', { fontSize: '32px', color: '#141414' }).setOrigin(0.5);
    this.itemTexts = [
      this.add.text(WIDTH / 2, 250, 'Version 1.4 - by David Zhang (2002)', { fontSize: '20px', color: '#141414' }).setOrigin(0.5),
      this.add.text(WIDTH / 2, 285, 'Python + pygame / Phaser port', { fontSize: '20px', color: '#141414' }).setOrigin(0.5),
      this.add.text(WIDTH / 2, 360, 'Press any key', { fontSize: '20px', color: '#141414' }).setOrigin(0.5),
    ];
  }

  showFarewell() {
    this.state = 'farewell';
    this.clearUi();
    this.titleText = this.add.text(WIDTH / 2, 200, 'Ceasefire declared. Thanks for playing!', { fontSize: '24px', color: '#141414' }).setOrigin(0.5);
    this.itemTexts = [
      this.add.text(WIDTH / 2, 260, 'Press any key to return to the menu', { fontSize: '20px', color: '#141414' }).setOrigin(0.5),
    ];
  }

  startSetup() {
    this.state = 'setupHumans';
    this.humans = 1;
    this.names = [];
    this.comps = 1;
    this.aiLevels = [];
    this.numRounds = 10;
    this.buffer = '';
    this.drawPrompt('How many human players? (1-6)', this.buffer);
  }

  startGame() {
    this.scene.start('game', {
      numHumans: this.humans,
      aiLevels: this.aiLevels,
      playerNames: this.names,
      numRounds: this.numRounds,
      wall: this.settings.wall,
      trace: this.settings.trace,
    });
  }

  handleKey(event) {
    const key = event.key;
    if (this.state === 'intro' || this.state === 'farewell') {
      this.showMain();
      return;
    }
    if (this.state === 'text') {
      if (key === 'Enter' || key === ' ') {
        this.page += 1;
        if (this.page >= this.pageCount) this.showBriefing();
        else this.drawTextPage();
      } else if (key === 'Escape') {
        this.showBriefing();
      }
      return;
    }
    if (key === 'Escape') {
      if (this.state === 'main') this.showFarewell();
      else this.showMain();
      return;
    }
    if (this.state === 'main' || this.state === 'briefing' || this.state === 'setupAI' || this.state === 'setupRounds') {
      this.handleMenuKey(key);
    } else if (this.state === 'options') {
      this.handleOptionsKey(key);
    } else if (this.state === 'setupHumans' || this.state === 'setupComps') {
      this.handleNumberKey(key);
    } else if (this.state === 'setupNames') {
      this.handleNameKey(key, event);
    } else if (this.state === 'setupRoundsOther') {
      this.handleRoundsOtherKey(key);
    }
  }

  handleMenuKey(key) {
    const count = this.state === 'main' ? MAIN_ITEMS.length
      : this.state === 'briefing' ? BRIEFING_ITEMS.length
      : this.state === 'setupRounds' ? ROUND_ITEMS.length : AI_MENU_NAMES.length;
    if (key === 'ArrowUp') {
      this.index = menuMove(this.index, -1, count);
      this.redrawMenu();
    } else if (key === 'ArrowDown') {
      this.index = menuMove(this.index, 1, count);
      this.redrawMenu();
    } else if (key === 'Enter') {
      this.selectMenuItem();
    }
  }

  redrawMenu() {
    if (this.state === 'main') this.drawMenu('THE PHYSICS OF WAR', MAIN_ITEMS, this.index);
    else if (this.state === 'briefing') this.drawMenu('MISSION BRIEFING', BRIEFING_ITEMS, this.index);
    else if (this.state === 'setupRounds') this.drawMenu('How many rounds?', ROUND_ITEMS, this.index);
    else this.drawMenu(`Intelligence of computer player #${this.aiIndex + 1}`, AI_MENU_NAMES, this.index);
  }

  selectMenuItem() {
    if (this.state === 'main') {
      if (this.index === 0) this.startSetup();
      else if (this.index === 1) this.showBriefing();
      else if (this.index === 2) this.showIntro();
      else if (this.index === 3) this.showOptions();
      else this.showFarewell();
    } else if (this.state === 'briefing') {
      if (this.index === 0) this.showTextPages('CONTROLS', this.cache.json.get('instructions'));
      else if (this.index === 1) this.showTextPages('WALLS & AI', this.cache.json.get('walls'));
      else this.showMain();
    } else if (this.state === 'setupAI') {
      this.aiLevels.push(this.index + 1);
      this.aiIndex += 1;
      this.index = 0;
      if (this.aiIndex < this.comps) {
        this.drawMenu(`Intelligence of computer player #${this.aiIndex + 1}`, AI_MENU_NAMES, this.index);
      } else {
        this.state = 'setupRounds';
        this.drawMenu('How many rounds?', ROUND_ITEMS, this.index);
      }
    } else if (this.state === 'setupRounds') {
      if (this.index === 4) {
        this.state = 'setupRoundsOther';
        this.buffer = '';
        this.drawPrompt('Enter number of rounds (1-100):', this.buffer);
      } else {
        this.numRounds = [10, 20, 50, 100][this.index];
        this.startGame();
      }
    }
  }

  handleNumberKey(key) {
    const low = this.state === 'setupHumans' ? 1 : (this.humans === 1 ? 1 : 0);
    const high = this.state === 'setupHumans' ? 6 : 6 - this.humans;
    const value = digitInRange(key, low, high);
    if (value === null) return;
    if (this.state === 'setupHumans') {
      this.humans = value;
      this.names = [];
      this.nameIndex = 0;
      this.buffer = '';
      this.state = 'setupNames';
      this.drawPrompt('Player 1, enter your name:', this.buffer);
    } else {
      this.comps = value;
      this.buffer = '';
      if (this.comps === 0) {
        this.index = 0;
        this.state = 'setupRounds';
        this.drawMenu('How many rounds?', ROUND_ITEMS, this.index);
      } else {
        this.aiIndex = 0;
        this.index = 0;
        this.state = 'setupAI';
        this.drawMenu('Intelligence of computer player #1', AI_MENU_NAMES, this.index);
      }
    }
  }

  handleNameKey(key, event) {
    const prompt = `Player ${this.nameIndex + 1}, enter your name:`;
    if (key === 'Enter') {
      this.names.push(this.buffer.trim() || `Player ${this.nameIndex + 1}`);
      this.nameIndex += 1;
      this.buffer = '';
      if (this.nameIndex < this.humans) {
        this.drawPrompt(`Player ${this.nameIndex + 1}, enter your name:`, this.buffer);
      } else {
        const low = this.humans === 1 ? 1 : 0;
        this.state = 'setupComps';
        this.drawPrompt(`How many computer players? (${low}-${6 - this.humans})`, this.buffer);
      }
      return;
    }
    this.buffer = applyTextKey(this.buffer, key, key.length === 1 ? key : '');
    this.drawPrompt(prompt, this.buffer);
  }

  handleRoundsOtherKey(key) {
    if (key === 'Enter') {
      const value = parseInt(this.buffer, 10);
      if (value >= 1 && value <= 100) {
        this.numRounds = value;
        this.startGame();
      }
      return;
    }
    if (key === 'Backspace') {
      this.buffer = this.buffer.slice(0, -1);
    } else if (/^[0-9]$/.test(key) && this.buffer.length < 3) {
      this.buffer += key;
    }
    this.drawPrompt('Enter number of rounds (1-100):', this.buffer);
  }

  handleOptionsKey(key) {
    if (key === 'ArrowUp') {
      this.index = menuMove(this.index, -1, 3);
      this.drawOptions();
    } else if (key === 'ArrowDown') {
      this.index = menuMove(this.index, 1, 3);
      this.drawOptions();
    } else if (key === 'Enter' || key === 'ArrowLeft' || key === 'ArrowRight') {
      if (this.index === 2) {
        this.showMain();
      } else if (this.index === 0) {
        this.settings.trace = !this.settings.trace;
        this.drawOptions();
      } else {
        this.settings.wall = this.settings.wall % 3 + 1;
        this.drawOptions();
      }
    }
  }

  showTextPages(title, lines) {
    this.textTitle = title;
    this.textLines = lines;
    this.page = 0;
    this.pageCount = Math.ceil(lines.length / LINES_PER_PAGE);
    this.state = 'text';
    this.drawTextPage();
  }

  drawTextPage() {
    this.clearUi();
    this.titleText = this.add.text(30, 20, this.textTitle, { fontSize: '28px', color: '#141414' });
    this.itemTexts = [];
    const start = this.page * LINES_PER_PAGE;
    const pageLines = this.textLines.slice(start, start + LINES_PER_PAGE);
    let y = 60;
    for (const line of pageLines) {
      const t = this.add.text(30, y, line, { fontSize: '16px', color: '#141414', wordWrap: { width: 640 } });
      this.itemTexts.push(t);
      y += t.height + 4;
    }
    this.itemTexts.push(this.add.text(30, 420, `Page ${this.page + 1}/${this.pageCount} - ENTER: next, ESC: back`, { fontSize: '16px', color: '#141414' }));
  }

  drawMenu(title, items, index) {
    this.clearUi();
    this.titleText = this.add.text(WIDTH / 2, 50, title, { fontSize: '28px', color: '#141414' }).setOrigin(0.5);
    this.itemTexts = items.map((item, i) => this.add.text(110, 130 + i * 40, item, { fontSize: '24px', color: '#141414' }));
    this.cursor = this.add.graphics();
    this.cursor.fillStyle(0xdc143c, 1);
    this.cursor.fillCircle(90, 130 + index * 40 + 12, 5);
  }

  drawPrompt(prompt, buffer) {
    this.clearUi();
    this.titleText = this.add.text(60, 180, prompt, { fontSize: '24px', color: '#141414' });
    this.bufferText = this.add.text(60, 230, buffer + '_', { fontSize: '24px', color: '#141414' });
  }

  drawOptions() {
    this.clearUi();
    const rows = [
      `Trace missile path: ${this.settings.trace ? 'ON' : 'OFF'}`,
      `Walls: ${WALL_NAMES[this.settings.wall]}`,
      'Back',
    ];
    this.titleText = this.add.text(WIDTH / 2, 50, 'OPTIONS', { fontSize: '28px', color: '#141414' }).setOrigin(0.5);
    this.itemTexts = rows.map((row, i) => this.add.text(110, 130 + i * 40, row, { fontSize: '24px', color: '#141414' }));
    this.cursor = this.add.graphics();
    this.cursor.fillStyle(0xdc143c, 1);
    this.cursor.fillCircle(90, 130 + this.index * 40 + 12, 5);
    this.itemTexts.push(this.add.text(60, 400, 'UP/DOWN: select, LEFT/RIGHT or ENTER: change, ESC: back', { fontSize: '16px', color: '#141414' }));
  }

  clearUi() {
    if (this.titleText && this.titleText.active) this.titleText.destroy();
    this.titleText = null;
    if (this.bufferText && this.bufferText.active) this.bufferText.destroy();
    this.bufferText = null;
    if (this.itemTexts) {
      this.itemTexts.forEach(t => { if (t.active) t.destroy(); });
      this.itemTexts = null;
    }
    if (this.cursor && this.cursor.active) this.cursor.destroy();
    this.cursor = null;
  }
}
