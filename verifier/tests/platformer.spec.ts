import { describe, expect, it } from 'vitest';
import { STAGES } from '@target-core/levels';
import {
  createStageRuntime,
  PHYSICS_CONFIG,
  stepPlatformer,
} from '@target-core/platformPhysics';
import {
  createCampaignState,
  hasNaN,
  loadStageState,
  resetCampaign,
  restartStage,
  startCampaign,
  stepCampaign,
  togglePause,
} from '@target-core/levelRunner';
import type {
  CampaignState,
  StageData,
  StageRuntime,
} from '@target-core/types';
import { computeTasInput } from './tasController';

function makeTestStage(overrides: Partial<StageData> = {}): StageData {
  return {
    id: 'test_stage',
    index: 1,
    name: 'Test Arena',
    subtitle: 'Unit Test Stage',
    width: 960,
    height: 540,
    voidY: 600,
    spawn: { x: 100, y: 372 },
    goal: { x: 860, y: 352, width: 36, height: 48 },
    platforms: [{ x: 40, y: 400, width: 840, height: 80 }],
    movingPlatforms: [],
    crumblingBlocks: [],
    spikes: [],
    crystals: [],
    checkpoints: [],
    ...overrides,
  };
}

function runSingleStageTas(stageIndex: number, maxFrames = 750): CampaignState {
  let state = loadStageState(startCampaign(createCampaignState(false)), stageIndex);
  for (let f = 0; f < maxFrames; f++) {
    const prevCleared = state.stagesCleared;
    const prevIdx = state.stageIndex;
    const input = computeTasInput(state.runtime);
    state = stepCampaign(state, input);
    if (state.stagesCleared > prevCleared || state.stageIndex !== prevIdx || state.phase === 'ALL_CLEAR') {
      return state;
    }
  }
  return state;
}

