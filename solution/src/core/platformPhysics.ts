import type {
  CrumblingBlockState,
  CrystalState,
  MovingPlatformState,
  PlatformerEvent,
  PlatformerInput,
  PlayerState,
  Rect,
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

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(target, current + maxDelta);
  if (current > target) return Math.max(target, current - maxDelta);
  return current;
}

function buildSolidRects(
  stage: StageData,
  movingPlatforms: MovingPlatformState[],
  crumblingBlocks: CrumblingBlockState[]
): Rect[] {
  const solids: Rect[] = [...stage.platforms, ...movingPlatforms];
  for (const cb of crumblingBlocks) {
    if (cb.phase !== 'BROKEN') {
      solids.push(cb);
    }
  }
  return solids;
}

function moveAxisWithCollision(
  player: PlayerState,
  delta: number,
  axis: 'x' | 'y',
  solids: Rect[]
): boolean {
  if (Math.abs(delta) < 1e-9) return false;
  if (axis === 'x') {
    player.x += delta;
  } else {
    player.y += delta;
  }

  let collided = false;
  for (const s of solids) {
    if (!rectsOverlap(player, s)) continue;
    collided = true;
    if (axis === 'x') {
      if (delta > 0) {
        player.x = s.x - player.width;
      } else {
        player.x = s.x + s.width;
      }
    } else {
      if (delta > 0) {
        player.y = s.y - player.height;
      } else {
        player.y = s.y + s.height;
      }
    }
  }
  return collided;
}

function moveSubStepped(
  player: PlayerState,
  totalDx: number,
  totalDy: number,
  solids: Rect[]
): { hitX: boolean; hitFloor: boolean; hitCeiling: boolean } {
  const maxDist = Math.max(Math.abs(totalDx), Math.abs(totalDy));
  const steps = Math.max(1, Math.ceil(maxDist / PHYSICS_CONFIG.maxSubStepPx));
  const stepDx = totalDx / steps;
  const stepDy = totalDy / steps;

  let hitX = false;
  let hitFloor = false;
  let hitCeiling = false;

  for (let i = 0; i < steps; i++) {
    if (!hitX && moveAxisWithCollision(player, stepDx, 'x', solids)) {
      hitX = true;
    }
    if (!hitFloor && !hitCeiling && moveAxisWithCollision(player, stepDy, 'y', solids)) {
      if (stepDy > 0) {
        hitFloor = true;
      } else if (stepDy < 0) {
        hitCeiling = true;
      }
    }
  }
  return { hitX, hitFloor, hitCeiling };
}

function applyMovingPlatformCarry(
  player: PlayerState,
  movingPlatforms: MovingPlatformState[],
  solidRects: Rect[]
): void {
  if (player.vy < 0 || player.dashLeft > 0) return;

  for (const mp of movingPlatforms) {
    const wasRidingThis = player.ridingPlatformId === mp.id;
    const standingOnPrevTop =
      Math.abs(player.y + player.height - mp.prevY) <= 1.5 &&
      player.x + player.width > mp.prevX + 0.5 &&
      player.x < mp.prevX + mp.width - 0.5;

    if (wasRidingThis || standingOnPrevTop) {
      const staticSolids = solidRects.filter((r) => r !== mp);
      moveAxisWithCollision(player, mp.deltaX, 'x', staticSolids);
      player.y = mp.y - player.height;
      moveAxisWithCollision(player, 0, 'y', staticSolids);
      player.grounded = true;
      player.ridingPlatformId = mp.id;
      return;
    }
  }
}

