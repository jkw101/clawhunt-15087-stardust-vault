import './style.css';
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'phaser-root',
  width: 960,
  height: 540,
  backgroundColor: '#070b18',
  pixelArt: false,
  antialias: true,
  scene: [BootScene, GameScene, HudScene],
};

new Phaser.Game(config);
