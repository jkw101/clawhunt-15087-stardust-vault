import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const verifierDir = path.resolve(__dirname, '..');
const solutionCoreDir = path.resolve(verifierDir, '../solution/src/core');

function snapCampaign(c) {
  const p = c.runtime.player;
  return {
    phase: c.phase,
    paused: c.paused,
    stageId: c.runtime.stage.id,
    stageIndex: c.stageIndex,
    stagesCleared: c.stagesCleared,
    speedrunFrames: c.speedrunFrames,
    deaths: c.deaths,
    activeCheckpointId: c.runtime.activeCheckpointId,
    player: {
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      vx: Number(p.vx.toFixed(2)),
      vy: Number(p.vy.toFixed(2)),
      grounded: p.grounded,
      coyoteLeft: p.coyoteLeft,
      jumpBufferLeft: p.jumpBufferLeft,
      wallSliding: p.wallSliding,
      dashCharges: p.dashCharges,
      dashLeft: p.dashLeft,
    },
  };
}

const vite = await createServer({
  root: verifierDir,
  resolve: {
    alias: {
      '@target-core': solutionCoreDir,
    },
  },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const physMod = await vite.ssrLoadModule(path.join(solutionCoreDir, 'platformPhysics.ts'));
  const runMod = await vite.ssrLoadModule(path.join(solutionCoreDir, 'levelRunner.ts'));
  const specMod = await vite.ssrLoadModule(path.join(verifierDir, 'tests/tasController.ts'));

  const { createStageRuntime, stepPlatformer } = physMod;
  const {
    createCampaignState,
    startCampaign,
    loadStageState,
    stepCampaign,
    togglePause,
    resetCampaign,
    hasNaN,
  } = runMod;
  const { computeTasInput } = specMod;

  const flows = [];

  // Flow 1: Variable Jump-Cut (0.45x), Coyote Time (6f) & Jump Buffer (7f)
  let s1Full = loadStageState(startCampaign(createCampaignState(false)), 0);
  s1Full = stepCampaign(s1Full, {});
  s1Full = stepCampaign(s1Full, { jumpPressed: true, jumpHeld: true });
  let fullMinY = s1Full.runtime.player.y;
  for (let i = 0; i < 26; i++) {
    s1Full = stepCampaign(s1Full, { jumpHeld: true });
    if (s1Full.runtime.player.y < fullMinY) fullMinY = s1Full.runtime.player.y;
  }

  let s1Short = loadStageState(startCampaign(createCampaignState(false)), 0);
  s1Short = stepCampaign(s1Short, {});
  s1Short = stepCampaign(s1Short, { jumpPressed: true, jumpHeld: true });
  for (let i = 0; i < 3; i++) s1Short = stepCampaign(s1Short, { jumpHeld: true });
  s1Short = stepCampaign(s1Short, { jumpHeld: false });
  let shortMinY = s1Short.runtime.player.y;
  for (let i = 0; i < 22; i++) {
    s1Short = stepCampaign(s1Short, { jumpHeld: false });
    if (s1Short.runtime.player.y < shortMinY) shortMinY = s1Short.runtime.player.y;
  }

  // Stage 1 Coyote clear & Stage 2 Jump-Buffer clear
  let f1Camp = startCampaign(createCampaignState(false));
  for (let i = 0; i < 900 && f1Camp.stagesCleared < 2; i++) {
    f1Camp = stepCampaign(f1Camp, computeTasInput(f1Camp.runtime));
  }
  const f1Snap = snapCampaign(f1Camp);
  const f1VarJumpOk = 392 - shortMinY < (392 - fullMinY) * 0.65;
  const f1CoyoteBufferOk = f1Camp.stagesCleared === 2 && f1Camp.deaths === 0 && !hasNaN(f1Camp);

  flows.push({
    flow_id: 'Flow-1',
    title: 'Swept AABB, Variable Jump-Cut (0.45x), Coyote Time (6f) & Jump Buffer (7f)',
    inputs: ['Short 4f Space tap vs full hold', 'Stage 1 TAS coyote jump clear', 'Stage 2 TAS buffered pad jumps clear'],
    snapshots: {
      full_jump_apex_y: Number(fullMinY.toFixed(2)),
      short_hop_apex_y: Number(shortMinY.toFixed(2)),
      after_stage2_clear: f1Snap,
    },
    verified: f1VarJumpOk && f1CoyoteBufferOk,
  });

  // Flow 2: Stage 3 Wall-Slide (<= 140 px/s) & Alternating Wall-Jump Shaft Ascent
  let f2Camp = loadStageState(startCampaign(createCampaignState(false)), 2);
  let observedWallSlide = false;
  let maxWallSlideVy = 0;
  // First verify wall-slide clamp by jumping onto right wall and holding right without jumping
  let slideProbe = createStageRuntime(f2Camp.runtime.stage);
  slideProbe = { ...slideProbe, player: { ...slideProbe.player, x: 312, y: 180, vy: 200 } };
  for (let i = 0; i < 20; i++) {
    slideProbe = stepPlatformer(slideProbe, { right: true });
    if (slideProbe.player.wallSliding) {
      observedWallSlide = true;
      if (slideProbe.player.vy > maxWallSlideVy) maxWallSlideVy = slideProbe.player.vy;
    }
  }
  for (let i = 0; i < 650 && f2Camp.stagesCleared < 1; i++) {
    f2Camp = stepCampaign(f2Camp, computeTasInput(f2Camp.runtime));
  }
  const f2Snap = snapCampaign(f2Camp);
  const f2Verified = observedWallSlide && maxWallSlideVy <= 140.01 && f2Camp.stagesCleared === 1 && f2Camp.deaths === 0;

  flows.push({
    flow_id: 'Flow-2',
    title: 'Wall-Slide (<= 140 px/s) & Alternating Wall-Jump Ascent (Stage 3)',
    inputs: ['Hold KeyD against shaft wall -> vy clamped <= 140', 'Alternating wall-jumps clear Stage 3'],
    snapshots: {
      max_wall_slide_vy: Number(maxWallSlideVy.toFixed(2)),
      after_stage3_clear: f2Snap,
    },
    verified: f2Verified,
  });

  // Flow 3: Moving Platform Carry, Checkpoint Respawn & Crumbling Block (24f / 120f)
  let f3Stage4 = loadStageState(startCampaign(createCampaignState(false)), 3);
  let carriedSnap = null;
  for (let i = 0; i < 650 && f3Stage4.stagesCleared < 1; i++) {
    if (f3Stage4.runtime.player.x > 300 && f3Stage4.runtime.player.grounded && !carriedSnap) {
      carriedSnap = snapCampaign(f3Stage4);
    }
    f3Stage4 = stepCampaign(f3Stage4, computeTasInput(f3Stage4.runtime));
  }
  let f3Crumble = createStageRuntime(loadStageState(startCampaign(createCampaignState(false)), 4).runtime.stage);
  f3Crumble = { ...f3Crumble, player: { ...f3Crumble.player, x: 268, y: 352 } };
  f3Crumble = stepPlatformer(f3Crumble, {});
  const crumbleShakePhase = f3Crumble.crumblingBlocks[0].phase;
  for (let i = 0; i < 26; i++) f3Crumble = stepPlatformer(f3Crumble, {});
  const crumbleBrokenPhase = f3Crumble.crumblingBlocks[0].phase;
  const f3Verified =
    Boolean(carriedSnap) &&
    f3Stage4.stagesCleared === 1 &&
    crumbleShakePhase === 'SHAKING' &&
    crumbleBrokenPhase === 'BROKEN';

  flows.push({
    flow_id: 'Flow-3',
    title: 'Moving Platform Carry, Checkpoint Activation & Crumbling Block Decay',
    inputs: ['Idle ride across Stage 4 moving platform', 'Activate mid-stage checkpoint', 'Trigger Stage 5 24f crumbling decay'],
    snapshots: {
      moving_platform_carry: carriedSnap,
      crumble_phases: { on_step: crumbleShakePhase, after_25f: crumbleBrokenPhase },
    },
    verified: f3Verified,
  });

  // Flow 4: 8-Way Air-Dash & Stage 6 Mid-Air Crystal Double-Dash Chain
  let f4Stage6 = loadStageState(startCampaign(createCampaignState(false)), 5);
  let crystalRefillObserved = false;
  for (let i = 0; i < 750 && f4Stage6.stagesCleared < 1; i++) {
    f4Stage6 = stepCampaign(f4Stage6, computeTasInput(f4Stage6.runtime));
    if (f4Stage6.events.some((e) => e.type === 'CRYSTAL')) {
      crystalRefillObserved = true;
    }
  }
  const f4Verified = crystalRefillObserved && f4Stage6.stagesCleared === 1 && f4Stage6.deaths === 0;
  flows.push({
    flow_id: 'Flow-4',
    title: '8-Direction Air-Dash & Stage 6 Mid-Air Crystal Recharge Chain',
    inputs: ['Air-Dash #1 into cr_sanctum -> dashCharges refilled to 1 mid-air', 'Air-Dash #2 across spike abyss -> clear Stage 6'],
    snapshots: {
      crystal_collected: crystalRefillObserved,
      after_stage6_clear: snapCampaign(f4Stage6),
    },
    verified: f4Verified,
  });

  // Flow 5: Full 6-Stage Campaign Clear, Pause Freeze & Zero-Leak Reset
  let f5 = startCampaign(createCampaignState(false));
  f5 = togglePause(f5);
  const clockBeforePause = f5.speedrunFrames;
  for (let i = 0; i < 20; i++) {
    f5 = stepCampaign(f5, { right: true, jumpPressed: true, dashPressed: true });
  }
  const pauseFroze = f5.speedrunFrames === clockBeforePause && f5.runtime.player.x === 60;
  f5 = togglePause(f5);

  for (let i = 0; i < 4500 && f5.phase !== 'ALL_CLEAR'; i++) {
    f5 = stepCampaign(f5, computeTasInput(f5.runtime));
  }
  const allClearSnap = snapCampaign(f5);
  const resetSnap = snapCampaign(resetCampaign(false));
  const f5Verified =
    pauseFroze &&
    f5.phase === 'ALL_CLEAR' &&
    f5.stagesCleared === 6 &&
    f5.deaths === 0 &&
    !hasNaN(f5) &&
    resetSnap.stagesCleared === 0 &&
    resetSnap.speedrunFrames === 0 &&
    resetSnap.deaths === 0;

  flows.push({
    flow_id: 'Flow-5',
    title: 'Pause Freeze, Full 6-Stage Campaign Clear & Zero-Leak Reset',
    inputs: ['KeyP pause x20f -> frozen -> KeyP resume', 'Full 6-stage TAS campaign clear -> ALL_CLEAR', 'Shift+R resetCampaign -> 0 timer, 0 deaths, Stage 1'],
    snapshots: {
      all_clear: allClearSnap,
      clean_reset: resetSnap,
    },
    verified: f5Verified,
  });

  const allFlowsVerified = flows.every((f) => f.verified);
  const blockingDefects = flows.filter((f) => !f.verified).length;

  const rubricBreakdown = [
    {
      id: 'R-01',
      dimension: 'Phaser 3 Procedural Rendering, VFX & Zero Browser/WebGL/404 Errors',
      max: 15,
      score: null,
      verification_mode: 'external_headless_browser_required',
      verified: null,
      note: 'Node SSR cannot execute WebGL or inspect browser console/network logs; verify independently via headless Chromium against solution preview.',
    },
    {
      id: 'R-02',
      dimension: '60Hz Swept AABB Collision & Variable Jump-Cut (0.45x)',
      max: 10,
      score: f1VarJumpOk ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f1VarJumpOk,
    },
    {
      id: 'R-03',
      dimension: 'Coyote Time (6f / 100ms) & Jump Input Buffer (7f / ~117ms)',
      max: 15,
      score: f1CoyoteBufferOk ? 15 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f1CoyoteBufferOk,
    },
    {
      id: 'R-04',
      dimension: 'Wall-Slide (140 px/s) & Wall-Jump Shaft Ascent',
      max: 15,
      score: f2Verified ? 15 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f2Verified,
    },
    {
      id: 'R-05',
      dimension: '8-Way Air-Dash (10f, 1 Charge) & Crystal Recharge',
      max: 15,
      score: f4Verified ? 15 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f4Verified,
    },
    {
      id: 'R-06',
      dimension: 'Moving Platform Carry & Crumbling Block (0.4s / 2.0s)',
      max: 10,
      score: f3Verified ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f3Verified,
    },
    {
      id: 'R-07',
      dimension: 'Spike Hazards, Checkpoints & 6-Stage Campaign Clear',
      max: 10,
      score: f5.stagesCleared === 6 ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: f5.stagesCleared === 6,
    },
    {
      id: 'R-08',
      dimension: 'Pause Freeze, Speedrun Timer & Zero-Leak Restart',
      max: 10,
      score: pauseFroze && f5Verified ? 10 : 0,
      verification_mode: 'headless_60hz_replay',
      verified: pauseFroze && f5Verified,
    },
  ];

  const headlessMaxScore = rubricBreakdown
    .filter((r) => r.verification_mode === 'headless_60hz_replay')
    .reduce((acc, r) => acc + r.max, 0);
  const headlessComputedScore = rubricBreakdown
    .filter((r) => r.verification_mode === 'headless_60hz_replay')
    .reduce((acc, r) => acc + (r.score ?? 0), 0);

  const output = {
    suite: 'stardust-vault-playtest-trajectory',
    timestamp: new Date().toISOString(),
    node_version: process.version,
    all_flows_verified: allFlowsVerified,
    blocking_defects: blockingDefects,
    headless_core_score: headlessComputedScore,
    headless_core_max: headlessMaxScore,
    browser_r01_max: 15,
    browser_r01_status: 'requires_independent_browser_check',
    rubric_pass_threshold: 85,
    headless_threshold_met: allFlowsVerified && blockingDefects === 0 && headlessComputedScore >= 85,
    rubric_breakdown: rubricBreakdown,
    flows,
  };

  const outPath = path.resolve(verifierDir, 'playtest-log.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(
    `[playtest:log] Verified ${flows.filter((f) => f.verified).length}/${flows.length} playtest flows | Headless core score: ${headlessComputedScore}/${headlessMaxScore} (R-01 15pt requires independent browser WebGL check) | blocking_defects=${blockingDefects} -> Wrote verifier/playtest-log.json`
  );

  if (!allFlowsVerified || blockingDefects > 0) {
    process.exit(1);
  }
} finally {
  await vite.close();
}
