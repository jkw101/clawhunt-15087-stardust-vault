import Phaser from 'phaser';

export function registerProceduralTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('tex_player')) return;

  const g = scene.make.graphics({ x: 0, y: 0 });

  // 1. Player sprite (charged cyan cloak + starlight visor, 20x28)
  g.clear();
  g.fillStyle(0x0284c7, 1);
  g.fillRoundedRect(1, 2, 18, 26, 5);
  g.fillStyle(0x38bdf8, 1);
  g.fillRoundedRect(3, 4, 14, 12, 4);
  g.fillStyle(0xfef08a, 1);
  g.fillRect(10, 7, 6, 4);
  g.generateTexture('tex_player', 20, 28);

  // 2. Player sprite when air-dash charge is spent (slate/violet, 20x28)
  g.clear();
  g.fillStyle(0x334155, 1);
  g.fillRoundedRect(1, 2, 18, 26, 5);
  g.fillStyle(0x64748b, 1);
  g.fillRoundedRect(3, 4, 14, 12, 4);
  g.fillStyle(0xe2e8f0, 1);
  g.fillRect(10, 7, 6, 4);
  g.generateTexture('tex_player_empty', 20, 28);

  // 3. Vault stone tile (32x32)
  g.clear();
  g.fillStyle(0x111827, 1);
  g.fillRect(0, 0, 32, 32);
  g.lineStyle(2, 0x1e293b, 1);
  g.strokeRect(1, 1, 30, 30);
  g.fillStyle(0x38bdf8, 0.78);
  g.fillRect(0, 0, 32, 3);
  g.generateTexture('tex_tile', 32, 32);

  // 4. Moving kinetic platform (32x18)
  g.clear();
  g.fillStyle(0x1e1b4b, 1);
  g.fillRoundedRect(0, 0, 32, 18, 4);
  g.lineStyle(2, 0x818cf8, 1);
  g.strokeRoundedRect(1, 1, 30, 16, 4);
  g.fillStyle(0xc084fc, 1);
  g.fillCircle(16, 9, 3);
  g.generateTexture('tex_moving', 32, 18);

  // 5. Crumbling block (32x18)
  g.clear();
  g.fillStyle(0x451a03, 1);
  g.fillRoundedRect(0, 0, 32, 18, 3);
  g.lineStyle(2, 0xf59e0b, 1);
  g.strokeRoundedRect(1, 1, 30, 16, 3);
  g.lineBetween(7, 2, 14, 15);
  g.lineBetween(20, 3, 25, 14);
  g.generateTexture('tex_crumble', 32, 18);

  // 6. Spike hazard tooth (16x14)
  g.clear();
  g.fillStyle(0xf43f5e, 1);
  g.fillTriangle(1, 14, 8, 1, 15, 14);
  g.fillStyle(0xfecdd3, 0.85);
  g.fillTriangle(5, 14, 8, 4, 11, 14);
  g.generateTexture('tex_spike', 16, 14);

  // 7. Dash Recharge Crystal (28x28)
  g.clear();
  g.fillStyle(0x22d3ee, 1);
  g.fillPoints(
    [
      new Phaser.Geom.Point(14, 1),
      new Phaser.Geom.Point(26, 14),
      new Phaser.Geom.Point(14, 27),
      new Phaser.Geom.Point(2, 14),
    ],
    true
  );
  g.fillStyle(0xfef9c3, 0.95);
  g.fillCircle(14, 14, 5);
  g.generateTexture('tex_crystal', 28, 28);

  // 8. Checkpoint beacon off/on (24x40)
  g.clear();
  g.fillStyle(0x334155, 1);
  g.fillRect(10, 8, 4, 32);
  g.fillStyle(0x64748b, 1);
  g.fillCircle(12, 8, 6);
  g.generateTexture('tex_checkpoint_off', 24, 40);

  g.clear();
  g.fillStyle(0x0ea5e9, 1);
  g.fillRect(10, 8, 4, 32);
  g.fillStyle(0x4ade80, 1);
  g.fillCircle(12, 8, 7);
  g.generateTexture('tex_checkpoint_on', 24, 40);

  // 9. Goal Vault Portal (36x48)
  g.clear();
  g.lineStyle(3, 0xfacc15, 1);
  g.strokeRoundedRect(2, 2, 32, 44, 14);
  g.fillStyle(0x38bdf8, 0.65);
  g.fillRoundedRect(6, 6, 24, 36, 10);
  g.fillStyle(0xfef08a, 0.95);
  g.fillCircle(18, 24, 6);
  g.generateTexture('tex_portal', 36, 48);

  // 10. Particles (6x6)
  g.clear();
  g.fillStyle(0x38bdf8, 1);
  g.fillRect(0, 0, 5, 5);
  g.generateTexture('tex_particle', 5, 5);

  g.clear();
  g.fillStyle(0xfacc15, 1);
  g.fillRect(0, 0, 5, 5);
  g.generateTexture('tex_particle_gold', 5, 5);

  g.clear();
  g.fillStyle(0xf43f5e, 1);
  g.fillRect(0, 0, 5, 5);
  g.generateTexture('tex_particle_crimson', 5, 5);

  g.destroy();
}
