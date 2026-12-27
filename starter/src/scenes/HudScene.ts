import Phaser from 'phaser';
import type { GameScene } from './GameScene';

export function formatSpeedrunTime(frames: number): string {
  const totalMs = Math.floor((frames * 1000) / 60);
  const mins = Math.floor(totalMs / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export class HudScene extends Phaser.Scene {
  private stageText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private statsText!: Phaser.GameObjects.Text;
  private modalContainer!: Phaser.GameObjects.Container;
  private modalTitle!: Phaser.GameObjects.Text;
  private modalBody!: Phaser.GameObjects.Text;
  private modalButtonLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('HudScene');
  }

  public create(): void {
    const bar = this.add.graphics();
    bar.fillStyle(0x090f1f, 0.84);
    bar.fillRoundedRect(16, 10, 928, 38, 8);
    bar.lineStyle(1, 0x38bdf8, 0.35);
    bar.strokeRoundedRect(16, 10, 928, 38, 8);

    this.stageText = this.add.text(28, 20, 'STAGE 1/6 — Vault Entrance', {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#38bdf8',
    });

    this.timerText = this.add
      .text(480, 20, 'TIME 00:00.000', {
        fontFamily: 'Consolas, monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fef08a',
      })
      .setOrigin(0.5, 0);

    this.statsText = this.add
      .text(932, 20, 'DEATHS 0  |  DASH READY', {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(1, 0);

    this.add
      .text(
        480,
        520,
        'WASD/Arrows: Move & Aim  •  Space: Jump / Wall-Jump  •  Shift: 8-Way Air-Dash  •  P: Pause  •  R: Restart',
        {
          fontFamily: 'Segoe UI, sans-serif',
          fontSize: '11.5px',
          color: '#94a3b8',
          backgroundColor: 'rgba(9,15,31,0.78)',
          padding: { x: 10, y: 4 },
        }
      )
      .setOrigin(0.5, 0.5);

    const panel = this.add.graphics();
    panel.fillStyle(0x070d1c, 0.92);
    panel.fillRoundedRect(-230, -95, 460, 190, 12);
    panel.lineStyle(1.5, 0x38bdf8, 0.6);
    panel.strokeRoundedRect(-230, -95, 460, 190, 12);

    this.modalTitle = this.add
      .text(0, -62, 'STARDUST VAULT', {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    this.modalBody = this.add
      .text(
        0,
        -12,
        'Starter Scaffold Ready\nImplement src/core/platformPhysics.ts & levelRunner.ts to enable 60Hz platforming.',
        {
          fontFamily: 'Segoe UI, sans-serif',
          fontSize: '13px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 410 },
        }
      )
      .setOrigin(0.5);

    const btnBg = this.add
      .rectangle(0, 52, 200, 38, 0x38bdf8, 1)
      .setInteractive({ useHandCursor: true });
    this.modalButtonLabel = this.add
      .text(0, 52, 'ENTER VAULT [ENTER]', {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#04121f',
      })
      .setOrigin(0.5);

    btnBg.on('pointerdown', () => {
      const gameScene = this.scene.get('GameScene') as GameScene;
      gameScene.triggerUiStart();
    });

    this.modalContainer = this.add.container(480, 270, [
      panel,
      this.modalTitle,
      this.modalBody,
      btnBg,
      this.modalButtonLabel,
    ]);
  }

  public override update(): void {
    const gameScene = this.scene.get('GameScene') as GameScene;
    const st = gameScene.campaignState;
    const stage = st.runtime.stage;
    const dashReady = st.runtime.player.dashCharges > 0;

    this.stageText.setText(`STAGE ${stage.index}/6 — ${stage.name}`);
    this.timerText.setText(`TIME ${formatSpeedrunTime(st.speedrunFrames)}`);
    this.statsText.setText(`DEATHS ${st.deaths}  |  ${dashReady ? 'DASH READY' : 'DASH SPENT'}`);

    if (st.phase === 'TITLE') {
      this.modalContainer.setVisible(true);
      this.modalTitle.setText('STARDUST VAULT');
      this.modalButtonLabel.setText('ENTER VAULT [ENTER]');
    } else if (st.phase === 'ALL_CLEAR') {
      this.modalContainer.setVisible(true);
      this.modalTitle.setText('VAULT CONQUERED!');
      this.modalBody.setText(
        `6/6 Stages Cleared\nFinal Speedrun Time: ${formatSpeedrunTime(st.speedrunFrames)}  •  Deaths: ${st.deaths}`
      );
      this.modalButtonLabel.setText('RUN AGAIN [ENTER]');
    } else if (st.paused) {
      this.modalContainer.setVisible(true);
      this.modalTitle.setText('PAUSED');
      this.modalBody.setText(`${stage.name} — ${stage.subtitle}\nPress [P] to resume.`);
      this.modalButtonLabel.setText('PAUSED [P]');
    } else {
      this.modalContainer.setVisible(false);
    }
  }
}
