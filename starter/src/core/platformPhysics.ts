import type {
  CrumblingBlockState,
  CrystalState,
  MovingPlatformState,
  PlatformerInput,
  PlayerState,
  StageData,
  StageRuntime,
} from './types';

export const PHYSICS_CONFIG = {
  dt: 1 / 60,
  tickHz: 60,
  playerWidth: 20,
  playerHeight: 28,
  gravity: 1680,
  maxFallSpeed: 720,
  runSpeed: 240,
  groundAccel: 2600,
  airAccel: 1800,
  groundFriction: 2800,
  jumpVelocity: -540,
  jumpCutMultiplier: 0.45,
  coyoteFrames: 6,
  jumpBufferFrames: 7,
  wallSlideMaxVy: 140,
  wallJumpVx: 310,
  wallJumpVy: -510,
  wallJumpLockFrames: 8,
  wallGraceFrames: 3,
  dashFrames: 10,
  dashSpeed: 520,
  maxDashCharges: 1,
  crumbleDecayFrames: 24,
  crumbleRespawnFrames: 120,
  crystalRespawnFrames: 180,
  spikeInsetPx: 2,
  maxSubStepPx: 4,
} as const;

export function createPlayerState(x: number, y: number): PlayerState {
  return {
    x,
    y,
    width: PHYSICS_CONFIG.playerWidth,
    height: PHYSICS_CONFIG.playerHeight,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    wallContact: 0,
    lastWallDir: 0,
    wallGraceLeft: 0,
    wallSliding: false,
    coyoteLeft: 0,
    jumpBufferLeft: 0,
    jumpCutApplied: false,
    jumpingFromGroundOrWall: false,
    wallJumpLockLeft: 0,
    dashLeft: 0,
    dashDirX: 0,
    dashDirY: 0,
    dashCharges: PHYSICS_CONFIG.maxDashCharges,
    ridingPlatformId: null,
  };
}

export function createStageRuntime(stage: StageData): StageRuntime {
  const movingPlatforms: MovingPlatformState[] = stage.movingPlatforms.map((mp) => ({
    ...mp,
    x: mp.startX,
    y: mp.startY,
    prevX: mp.startX,
    prevY: mp.startY,
    deltaX: 0,
    deltaY: 0,
  }));

  const crumblingBlocks: CrumblingBlockState[] = stage.crumblingBlocks.map((cb) => ({
    ...cb,
    phase: 'INTACT',
    timerFrames: 0,
  }));

  const crystals: CrystalState[] = stage.crystals.map((cr) => ({
    ...cr,
    active: true,
    respawnFramesLeft: 0,
  }));

  return {
    stage,
    stageFrame: 0,
    player: createPlayerState(stage.spawn.x, stage.spawn.y),
    respawnX: stage.spawn.x,
    respawnY: stage.spawn.y,
    activeCheckpointId: null,
    movingPlatforms,
    crumblingBlocks,
    crystals,
    reachedGoal: false,
    diedThisTick: false,
    events: [],
  };
}

/**
 * TODO(REQ-01..REQ-06): Advance one deterministic 60Hz platformer tick (dt = 1/60s):
 * - Sub-pixel stepped/swept AABB collision (zero tunneling)
 * - Variable jump (-540 px/s, 0.45x release cut), Coyote Time (6f), Jump Input Buffer (7f)
 * - Wall-slide (<= 140 px/s) & Wall-jump impulse
 * - 8-direction Air-Dash (10f, 520 px/s, 1 charge restored on ground/crystal)
 * - Moving platform velocity carry & Crumbling blocks (24f decay / 120f respawn)
 * - Spike/void hazards, checkpoints, and Goal Portal overlap
 */
export function stepPlatformer(
  runtime: StageRuntime,
  _input: PlatformerInput = {}
): StageRuntime {
  return { ...runtime, events: [] };
}
