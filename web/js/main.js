import { TerrainScene } from './scenes/TerrainScene.js';

const config = {
  type: Phaser.AUTO,
  width: 700,
  height: 450,
  backgroundColor: '#ffffff',
  scene: [TerrainScene],
};

new Phaser.Game(config);
