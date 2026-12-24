import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  width: 700,
  height: 450,
  backgroundColor: '#ffffff',
  scene: [MenuScene, GameScene],
};

new Phaser.Game(config);
