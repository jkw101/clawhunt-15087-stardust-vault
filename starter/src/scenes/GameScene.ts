import Phaser from 'phaser';
import { SynthAudio } from '../audio/synthAudio';
import {
  createCampaignState,
  resetCampaign,
  restartStage,
  startCampaign,
  stepCampaign,
  togglePause,
} from '../core/levelRunner';
import { PHYSICS_CONFIG } from '../core/platformPhysics';
import type { CampaignState, PlatformerInput } from '../core/types';

export class GameScene extends Phaser.Scene {
  public campaignState: CampaignState = createCampaignState(false);
  private readonly audio = new SynthAudio();
  private worldLayer!: Phaser.GameObjects.Group;
  private playerSprite!: Phaser.GameObjects.Image;
  private goalSprite!: Phaser.GameObjects.Image;
  private movingSprites = new Map<string, Phaser.GameObjects.TileSprite>();
  private crumbleSprites = new Map<string, Phaser.GameObjects.TileSprite>();
  private crystalSprites = new Map<string, Phaser.GameObjects.Image>();
  private checkpointSprites = new Map<string, Phaser.GameObjects.Image>();
  private renderedStageId = '';

  private accumulatorSec = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private pendingJumpPress = false;
  private pendingDashPress = false;
  private pendingPausePress = false;
  private pendingRestartPress = false;
  private pendingFullReset = false;
  private pendingStartPress = false;

  constructor() {
    super('GameScene');
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#070b18');
    this.drawStarfield();

    this.worldLayer = this.add.group();
    this.goalSprite = this.add.image(0, 0, 'tex_portal').setOrigin(0, 0).setDepth(5);
    this.playerSprite = this.add.image(0, 0, 'tex_player').setOrigin(0, 0).setDepth(10);

    this.bindKeyboard();
    this.rebuildStageVisuals();
    this.syncVisuals();
  }