function detectSupport(
  player: PlayerState,
  stage: StageData,
  movingPlatforms: MovingPlatformState[],
  crumblingBlocks: CrumblingBlockState[]
): {
  grounded: boolean;
  surfaceTop: number;
  movingPlatformId: string | null;
  crumblingBlock: CrumblingBlockState | null;
} {
  if (player.vy < -0.01) {
    return { grounded: false, surfaceTop: 0, movingPlatformId: null, crumblingBlock: null };
  }

  const feetProbe: Rect = {
    x: player.x + 0.5,
    y: player.y + player.height,
    width: player.width - 1.0,
    height: 0.25,
  };

  for (const mp of movingPlatforms) {
    if (rectsOverlap(feetProbe, mp) && player.y + player.height <= mp.y + 1.5) {
      return { grounded: true, surfaceTop: mp.y, movingPlatformId: mp.id, crumblingBlock: null };
    }
  }

  for (const cb of crumblingBlocks) {
    if (
      cb.phase !== 'BROKEN' &&
      rectsOverlap(feetProbe, cb) &&
      player.y + player.height <= cb.y + 1.5
    ) {
      return { grounded: true, surfaceTop: cb.y, movingPlatformId: null, crumblingBlock: cb };
    }
  }

  for (const p of stage.platforms) {
    if (rectsOverlap(feetProbe, p) && player.y + player.height <= p.y + 1.5) {
      return { grounded: true, surfaceTop: p.y, movingPlatformId: null, crumblingBlock: null };
    }
  }

  return { grounded: false, surfaceTop: 0, movingPlatformId: null, crumblingBlock: null };
}

function detectWallContact(player: PlayerState, solids: Rect[]): -1 | 0 | 1 {
  if (player.grounded) return 0;

  const leftProbe: Rect = {
    x: player.x - 1.2,
    y: player.y + 3,
    width: 1.2,
    height: player.height - 6,
  };
  const rightProbe: Rect = {
    x: player.x + player.width,
    y: player.y + 3,
    width: 1.2,
    height: player.height - 6,
  };

  for (const s of solids) {
    if (rectsOverlap(rightProbe, s)) return 1;
    if (rectsOverlap(leftProbe, s)) return -1;
  }
  return 0;
}

function tryInitiateDash(
  player: PlayerState,
  input: PlatformerInput,
  stageFrame: number,
  events: PlatformerEvent[]
): boolean {
  if (!input.dashPressed || player.dashLeft > 0) return false;
  if (player.dashCharges <= 0) return false;

  player.dashCharges -= 1;
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (dx === 0 && dy === 0) {
    dx = player.facing;
  }
  const mag = Math.hypot(dx, dy) || 1;
  player.dashDirX = dx / mag;
  player.dashDirY = dy / mag;
  player.dashLeft = PHYSICS_CONFIG.dashFrames;
  player.vx = player.dashDirX * PHYSICS_CONFIG.dashSpeed;
  player.vy = player.dashDirY * PHYSICS_CONFIG.dashSpeed;
  player.grounded = false;
  player.wallSliding = false;
  player.coyoteLeft = 0;
  player.jumpingFromGroundOrWall = false;
  player.ridingPlatformId = null;

  events.push({ type: 'DASH', frame: stageFrame, x: player.x, y: player.y });
  return true;
}

function checkSpikeDeath(player: PlayerState, spikes: Rect[]): boolean {
  const inset = PHYSICS_CONFIG.spikeInsetPx;
  for (const s of spikes) {
    const lethalBox: Rect = {
      x: s.x + inset,
      y: s.y + inset,
      width: Math.max(2, s.width - inset * 2),
      height: Math.max(2, s.height - inset),
    };
    if (rectsOverlap(player, lethalBox)) {
      return true;
    }
  }
  return false;
}

