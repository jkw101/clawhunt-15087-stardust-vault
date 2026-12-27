import Phaser from 'phaser';
import { SynthAudio } from '../audio/synthAudio';
import {
  createCampaignState,
  loadStageState,
  resetCampaign,
  restartStage,
  startCampaign,
  stepCampaign,
  togglePause,
} from '../core/levelRunner';
import { PHYSICS_CONFIG } from '../core/platformPhysics';
import type { CampaignState, PlatformerEvent, PlatformerInput } from '../core/types';

export interface StardustVaultDebugApi {
  getState: () => CampaignState;
  start: () => CampaignState;
  togglePause: () => CampaignState;
  restartStage: () => CampaignState;
  resetCampaign: () => CampaignState;
  loadStage: (stageIndex: number) => CampaignState;
  step: (input?: PlatformerInput) => CampaignState;
}

declare global {
  interface Window {
    __STARDUST_VAULT__?: StardustVaultDebugApi;
  }
}

export class GameScene extends Phaser.Scene {
  public campaignState: CampaignState = createCampaignState(false);
  public latestCallout = '';
  public calloutFramesLeft = 0;

  private readonly audio = new SynthAudio();
  private worldLayer!: Phaser.GameObjects.Group;
  private fxLayer!: Phaser.GameObjects.Group;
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
    this.drawBackdrop();

    this.worldLayer = this.add.group();
    this.fxLayer = this.add.group();
    this.goalSprite = this.add.image(0, 0, 'tex_portal').setOrigin(0, 0).setDepth(5);
    this.playerSprite = this.add.image(0, 0, 'tex_player').setOrigin(0, 0).setDepth(10);