  private drawStarfield(): void {
    const bg = this.add.graphics().setDepth(0);
    let seed = 4242;
    for (let i = 0; i < 65; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const sx = (seed % 940) + 10;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const sy = (seed % 510) + 10;
      bg.fillStyle(i % 3 === 0 ? 0x38bdf8 : 0xe2e8f0, i % 4 === 0 ? 0.75 : 0.35);
      bg.fillRect(sx, sy, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
    }
  }

  private bindKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    this.keys = kb.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      arrowLeft: Phaser.Input.Keyboard.KeyCodes.LEFT,
      arrowRight: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      arrowUp: Phaser.Input.Keyboard.KeyCodes.UP,
      arrowDown: Phaser.Input.Keyboard.KeyCodes.DOWN,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      keyZ: Phaser.Input.Keyboard.KeyCodes.Z,
      keyK: Phaser.Input.Keyboard.KeyCodes.K,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      keyX: Phaser.Input.Keyboard.KeyCodes.X,
      keyJ: Phaser.Input.Keyboard.KeyCodes.J,
    }) as Record<string, Phaser.Input.Keyboard.Key>;

    kb.on('keydown', (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      this.audio.unlock();
      if (ev.code === 'Space' || ev.code === 'KeyZ' || ev.code === 'KeyK') {
        this.pendingJumpPress = true;
      } else if (
        ev.code === 'ShiftLeft' ||
        ev.code === 'ShiftRight' ||
        ev.code === 'KeyX' ||
        ev.code === 'KeyJ'
      ) {
        this.pendingDashPress = true;
      } else if (ev.code === 'KeyP' || ev.code === 'Escape') {
        this.pendingPausePress = true;
      } else if (ev.code === 'KeyR') {
        if (ev.shiftKey) {
          this.pendingFullReset = true;
        } else {
          this.pendingRestartPress = true;
        }
      } else if (ev.code === 'Enter') {
        this.pendingStartPress = true;
      }
    });
  }

  public triggerUiStart(): void {
    this.audio.unlock();
    if (this.campaignState.phase === 'ALL_CLEAR') {
      this.campaignState = resetCampaign(true);
    } else {
      this.campaignState = startCampaign(this.campaignState);
    }
    this.rebuildStageVisuals();
    this.syncVisuals();
  }

  private consumeInput(): PlatformerInput {
    const k = this.keys;
    const input: PlatformerInput = {
      left: Boolean(k?.left?.isDown || k?.arrowLeft?.isDown),
      right: Boolean(k?.right?.isDown || k?.arrowRight?.isDown),
      up: Boolean(k?.up?.isDown || k?.arrowUp?.isDown),
      down: Boolean(k?.down?.isDown || k?.arrowDown?.isDown),
      jumpHeld: Boolean(k?.space?.isDown || k?.keyZ?.isDown || k?.keyK?.isDown),
      jumpPressed: this.pendingJumpPress,
      dashPressed: this.pendingDashPress,
      pausePressed: this.pendingPausePress,
      restartPressed: this.pendingRestartPress,
      fullResetPressed: this.pendingFullReset,
      startPressed: this.pendingStartPress,
    };
    this.pendingJumpPress = false;
    this.pendingDashPress = false;
    this.pendingPausePress = false;
    this.pendingRestartPress = false;
    this.pendingFullReset = false;
    this.pendingStartPress = false;
    return input;
  }

  public override update(_time: number, deltaMs: number): void {
    const dtSec = Math.min(0.1, deltaMs / 1000);
    this.accumulatorSec += dtSec;

    while (this.accumulatorSec >= PHYSICS_CONFIG.dt) {
      const input = this.consumeInput();
      if (input.startPressed && this.campaignState.phase !== 'PLAYING') {
        this.triggerUiStart();
      } else if (input.fullResetPressed) {
        this.campaignState = resetCampaign(true);
      } else if (input.restartPressed && this.campaignState.phase === 'PLAYING') {
        this.campaignState = restartStage(this.campaignState);
      } else if (input.pausePressed && this.campaignState.phase === 'PLAYING') {
        this.campaignState = togglePause(this.campaignState);
      } else {
        this.campaignState = stepCampaign(this.campaignState, input);
        this.audio.playEvents(this.campaignState.events);
      }
      this.accumulatorSec -= PHYSICS_CONFIG.dt;
    }

    if (this.renderedStageId !== this.campaignState.runtime.stage.id) {
      this.rebuildStageVisuals();
    }
    this.syncVisuals();
  }

  private rebuildStageVisuals(): void {
    this.worldLayer.clear(true, true);
    this.movingSprites.clear();
    this.crumbleSprites.clear();
    this.crystalSprites.clear();
    this.checkpointSprites.clear();

    const st = this.campaignState.runtime.stage;
    this.renderedStageId = st.id;

    for (const p of st.platforms) {
      const ts = this.add.tileSprite(p.x, p.y, p.width, p.height, 'tex_tile').setOrigin(0, 0).setDepth(2);
      this.worldLayer.add(ts);
    }

    for (const s of st.spikes) {
      const sp = this.add.tileSprite(s.x, s.y, s.width, s.height, 'tex_spike').setOrigin(0, 0).setDepth(3);
      this.worldLayer.add(sp);
    }

    for (const mp of this.campaignState.runtime.movingPlatforms) {
      const ms = this.add.tileSprite(mp.x, mp.y, mp.width, mp.height, 'tex_moving').setOrigin(0, 0).setDepth(4);
      this.worldLayer.add(ms);
      this.movingSprites.set(mp.id, ms);
    }

    for (const cb of this.campaignState.runtime.crumblingBlocks) {
      const cs = this.add.tileSprite(cb.x, cb.y, cb.width, cb.height, 'tex_crumble').setOrigin(0, 0).setDepth(4);
      this.worldLayer.add(cs);
      this.crumbleSprites.set(cb.id, cs);
    }

    for (const cr of this.campaignState.runtime.crystals) {
      const img = this.add.image(cr.x + cr.width * 0.5, cr.y + cr.height * 0.5, 'tex_crystal').setDepth(5);
      this.worldLayer.add(img);
      this.crystalSprites.set(cr.id, img);
    }

    for (const cp of st.checkpoints) {
      const img = this.add.image(cp.x, cp.y, 'tex_checkpoint_off').setOrigin(0, 0).setDepth(4);
      this.worldLayer.add(img);
      this.checkpointSprites.set(cp.id, img);
    }

    this.goalSprite.setPosition(st.goal.x, st.goal.y);
  }

  private syncVisuals(): void {
    const rt = this.campaignState.runtime;
    const p = rt.player;
    this.playerSprite.setPosition(p.x, p.y);
    this.playerSprite.setTexture(p.dashCharges > 0 ? 'tex_player' : 'tex_player_empty');
    this.playerSprite.setFlipX(p.facing === -1);

    for (const mp of rt.movingPlatforms) {
      this.movingSprites.get(mp.id)?.setPosition(mp.x, mp.y);
    }
    for (const cb of rt.crumblingBlocks) {
      const sp = this.crumbleSprites.get(cb.id);
      if (!sp) continue;
      sp.setVisible(cb.phase !== 'BROKEN');
      const jitter = cb.phase === 'SHAKING' ? ((rt.stageFrame % 2 === 0 ? 1.5 : -1.5)) : 0;
      sp.setPosition(cb.x + jitter, cb.y);
    }
    for (const cr of rt.crystals) {
      this.crystalSprites.get(cr.id)?.setVisible(cr.active);
    }
    for (const cp of rt.stage.checkpoints) {
      this.checkpointSprites
        .get(cp.id)
        ?.setTexture(rt.activeCheckpointId === cp.id ? 'tex_checkpoint_on' : 'tex_checkpoint_off');
    }
  }
}