export function stepPlatformer(
  runtime: StageRuntime,
  input: PlatformerInput = {}
): StageRuntime {
  const stage = runtime.stage;
  const stageFrame = runtime.stageFrame + 1;
  const events: PlatformerEvent[] = [];
  let player: PlayerState = { ...runtime.player };
  let respawnX = runtime.respawnX;
  let respawnY = runtime.respawnY;
  let activeCheckpointId = runtime.activeCheckpointId;

  // 1. Update crystals respawn timers
  const crystals: CrystalState[] = runtime.crystals.map((cr) => {
    if (cr.active) return { ...cr };
    const nextLeft = cr.respawnFramesLeft - 1;
    if (nextLeft <= 0) {
      return { ...cr, active: true, respawnFramesLeft: 0 };
    }
    return { ...cr, respawnFramesLeft: nextLeft };
  });

  // 2. Advance existing crumbling block decay/respawn timers
  const crumblingBlocks: CrumblingBlockState[] = runtime.crumblingBlocks.map((cb) => {
    const next = { ...cb };
    if (next.phase === 'SHAKING') {
      next.timerFrames -= 1;
      if (next.timerFrames <= 0) {
        next.phase = 'BROKEN';
        next.timerFrames = PHYSICS_CONFIG.crumbleRespawnFrames;
        events.push({ type: 'CRUMBLE_BREAK', frame: stageFrame, x: next.x, y: next.y });
      }
    } else if (next.phase === 'BROKEN') {
      next.timerFrames -= 1;
      if (next.timerFrames <= 0 && !rectsOverlap(player, next)) {
        next.phase = 'INTACT';
        next.timerFrames = 0;
      }
    }
    return next;
  });

  // 3. Advance moving platforms & carry standing player
  const movingPlatforms: MovingPlatformState[] = runtime.movingPlatforms.map((mp) => {
    const cycle = (stageFrame % mp.periodFrames) / mp.periodFrames;
    const t = 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
    const nextX = mp.startX + (mp.endX - mp.startX) * t;
    const nextY = mp.startY + (mp.endY - mp.startY) * t;
    return {
      ...mp,
      prevX: mp.x,
      prevY: mp.y,
      x: nextX,
      y: nextY,
      deltaX: nextX - mp.x,
      deltaY: nextY - mp.y,
    };
  });

  const solidRects = buildSolidRects(stage, movingPlatforms, crumblingBlocks);
  applyMovingPlatformCarry(player, movingPlatforms, solidRects);

  const wasGrounded = player.grounded;

  // 4. Update facing & jump input buffer
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir > 0) player.facing = 1;
  else if (moveDir < 0) player.facing = -1;

  if (input.jumpPressed) {
    player.jumpBufferLeft = PHYSICS_CONFIG.jumpBufferFrames;
  } else if (player.jumpBufferLeft > 0) {
    player.jumpBufferLeft -= 1;
  }

  // 5. Dash or standard platforming physics
  tryInitiateDash(player, input, stageFrame, events);

  let jumpedThisTick = false;

  if (player.dashLeft > 0) {
    player.vx = player.dashDirX * PHYSICS_CONFIG.dashSpeed;
    player.vy = player.dashDirY * PHYSICS_CONFIG.dashSpeed;
    player.dashLeft -= 1;
    if (player.dashLeft === 0 && player.vy < -240) {
      player.vy = -240;
    }
  } else {
    player.wallContact = detectWallContact(player, solidRects);
    if (player.wallContact !== 0) {
      player.lastWallDir = player.wallContact;
      player.wallGraceLeft = PHYSICS_CONFIG.wallGraceFrames;
    } else if (player.wallGraceLeft > 0) {
      player.wallGraceLeft -= 1;
    }

    // Primary Jump / Coyote Jump / Wall-Jump
    if (player.jumpBufferLeft > 0) {
      if (player.grounded || player.coyoteLeft > 0) {
        const isCoyote = !player.grounded && player.coyoteLeft > 0;
        const isBuffered = !input.jumpPressed;
        player.vy = PHYSICS_CONFIG.jumpVelocity;
        player.grounded = false;
        player.coyoteLeft = 0;
        player.jumpBufferLeft = 0;
        player.jumpCutApplied = false;
        player.jumpingFromGroundOrWall = true;
        player.ridingPlatformId = null;
        jumpedThisTick = true;
        events.push({
          type: isCoyote ? 'COYOTE_JUMP' : isBuffered ? 'BUFFERED_JUMP' : 'JUMP',
          frame: stageFrame,
          x: player.x,
          y: player.y,
        });
      } else if (
        !player.grounded &&
        input.jumpPressed &&
        (player.wallContact !== 0 || player.wallGraceLeft > 0)
      ) {
        const wDir = player.wallContact !== 0 ? player.wallContact : player.lastWallDir;
        if (wDir !== 0) {
          player.vx = -wDir * PHYSICS_CONFIG.wallJumpVx;
          player.vy = PHYSICS_CONFIG.wallJumpVy;
          player.facing = (-wDir) as 1 | -1;
          player.wallJumpLockLeft = PHYSICS_CONFIG.wallJumpLockFrames;
          player.wallGraceLeft = 0;
          player.wallSliding = false;
          player.jumpBufferLeft = 0;
          player.jumpCutApplied = false;
          player.jumpingFromGroundOrWall = true;
          jumpedThisTick = true;
          events.push({ type: 'WALL_JUMP', frame: stageFrame, x: player.x, y: player.y });
        }
      }
    }

    // Variable jump-cut on button release
    if (
      player.jumpingFromGroundOrWall &&
      !player.jumpCutApplied &&
      player.vy < 0 &&
      !input.jumpHeld
    ) {
      player.vy *= PHYSICS_CONFIG.jumpCutMultiplier;
      player.jumpCutApplied = true;
    }

    // Horizontal run acceleration & friction
    if (player.wallJumpLockLeft > 0) {
      player.wallJumpLockLeft -= 1;
      if (moveDir !== 0) {
        player.vx = approach(
          player.vx,
          moveDir * PHYSICS_CONFIG.runSpeed,
          600 * PHYSICS_CONFIG.dt
        );
      }
    } else if (moveDir !== 0) {
      const accel = player.grounded ? PHYSICS_CONFIG.groundAccel : PHYSICS_CONFIG.airAccel;
      player.vx = approach(
        player.vx,
        moveDir * PHYSICS_CONFIG.runSpeed,
        accel * PHYSICS_CONFIG.dt
      );
    } else {
      const decel = player.grounded
        ? PHYSICS_CONFIG.groundFriction
        : PHYSICS_CONFIG.airAccel * 0.55;
      player.vx = approach(player.vx, 0, decel * PHYSICS_CONFIG.dt);
    }

    // Gravity & 140 px/s Wall-Slide terminal clamp
    if (!player.grounded && !jumpedThisTick) {
      player.vy = Math.min(
        PHYSICS_CONFIG.maxFallSpeed,
        player.vy + PHYSICS_CONFIG.gravity * PHYSICS_CONFIG.dt
      );
    }

    const pressingIntoWall =
      (player.wallContact === 1 && Boolean(input.right)) ||
      (player.wallContact === -1 && Boolean(input.left));
    if (!player.grounded && pressingIntoWall && player.vy > 0) {
      player.wallSliding = true;
      if (player.vy > PHYSICS_CONFIG.wallSlideMaxVy) {
        player.vy = PHYSICS_CONFIG.wallSlideMaxVy;
      }
    } else {
      player.wallSliding = false;
    }
  }

  // 6. Sub-pixel stepped AABB movement
  const { hitX, hitFloor, hitCeiling } = moveSubStepped(
    player,
    player.vx * PHYSICS_CONFIG.dt,
    player.vy * PHYSICS_CONFIG.dt,
    solidRects
  );
  if (hitX) {
    player.vx = 0;
  }
  if (hitCeiling && player.vy < 0) {
    player.vy = 0;
  }
  if (hitFloor && player.vy > 0) {
    player.vy = 0;
  }

  // 7. Ground support, Coyote Time assignment & Landing Buffered Jump
  const support = detectSupport(player, stage, movingPlatforms, crumblingBlocks);
  if (support.grounded && player.dashLeft === 0) {
    player.y = support.surfaceTop - player.height;
    if (!wasGrounded) {
      events.push({ type: 'LAND', frame: stageFrame, x: player.x, y: player.y });
    }
    if (support.crumblingBlock && support.crumblingBlock.phase === 'INTACT') {
      support.crumblingBlock.phase = 'SHAKING';
      support.crumblingBlock.timerFrames = PHYSICS_CONFIG.crumbleDecayFrames;
      events.push({
        type: 'CRUMBLE_START',
        frame: stageFrame,
        x: support.crumblingBlock.x,
        y: support.crumblingBlock.y,
      });
    }

    if (!wasGrounded && player.jumpBufferLeft > 0) {
      // Buffered jump triggers immediately upon touching solid ground!
      player.vy = PHYSICS_CONFIG.jumpVelocity;
      player.grounded = false;
      player.coyoteLeft = 0;
      player.jumpBufferLeft = 0;
      player.jumpCutApplied = false;
      player.jumpingFromGroundOrWall = true;
      player.dashCharges = PHYSICS_CONFIG.maxDashCharges;
      player.ridingPlatformId = null;
      events.push({ type: 'BUFFERED_JUMP', frame: stageFrame, x: player.x, y: player.y });
    } else {
      player.grounded = true;
      player.vy = 0;
      player.wallSliding = false;
      player.wallContact = 0;
      player.jumpingFromGroundOrWall = false;
      player.ridingPlatformId = support.movingPlatformId;
      player.dashCharges = PHYSICS_CONFIG.maxDashCharges;
      player.coyoteLeft = PHYSICS_CONFIG.coyoteFrames;
    }
  } else {
    player.grounded = false;
    player.ridingPlatformId = null;
    if (!wasGrounded && player.coyoteLeft > 0) {
      player.coyoteLeft -= 1;
    }
    player.wallContact = detectWallContact(player, solidRects);
    if (player.wallContact !== 0) {
      player.lastWallDir = player.wallContact;
      player.wallGraceLeft = PHYSICS_CONFIG.wallGraceFrames;
      const pressingWall =
        (player.wallContact === 1 && Boolean(input.right)) ||
        (player.wallContact === -1 && Boolean(input.left));
      if (pressingWall && player.vy > 0 && player.dashLeft === 0) {
        player.wallSliding = true;
        if (player.vy > PHYSICS_CONFIG.wallSlideMaxVy) {
          player.vy = PHYSICS_CONFIG.wallSlideMaxVy;
        }
      }
    }
  }

  // 8. Dash Recharge Crystals
  for (const cr of crystals) {
    if (cr.active && rectsOverlap(player, cr)) {
      cr.active = false;
      cr.respawnFramesLeft = PHYSICS_CONFIG.crystalRespawnFrames;
      player.dashCharges = PHYSICS_CONFIG.maxDashCharges;
      events.push({ type: 'CRYSTAL', frame: stageFrame, x: cr.x, y: cr.y });
    }
  }

  // 9. Mid-stage Checkpoints
  for (const cp of stage.checkpoints) {
    if (activeCheckpointId !== cp.id && rectsOverlap(player, cp)) {
      activeCheckpointId = cp.id;
      respawnX = cp.spawnX;
      respawnY = cp.spawnY;
      events.push({ type: 'CHECKPOINT', frame: stageFrame, x: cp.x, y: cp.y });
    }
  }

  // 10. Spike Hazards & Abyss Void Death -> Checkpoint Respawn
  if (checkSpikeDeath(player, stage.spikes) || player.y > stage.voidY) {
    events.push({ type: 'DEATH', frame: stageFrame, x: player.x, y: player.y });
    player = createPlayerState(respawnX, respawnY);
    for (const cb of crumblingBlocks) {
      cb.phase = 'INTACT';
      cb.timerFrames = 0;
    }
    for (const cr of crystals) {
      cr.active = true;
      cr.respawnFramesLeft = 0;
    }
    return {
      stage,
      stageFrame,
      player,
      respawnX,
      respawnY,
      activeCheckpointId,
      movingPlatforms,
      crumblingBlocks,
      crystals,
      reachedGoal: false,
      diedThisTick: true,
      events,
    };
  }

  // 11. Stage Goal Portal
  const reachedGoal = rectsOverlap(player, stage.goal);
  if (reachedGoal) {
    events.push({ type: 'STAGE_CLEAR', frame: stageFrame, x: stage.goal.x, y: stage.goal.y });
  }

  return {
    stage,
    stageFrame,
    player,
    respawnX,
    respawnY,
    activeCheckpointId,
    movingPlatforms,
    crumblingBlocks,
    crystals,
    reachedGoal,
    diedThisTick: false,
    events,
  };
}