describe('Stardust Vault — 60Hz Deterministic Precision Platformer Suite (22 Tests)', () => {
  it('[Smoke] T-01: exports core modules and loads 6 valid progressive stage JSONs', () => {
    expect(typeof stepPlatformer).toBe('function');
    expect(typeof createStageRuntime).toBe('function');
    expect(typeof createCampaignState).toBe('function');
    expect(typeof startCampaign).toBe('function');
    expect(typeof loadStageState).toBe('function');
    expect(typeof stepCampaign).toBe('function');
    expect(typeof restartStage).toBe('function');
    expect(typeof resetCampaign).toBe('function');
    expect(typeof togglePause).toBe('function');

    expect(STAGES.length).toBe(6);
    STAGES.forEach((st, idx) => {
      expect(st.id).toBe(`stage_0${idx + 1}`);
      expect(st.index).toBe(idx + 1);
      expect(st.platforms.length).toBeGreaterThan(0);
      expect(st.goal.width).toBeGreaterThan(0);
      expect(Number.isFinite(st.spawn.x)).toBe(true);
      expect(Number.isFinite(st.spawn.y)).toBe(true);
    });
  });

  it('[Smoke] T-02: defines exact 60Hz PHYSICS_CONFIG constants and clean initial CampaignState', () => {
    expect(PHYSICS_CONFIG.dt).toBeCloseTo(1 / 60, 6);
    expect(PHYSICS_CONFIG.gravity).toBe(1680);
    expect(PHYSICS_CONFIG.jumpVelocity).toBe(-540);
    expect(PHYSICS_CONFIG.jumpCutMultiplier).toBe(0.45);
    expect(PHYSICS_CONFIG.coyoteFrames).toBe(6);
    expect(PHYSICS_CONFIG.jumpBufferFrames).toBe(7);
    expect(PHYSICS_CONFIG.wallSlideMaxVy).toBe(140);
    expect(PHYSICS_CONFIG.dashFrames).toBe(10);
    expect(PHYSICS_CONFIG.maxDashCharges).toBe(1);
    expect(PHYSICS_CONFIG.crumbleDecayFrames).toBe(24);
    expect(PHYSICS_CONFIG.crumbleRespawnFrames).toBe(120);

    const init = createCampaignState(false);
    expect(init.phase).toBe('TITLE');
    expect(init.deaths).toBe(0);
    expect(init.stagesCleared).toBe(0);
    expect(init.speedrunFrames).toBe(0);
    expect(hasNaN(init)).toBe(false);
  });

  it('[Physics] T-03 (REQ-01): sub-pixel stepped AABB prevents high-speed tunneling through thin 16px barriers', () => {
    const stage = makeTestStage({
      spawn: { x: 125, y: 136 },
      platforms: [
        { x: 160, y: 40, width: 16, height: 220 }, // thin 16px vertical wall
        { x: 60, y: 170, width: 220, height: 16 }, // thin 16px horizontal floor
      ],
    });
    let rt = createStageRuntime(stage);
    // Inject extreme horizontal and vertical velocities (> 25 px/frame > 16px barrier thickness!)
    rt = {
      ...rt,
      player: { ...rt.player, vx: 1800, vy: 700 },
    };
    rt = stepPlatformer(rt, { right: true });

    expect(rt.player.x + rt.player.width).toBeCloseTo(160, 1);
    expect(rt.player.y + rt.player.height).toBeCloseTo(170, 1);
    expect(Number.isFinite(rt.player.x)).toBe(true);
    expect(Number.isFinite(rt.player.y)).toBe(true);
  });

  it('[Physics] T-04 (REQ-01): integrates 1680 px/s^2 gravity, clamps fall speed, and resolves grounded landing', () => {
    const stage = makeTestStage({ spawn: { x: 120, y: 100 } });
    let rt = createStageRuntime(stage);
    rt = stepPlatformer(rt, {});
    expect(rt.player.vy).toBeGreaterThan(0);
    expect(rt.player.grounded).toBe(false);

    for (let i = 0; i < 60; i++) {
      rt = stepPlatformer(rt, {});
      expect(rt.player.vy).toBeLessThanOrEqual(PHYSICS_CONFIG.maxFallSpeed);
      if (rt.player.grounded) break;
    }
    expect(rt.player.grounded).toBe(true);
    expect(rt.player.y + rt.player.height).toBeCloseTo(400, 1);
    expect(rt.player.vy).toBe(0);
  });

  it('[Physics] T-05 (REQ-02): applies -540 px/s jump and 0.45x variable jump-cut on early button release', () => {
    const stage = makeTestStage();
    const settle = (r: StageRuntime) => stepPlatformer(r, {});

    // Full hold jump apex
    let full = settle(createStageRuntime(stage));
    expect(full.player.grounded).toBe(true);
    full = stepPlatformer(full, { jumpPressed: true, jumpHeld: true });
    expect(full.player.vy).toBeCloseTo(-540, 0);
    let minFullY = full.player.y;
    for (let i = 0; i < 30; i++) {
      full = stepPlatformer(full, { jumpHeld: true });
      if (full.player.y < minFullY) minFullY = full.player.y;
    }

    // Short hop (release jumpHeld after 4 frames)
    let shortHop = settle(createStageRuntime(stage));
    shortHop = stepPlatformer(shortHop, { jumpPressed: true, jumpHeld: true });
    for (let i = 0; i < 3; i++) {
      shortHop = stepPlatformer(shortHop, { jumpHeld: true });
    }
    const vyBeforeRelease = shortHop.player.vy;
    shortHop = stepPlatformer(shortHop, { jumpHeld: false });
    expect(Math.abs(shortHop.player.vy)).toBeLessThan(Math.abs(vyBeforeRelease) * 0.6);

    let minShortY = shortHop.player.y;
    for (let i = 0; i < 25; i++) {
      shortHop = stepPlatformer(shortHop, { jumpHeld: false });
      if (shortHop.player.y < minShortY) minShortY = shortHop.player.y;
    }

    const fullHeight = 372 - minFullY;
    const shortHeight = 372 - minShortY;
    expect(fullHeight).toBeGreaterThan(75);
    expect(shortHeight).toBeLessThan(fullHeight * 0.62);
  });

  it('[Physics] T-06 (REQ-02 / Anti-M1): grants 6-frame (100ms) Coyote Time off ledges and rejects frame 7+ air jump', () => {
    const ledgeStage = makeTestStage({
      spawn: { x: 184, y: 372 },
      platforms: [{ x: 40, y: 400, width: 160, height: 80 }], // right edge x = 200
    });

    // Case A: Jump 5 frames after walking off ledge (<= 6f coyote window) -> SUCCEEDS
    let ok = stepPlatformer(createStageRuntime(ledgeStage), {}); // grounded
    expect(ok.player.grounded).toBe(true);
    while (ok.player.grounded) {
      ok = stepPlatformer(ok, { right: true });
    }
    // Just left ground (1st airborne frame -> coyoteLeft >= 5); step 4 more airborne frames (5th total)
    for (let i = 0; i < 4; i++) {
      ok = stepPlatformer(ok, { right: true });
    }
    ok = stepPlatformer(ok, { right: true, jumpPressed: true, jumpHeld: true });
    expect(ok.player.vy).toBeLessThan(-450);

    // Case B: Wait 8 airborne frames (> 6f coyote window) -> REJECTED
    let late = stepPlatformer(createStageRuntime(ledgeStage), {});
    while (late.player.grounded) {
      late = stepPlatformer(late, { right: true });
    }
    for (let i = 0; i < 7; i++) {
      late = stepPlatformer(late, { right: true });
    }
    late = stepPlatformer(late, { right: true, jumpPressed: true, jumpHeld: true });
    expect(late.player.vy).toBeGreaterThan(0);
  });

  it('[Physics] T-07 (REQ-02): executes buffered jump within 7 frames before landing and expires old 10f press', () => {
    // Player 7px above floor -> lands on frame 5 (<= 7f buffer)
    const nearFloor = makeTestStage({ spawn: { x: 120, y: 365 } });
    let buf = createStageRuntime(nearFloor);
    buf = stepPlatformer(buf, { jumpPressed: true, jumpHeld: true }); // press while still airborne!
    expect(buf.player.grounded).toBe(false);

    let autoJumped = false;
    for (let i = 0; i < 10; i++) {
      buf = stepPlatformer(buf, { jumpHeld: true });
      if (buf.player.vy < -450) {
        autoJumped = true;
        break;
      }
    }
    expect(autoJumped).toBe(true);

    // High drop (~26 frames to land > 7f buffer) -> press on frame 1 must expire before landing
    const highDrop = makeTestStage({ spawn: { x: 120, y: 210 } });
    let exp = createStageRuntime(highDrop);
    exp = stepPlatformer(exp, { jumpPressed: true, jumpHeld: true });
    for (let i = 0; i < 35; i++) {
      exp = stepPlatformer(exp, { jumpHeld: true });
      if (exp.player.grounded) break;
    }
    expect(exp.player.grounded).toBe(true);
    expect(exp.player.vy).toBe(0);
  });

  it('[Physics] T-08 (REQ-03): clamps downward velocity to <= 140 px/s during wall-slide', () => {
    const wallStage = makeTestStage({
      spawn: { x: 280, y: 80 },
      platforms: [{ x: 300, y: 0, width: 32, height: 520 }],
    });
    let rt = createStageRuntime(wallStage);
    for (let i = 0; i < 35; i++) {
      rt = stepPlatformer(rt, { right: true });
    }
    expect(rt.player.wallSliding).toBe(true);
    expect(rt.player.vy).toBeGreaterThan(0);
    expect(rt.player.vy).toBeLessThanOrEqual(PHYSICS_CONFIG.wallSlideMaxVy + 0.01);
  });

  it('[Physics] T-09 (REQ-03): wall-jump kicks player horizontally away from wall with upward -510 px/s impulse', () => {
    const wallStage = makeTestStage({
      spawn: { x: 280, y: 160 },
      platforms: [{ x: 300, y: 0, width: 32, height: 520 }],
    });
    let rt = createStageRuntime(wallStage);
    for (let i = 0; i < 15; i++) {
      rt = stepPlatformer(rt, { right: true });
    }
    expect(rt.player.wallContact).toBe(1);

    const xAtWall = rt.player.x;
    rt = stepPlatformer(rt, { right: true, jumpPressed: true, jumpHeld: true });
    expect(rt.player.vx).toBeLessThan(-250);
    expect(rt.player.vy).toBeLessThan(-450);

    rt = stepPlatformer(rt, { jumpHeld: true });
    expect(rt.player.x).toBeLessThan(xAtWall);
  });

  it('[Physics] T-10 (REQ-04 / Anti-M2): 8-way 10f Air-Dash normalizes diagonals, blocks 2nd air-dash & recharges on Crystal', () => {
    const openStage = makeTestStage({
      spawn: { x: 200, y: 260 },
      platforms: [{ x: 20, y: 480, width: 900, height: 60 }],
      crystals: [{ id: 'cr_test', x: 345, y: 252, width: 36, height: 36 }],
    });

    // 1. Diagonal dash normalization check (10f at 520 px/s -> Euclidean distance ~ 86.67 px)
    let diag = createStageRuntime({ ...openStage, crystals: [] });
    const startX = diag.player.x;
    const startY = diag.player.y;
    diag = stepPlatformer(diag, { right: true, up: true, dashPressed: true });
    expect(diag.player.dashCharges).toBe(0);
    for (let i = 0; i < 9; i++) {
      diag = stepPlatformer(diag, {});
    }
    const dist = Math.hypot(diag.player.x - startX, diag.player.y - startY);
    expect(dist).toBeGreaterThan(80);
    expect(dist).toBeLessThan(93);

    // Attempt illegal 2nd mid-air dash without crystal -> MUST be rejected!
    const vyBeforeIllegal = diag.player.vy;
    diag = stepPlatformer(diag, { right: true, dashPressed: true });
    expect(diag.player.dashLeft).toBe(0);
    expect(diag.player.vy).toBeGreaterThanOrEqual(vyBeforeIllegal);

    // 2. Horizontal dash through Dash Crystal -> refills dashCharges to 1 mid-air!
    let crys = createStageRuntime(openStage);
    crys = stepPlatformer(crys, { right: true, dashPressed: true });
    for (let i = 0; i < 9; i++) {
      crys = stepPlatformer(crys, {});
    }
    // Passed crystal at x=345..381? Step a little further or check crystal at x=275!
    const crystalStage2 = makeTestStage({
      spawn: { x: 200, y: 260 },
      platforms: [{ x: 20, y: 480, width: 900, height: 60 }],
      crystals: [{ id: 'cr_near', x: 255, y: 252, width: 32, height: 32 }],
    });
    let c2 = createStageRuntime(crystalStage2);
    c2 = stepPlatformer(c2, { right: true, dashPressed: true });
    for (let i = 0; i < 9; i++) {
      c2 = stepPlatformer(c2, {});
    }
    expect(c2.crystals[0].active).toBe(false);
    expect(c2.player.dashCharges).toBe(1);

    // Second mid-air dash NOW succeeds!
    c2 = stepPlatformer(c2, { up: true, dashPressed: true });
    expect(c2.player.dashLeft).toBeGreaterThan(0);
    expect(c2.player.dashCharges).toBe(0);
  });

  it('[Physics] T-11 (REQ-05 / Anti-M4): moving platform carries idle grounded player horizontally & vertically', () => {
    const mpStage = makeTestStage({
      spawn: { x: 130, y: 352 },
      platforms: [],
      movingPlatforms: [
        {
          id: 'mp_carry',
          width: 100,
          height: 18,
          startX: 100,
          startY: 380,
          endX: 340,
          endY: 320,
          periodFrames: 120,
        },
      ],
    });

    let rt = createStageRuntime(mpStage);
    for (let i = 0; i < 60; i++) {
      rt = stepPlatformer(rt, {});
    }
    expect(rt.player.grounded).toBe(true);
    expect(rt.player.x).toBeGreaterThan(220);
    expect(rt.player.y).toBeLessThan(320);
  });

  it('[Physics] T-12 (REQ-05): crumbling block holds solid for 24f (0.4s), breaks for 120f (2.0s) & respawns', () => {
    const cbStage = makeTestStage({
      spawn: { x: 210, y: 272 },
      platforms: [{ x: 100, y: 440, width: 300, height: 60 }],
      crumblingBlocks: [{ id: 'cb_test', x: 190, y: 300, width: 64, height: 18 }],
    });

    let rt = createStageRuntime(cbStage);
    rt = stepPlatformer(rt, {}); // lands/touches top of cb_test -> SHAKING
    expect(rt.crumblingBlocks[0].phase).toBe('SHAKING');
    expect(rt.player.grounded).toBe(true);

    // Holds solid across remaining decay frames
    for (let i = 0; i < 22; i++) {
      rt = stepPlatformer(rt, {});
    }
    expect(rt.crumblingBlocks[0].phase).toBe('SHAKING');

    // Breaks after 24f decay -> player falls onto lower platform at y=440
    for (let i = 0; i < 5; i++) {
      rt = stepPlatformer(rt, {});
    }
    expect(rt.crumblingBlocks[0].phase).toBe('BROKEN');
    expect(rt.player.y).toBeGreaterThan(274);

    // After 120f broken timer, block respawns as INTACT
    for (let i = 0; i < 125; i++) {
      rt = stepPlatformer(rt, {});
    }
    expect(rt.crumblingBlocks[0].phase).toBe('INTACT');
  });

  it('[Physics] T-13 (REQ-06 / Anti-M3): spike hazard increments deaths and respawns at activated Checkpoint', () => {
    const hazardStage = makeTestStage({
      spawn: { x: 60, y: 372 },
      checkpoints: [{ id: 'cp_1', x: 200, y: 360, width: 24, height: 40, spawnX: 202, spawnY: 372 }],
      spikes: [{ x: 320, y: 386, width: 32, height: 14 }],
    });

    let camp: CampaignState = {
      ...startCampaign(createCampaignState(true)),
      runtime: createStageRuntime(hazardStage),
    };

    for (let i = 0; i < 120; i++) {
      camp = stepCampaign(camp, { right: true });
      if (camp.deaths > 0) break;
    }

    expect(camp.deaths).toBe(1);
    expect(camp.runtime.activeCheckpointId).toBe('cp_1');
    expect(camp.runtime.player.x).toBeCloseTo(202, 0);
    expect(camp.speedrunFrames).toBeGreaterThan(30);
  });

  it('[TAS] T-14 (REQ-07): clears Stage 01 (Vault Entrance) via deterministic 60Hz TAS with 0 deaths', () => {
    const res = runSingleStageTas(0);
    expect(res.stagesCleared).toBe(1);
    expect(res.deaths).toBe(0);
    expect(hasNaN(res)).toBe(false);
  });

  it('[TAS] T-15 (REQ-07): clears Stage 02 (Buffer Spire) via deterministic 60Hz TAS with 0 deaths', () => {
    const res = runSingleStageTas(1);
    expect(res.stagesCleared).toBe(1);
    expect(res.deaths).toBe(0);
    expect(hasNaN(res)).toBe(false);
  });

  it('[TAS] T-16 (REQ-07): clears Stage 03 (Prism Shaft) via deterministic 60Hz TAS with 0 deaths', () => {
    const res = runSingleStageTas(2);
    expect(res.stagesCleared).toBe(1);
    expect(res.deaths).toBe(0);
    expect(hasNaN(res)).toBe(false);
  });

  it('[TAS] T-17 (REQ-07): clears Stage 04 (Kinetic Bridge) via deterministic 60Hz TAS with 0 deaths', () => {
    const res = runSingleStageTas(3);
    expect(res.stagesCleared).toBe(1);
    expect(res.deaths).toBe(0);
    expect(hasNaN(res)).toBe(false);
  });

  it('[TAS] T-18 (REQ-07): clears Stage 05 (Fracture Core) via deterministic 60Hz TAS with 0 deaths', () => {
    const res = runSingleStageTas(4);
    expect(res.stagesCleared).toBe(1);
    expect(res.deaths).toBe(0);
    expect(hasNaN(res)).toBe(false);
  });

  it('[TAS] T-19 (REQ-07): clears Stage 06 (Stardust Sanctum) via deterministic 60Hz TAS with 0 deaths', () => {
    const res = runSingleStageTas(5);
    expect(res.stagesCleared).toBe(1);
    expect(res.deaths).toBe(0);
    expect(hasNaN(res)).toBe(false);
  });

  it('[TAS] T-20 (REQ-07): completes full 6-stage campaign end-to-end (stages_cleared=6, ALL_CLEAR, 0 NaN)', () => {
    let camp = startCampaign(createCampaignState(false));
    expect(camp.phase).toBe('PLAYING');

    let guard = 0;
    while (camp.phase !== 'ALL_CLEAR' && guard < 4500) {
      const input = computeTasInput(camp.runtime);
      camp = stepCampaign(camp, input);
      expect(hasNaN(camp)).toBe(false);
      guard += 1;
    }

    expect(camp.phase).toBe('ALL_CLEAR');
    expect(camp.stagesCleared).toBe(6);
    expect(camp.deaths).toBe(0);
    expect(camp.speedrunFrames).toBeGreaterThan(300);
  });

  it('[Lifecycle] T-21 (REQ-08): PAUSED freezes player physics, moving platforms, crumbling timers & speedrun clock', () => {
    let camp = loadStageState(startCampaign(createCampaignState(false)), 3); // Stage 4 moving platform
    camp = stepCampaign(camp, { right: true });
    camp = togglePause(camp);
    expect(camp.paused).toBe(true);

    const snapX = camp.runtime.player.x;
    const snapMpX = camp.runtime.movingPlatforms[0].x;
    const snapClock = camp.speedrunFrames;

    for (let i = 0; i < 30; i++) {
      camp = stepCampaign(camp, { right: true, jumpPressed: true, dashPressed: true });
    }
    expect(camp.runtime.player.x).toBe(snapX);
    expect(camp.runtime.movingPlatforms[0].x).toBe(snapMpX);
    expect(camp.speedrunFrames).toBe(snapClock);

    camp = togglePause(camp);
    expect(camp.paused).toBe(false);
    camp = stepCampaign(camp, { right: true });
    expect(camp.speedrunFrames).toBe(snapClock + 1);
  });

  it('[Lifecycle] T-22 (REQ-08): restartStage & resetCampaign leave zero state leakage and replay is bit-identical', () => {
    const runReplay = (): CampaignState => {
      let c = startCampaign(createCampaignState(false));
      for (let i = 0; i < 220; i++) {
        c = stepCampaign(c, computeTasInput(c.runtime));
      }
      return c;
    };

    const runA = runReplay();
    const runB = runReplay();
    expect(runA.speedrunFrames).toBeGreaterThan(100);
    expect(JSON.stringify(runA)).toBe(JSON.stringify(runB));

    const stageReset = restartStage({
      ...runA,
      deaths: 5,
    });
    expect(stageReset.runtime.player.x).toBe(stageReset.runtime.stage.spawn.x);
    expect(stageReset.runtime.player.vx).toBe(0);
    expect(stageReset.deaths).toBe(5); // stage restart preserves run death count

    const fullClean = resetCampaign(true);
    expect(fullClean.phase).toBe('PLAYING');
    expect(fullClean.stageIndex).toBe(0);
    expect(fullClean.stagesCleared).toBe(0);
    expect(fullClean.deaths).toBe(0);
    expect(fullClean.speedrunFrames).toBe(0);
    expect(fullClean.runtime.player.x).toBe(STAGES[0].spawn.x);
    expect(fullClean.runtime.player.dashCharges).toBe(1);
  });
});