    this.bindKeyboard();
    this.registerDebugBridge();
    this.rebuildStageVisuals();
    this.syncVisuals();
  }

  private registerDebugBridge(): void {
    window.__STARDUST_VAULT__ = {
      getState: () => this.campaignState,
      start: () => {
        this.triggerUiStart();
        return this.campaignState;
      },
      togglePause: () => {
        this.campaignState = togglePause(this.campaignState);
        return this.campaignState;
      },
      restartStage: () => {
        this.campaignState = restartStage(this.campaignState);
        this.rebuildStageVisuals();
        this.syncVisuals();
        return this.campaignState;
      },
      resetCampaign: () => {
        this.campaignState = resetCampaign(true);
        this.rebuildStageVisuals();
        this.syncVisuals();
        return this.campaignState;
      },
      loadStage: (stageIndex: number) => {
        this.campaignState = loadStageState(this.campaignState, stageIndex);
        this.rebuildStageVisuals();
        this.syncVisuals();
        return this.campaignState;
      },
      step: (input: PlatformerInput = {}) => {
        this.campaignState = stepCampaign(this.campaignState, input);
        this.handleEvents(this.campaignState.events);
        if (this.renderedStageId !== this.campaignState.runtime.stage.id) {
          this.rebuildStageVisuals();
        }
        this.syncVisuals();
        return this.campaignState;
      },
    };
  }

  private drawBackdrop(): void {
    const bg = this.add.graphics().setDepth(0);
    // Subtle distant vault arches
    bg.fillStyle(0x0b1329, 0.7);
    for (let i = 0; i < 6; i++) {
      bg.fillRoundedRect(50 + i * 155, 80 + (i % 2) * 35, 92, 460, 12);
    }

    let seed = 4242;
    for (let i = 0; i < 72; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const sx = (seed % 940) + 10;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const sy = (seed % 510) + 10;
      bg.fillStyle(i % 3 === 0 ? 0x38bdf8 : 0xe2e8f0, i % 4 === 0 ? 0.8 : 0.35);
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

  private handleEvents(events: PlatformerEvent[]): void {
    this.audio.playEvents(events);
    for (const ev of events) {
      if (ev.type === 'DASH') {
        this.cameras.main.shake(90, 0.0045);
        this.spawnBurst(ev.x + 10, ev.y + 14, 'tex_particle', 10);
      } else if (ev.type === 'COYOTE_JUMP') {
        this.setCallout('COYOTE TIME JUMP!', 42);
        this.spawnBurst(ev.x + 10, ev.y + 26, 'tex_particle', 6);
      } else if (ev.type === 'BUFFERED_JUMP') {
        this.setCallout('BUFFERED JUMP!', 42);
        this.spawnBurst(ev.x + 10, ev.y + 26, 'tex_particle', 6);
      } else if (ev.type === 'WALL_JUMP') {
        this.setCallout('WALL JUMP!', 36);
        this.spawnBurst(ev.x + 10, ev.y + 14, 'tex_particle', 8);
      } else if (ev.type === 'CRYSTAL') {
        this.setCallout('CRYSTAL +1 AIR-DASH!', 48);
        this.spawnBurst(ev.x + 14, ev.y + 14, 'tex_particle_gold', 12);
      } else if (ev.type === 'CHECKPOINT') {
        this.setCallout('CHECKPOINT SAVED!', 54);
        this.spawnBurst(ev.x + 12, ev.y + 12, 'tex_particle_gold', 10);
      } else if (ev.type === 'CRUMBLE_BREAK') {
        this.cameras.main.shake(70, 0.0025);
        this.spawnBurst(ev.x + 24, ev.y + 9, 'tex_particle_gold', 8);
      } else if (ev.type === 'DEATH') {
        this.cameras.main.shake(150, 0.009);
        this.setCallout('RESPAWNED AT CHECKPOINT', 45);
        this.spawnBurst(ev.x + 10, ev.y + 14, 'tex_particle_crimson', 16);
      } else if (ev.type === 'STAGE_CLEAR') {
        this.setCallout('STAGE CLEAR!', 54);
        this.spawnBurst(ev.x + 18, ev.y + 24, 'tex_particle_gold', 16);
      } else if (ev.type === 'JUMP') {
        this.spawnBurst(ev.x + 10, ev.y + 26, 'tex_particle', 5);
      }
    }
  }

  private setCallout(msg: string, frames: number): void {
    this.latestCallout = msg;
    this.calloutFramesLeft = frames;
  }

  private spawnBurst(x: number, y: number, texKey: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const dist = 18 + (i % 3) * 10;
      const dot = this.add.image(x, y, texKey).setDepth(12);
      this.fxLayer.add(dot);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.2,
        duration: 240,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private spawnDashAfterimage(): void {
    const p = this.campaignState.runtime.player;
    const ghost = this.add
      .image(p.x, p.y, 'tex_player')
      .setOrigin(0, 0)
      .setAlpha(0.45)
      .setTint(0x38bdf8)
      .setFlipX(p.facing === -1)
      .setDepth(9);
    this.fxLayer.add(ghost);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 150,
      onComplete: () => ghost.destroy(),
    });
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
        this.setCallout('FULL CAMPAIGN RESET', 45);
      } else if (input.restartPressed && this.campaignState.phase === 'PLAYING') {
        this.campaignState = restartStage(this.campaignState);
        this.setCallout('STAGE RESTARTED', 36);
      } else if (input.pausePressed && this.campaignState.phase === 'PLAYING') {
        this.campaignState = togglePause(this.campaignState);
      } else {
        this.campaignState = stepCampaign(this.campaignState, input);
        this.handleEvents(this.campaignState.events);
        if (
          this.campaignState.phase === 'PLAYING' &&
          !this.campaignState.paused &&
          this.campaignState.runtime.player.dashLeft > 0 &&
          this.campaignState.runtime.stageFrame % 2 === 0
        ) {
          this.spawnDashAfterimage();
        }
      }

      if (this.calloutFramesLeft > 0 && !this.campaignState.paused) {
        this.calloutFramesLeft -= 1;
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
      const jitter = cb.phase === 'SHAKING' ? (rt.stageFrame % 2 === 0 ? 1.8 : -1.8) : 0;
      sp.setPosition(cb.x + jitter, cb.y);
    }
    for (const cr of rt.crystals) {
      const cImg = this.crystalSprites.get(cr.id);
      if (!cImg) continue;
      cImg.setVisible(cr.active);
      cImg.setRotation(Math.sin(rt.stageFrame * 0.08) * 0.15);
    }
    for (const cp of rt.stage.checkpoints) {
      this.checkpointSprites
        .get(cp.id)
        ?.setTexture(rt.activeCheckpointId === cp.id ? 'tex_checkpoint_on' : 'tex_checkpoint_off');
    }
  }
}
