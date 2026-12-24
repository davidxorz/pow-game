import { generateTerrain } from '../terrain.js';

export class TerrainScene extends Phaser.Scene {
  constructor() {
    super('terrain');
  }

  create() {
    const heights = generateTerrain();
    const graphics = this.add.graphics();
    graphics.lineStyle(1, 0x228b22);
    for (let x = 1; x <= 700; x++) {
      graphics.lineBetween(x - 1, 449, x - 1, 449 - heights[x]);
    }
    this.drawTank(50, heights[50] + 1, 0xdc322f);
    this.drawTank(250, heights[250] + 1, 0x268bd2);
    this.add.text(10, 10, 'The Physics of War — web scaffold', { color: '#141414' });
  }

  drawTank(x, tankY, color) {
    const graphics = this.add.graphics();
    graphics.fillStyle(color, 1);
    graphics.beginPath();
    graphics.arc(x, 449 - tankY, 20, Math.PI, 2 * Math.PI, false);
    graphics.closePath();
    graphics.fillPath();
  }
}
