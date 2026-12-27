import Phaser from 'phaser';
import { registerProceduralTextures } from '../render/proceduralTextures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public create(): void {
    registerProceduralTextures(this);
    this.scene.start('GameScene');
    this.scene.launch('HudScene');
  }
}
