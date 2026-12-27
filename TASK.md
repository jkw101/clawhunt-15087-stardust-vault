# TASK: Stardust Vault — Phaser 3 Expert Precision Platformer Benchmark

## 1. Problem Overview

Build **Stardust Vault** (`星尘飞跃`), a complete, playable, and deterministically verifiable **Expert-difficulty 2D Precision Platformer** powered by **Phaser 3 (`3.87.0`)**, **TypeScript (`5.8.2`)**, and **Vite (`6.2.0`)**.

Starting from `starter/` (which provides the Vite + TypeScript + Phaser 3 scene architecture `BootScene` / `GameScene` / `HudScene`, procedural pixel/vector texture generator `proceduralTextures.ts`, all 6 progressive level JSONs `assets/levels/stage_01.json`–`stage_06.json`, HUD overlay, and keyboard bindings, while leaving the 60Hz swept-AABB physics, advanced movement, dynamic entities, and campaign runner unimplemented), deliver a complete reference game in `solution/` satisfying **`REQ-01` through `REQ-08`**.

To enable both 60 FPS WebGL/Canvas gameplay and headless GPU-free Tool-Assisted Speedrun (TAS) verification, all simulation physics and campaign state transitions MUST be decoupled in pure TypeScript under `src/core/` (`platformPhysics.ts`, `levelRunner.ts`, `levels.ts`, `types.ts`) with zero top-level Phaser or DOM dependencies.

---

## 2. Core Functional Requirements (`REQ-01` – `REQ-08`)

### `REQ-01`: Fixed 60Hz Sub-Pixel Swept/Stepped AABB Physics & Zero Tunneling
- **Fixed Timestep**: Simulation advances in discrete ticks of `PHYSICS_CONFIG.dt = 1 / 60` seconds (`60Hz`). For identical initial state and per-frame `PlatformerInput` sequences, `stepPlatformer` and `stepCampaign` MUST be 100% deterministic (zero `Math.random()` or wall-clock `Date.now()` in `src/core/`) and never emit `NaN` or `Infinity`.
- **Swept/Sub-Stepped AABB Collision**:
  - Player hitbox has `width = 20`, `height = 28` (`x, y` denote top-left corner in world pixels).
  - High-speed motion (including `520 px/s` dashes and `>= 1800 px/s` stress velocities) is sub-stepped along X and Y axes (`maxSubStepPx = 4`) against all active solid AABBs (static platforms, moving platforms, and intact/shaking crumbling blocks) so the player **never tunnels** through thin `16px` floors or walls.
  - Horizontal Run: target speed `runSpeed = 240 px/s` with responsive ground/air acceleration and friction; Gravity: `gravity = 1680 px/s^2`, clamped to `maxFallSpeed = 720 px/s`.

### `REQ-02`: Variable Jump, Coyote Time (`6f / 100ms`) & Jump Input Buffer (`7f / ~117ms`)
- **Primary Jump**: Jumping from ground (or within Coyote Time) sets `vy = -540` (`px/s`), clears `grounded = false`, and consumes remaining coyote frames so a single ground leave cannot grant a mid-air double-jump.
- **Variable Jump-Cut (`0.45x`)**: Releasing the jump button (`jumpHeld === false`) while rising (`vy < 0`) during an active jump (not mid-dash) multiplies `vy` by `jumpCutMultiplier = 0.45` at most once per jump, enabling precision low hops.
- **Coyote Time (`coyoteFrames = 6`, `100ms` at 60Hz)**: Walking or falling off a ledge without jumping initializes `coyoteLeft = 6`, decrementing by `1` per airborne frame. Pressing jump while `coyoteLeft > 0` executes a full jump (`vy = -540`); once `coyoteLeft === 0` (frame `7+` off the ledge), unassisted air jumps are rejected.
- **Jump Input Buffer (`jumpBufferFrames = 7`, `~117ms` at 60Hz)**: Pressing `jumpPressed` while airborne initializes `jumpBufferLeft = 7`, decrementing by `1` per frame. If the player lands on solid ground while `jumpBufferLeft > 0`, a full jump (`vy = -540`) triggers automatically on that landing frame and clears the buffer.

### `REQ-03`: Wall-Slide (`140 px/s` Clamp) & Wall-Jump Impulse
- **Wall-Slide**: When airborne, not dashing, touching a solid wall on the left (`wallContact === -1`) or right (`wallContact === +1`), holding horizontal input toward that wall, and falling (`vy > 0`), vertical speed is clamped to `wallSlideMaxVy = 140` (`px/s`).
- **Wall-Jump**: Pressing `jumpPressed` while airborne and touching a solid wall (`wallContact = -1 | +1`, or within a `3f` wall-grace window) launches the player away from the wall with `vx = -wallContact * 310` (`px/s`) and `vy = -510` (`px/s`), applying `wallJumpLockFrames = 8` of reduced horizontal override so players can climb vertical shafts cleanly.

### `REQ-04`: 8-Direction Air-Dash (`10f`) & Dash Recharge Crystals
- **8-Way Dash**: Pressing `dashPressed` when `dashCharges > 0` and not currently dashing consumes `1` charge (`dashCharges -= 1`) and initiates a `10`-frame burst (`dashFrames = 10`) at `dashSpeed = 520` (`px/s`).
  - Direction `(dx, dy)` is determined from held directional inputs (`left/right`, `up/down`), defaulting to `(facing, 0)` when no direction is held; diagonal vectors `(±1, ±1)` are normalized by `1 / Math.SQRT2`.
  - During `dashLeft > 0`, gravity is suspended (`0`), and velocity follows the dash vector until `dashLeft` reaches `0` (or an axis hits a solid wall).
- **Charge Restoration**: `maxDashCharges = 1`. `dashCharges` restores to `1` immediately when `grounded === true` OR when overlapping an active **Dash Crystal** (`crystal`, which deactivates for `crystalRespawnFrames = 180` / `3.0s` before reappearing). Attempting to dash mid-air with `dashCharges === 0` MUST be rejected.

### `REQ-05`: Moving Platforms (Velocity Carry) & Crumbling Blocks (`0.4s` / `2.0s`)
- **Moving Platforms**: Oscillate deterministically along `[startX, startY] <-> [endX, endY]` according to stage `periodFrames`. When the player stands grounded on top of a moving platform, the platform's exact per-frame displacement `(deltaX, deltaY)` is carried onto the player (`player.x += deltaX`, `player.y += deltaY`, collision-checked) so the player rides smoothly without slipping.
- **Crumbling Blocks**: Start `INTACT` (solid). When the player lands/stands on top of an `INTACT` crumbling block, it transitions to `SHAKING` for `crumbleDecayFrames = 24` (`0.4s` at 60Hz, remaining solid during those `24` frames), then transitions to `BROKEN` (non-solid) for `crumbleRespawnFrames = 120` (`2.0s` at 60Hz), after which it returns to `INTACT` once free of player overlap.

### `REQ-06`: Spike Hazards, Void Abyss & Checkpoints
- Touching any **Spike Hazard** AABB (`spikes`, inset fairly by `2px` forgiveness margin) or falling past `stage.voidY` triggers player death: increments `deaths += 1`, emits a `DEATH` event, resets dynamic crumbling blocks and crystals to active, and respawns the player cleanly at the active **Checkpoint** (or stage initial `spawn` if no checkpoint has been touched) with `dashCharges = 1`, `vx = 0`, `vy = 0` while **preserving** cumulative `speedrunFrames` and `deaths`.
- Overlapping a **Checkpoint** (`checkpoints`) updates the stage respawn point to that checkpoint's coordinates and emits `CHECKPOINT`.

### `REQ-07`: Six Progressive Original Stages (`stage_01..06.json`), Speedrun Timer & TAS Clearability
- Load and run 6 progressive original stages from `assets/levels/stage_01.json` through `assets/levels/stage_06.json`:
  1. `stage_01` (*Vault Entrance*): Fundamental run, variable jump height, and Coyote Time ledge gap.
  2. `stage_02` (*Buffer Spire*): Narrow pads over spike beds testing Jump Input Buffering.
  3. `stage_03` (*Prism Shaft*): Vertical wall-slide (`140 px/s`) and alternating wall-jump ascent.
  4. `stage_04` (*Kinetic Bridge*): Moving platform velocity carry across void chasms + mid-stage checkpoint.
  5. `stage_05` (*Fracture Core*): Crumbling bridge (`0.4s` decay / `2.0s` respawn) + 8-direction air-dash.
  6. `stage_06` (*Stardust Sanctum*): Expert finale combining moving platform, wall-jump, mid-air dash crystal recharge chain, crumbling landing, and final Vault Portal.
- Reaching the stage **Goal Portal** (`goal` AABB) increments `stagesCleared` and advances to the next stage (or transitions to `phase = 'ALL_CLEAR'` upon clearing Stage 6). `speedrunFrames` increments by `1` on every unpaused `PLAYING` tick.

### `REQ-08`: Lifecycle Phases, Pause Freeze & Zero-Leak Restart
- Phases: `'TITLE' | 'PLAYING' | 'ALL_CLEAR'` plus `paused: boolean`.
- Toggling pause (`P` / `togglePause`) freezes all physics, moving platforms, crumbling timers, and `speedrunFrames`.
- `restartStage(state)` resets the current stage cleanly; `resetCampaign(startPlaying?)` resets back to Stage 1 with `deaths = 0`, `speedrunFrames = 0`, `stagesCleared = 0`, initial spawn, and zero residual state.

---

## 3. Required Core Module Contract (`src/core/`)

`verifier/` imports the following headless API from `src/core/`:
- `src/core/levels.ts`: `STAGES` (readonly 6-element array of `StageData` loaded from `assets/levels/stage_01..06.json`).
- `src/core/platformPhysics.ts`: `PHYSICS_CONFIG`, `createStageRuntime(stage)`, `stepPlatformer(runtime, input)`.
- `src/core/levelRunner.ts`: `createCampaignState(startPlaying?)`, `startCampaign(state)`, `loadStageState(state, stageIndex)`, `togglePause(state)`, `restartStage(state)`, `resetCampaign(startPlaying?)`, `stepCampaign(state, input)`, `hasNaN(state)`.

---

## 4. Controls, Phaser 3 Visuals & Objective Acceptance Thresholds

- **Controls**: `A/D` or `ArrowLeft/ArrowRight` Move • `W/S` or `ArrowUp/ArrowDown` Dash Aim • `Space` (or `Z`/`K`) Jump / Hold for Higher Jump / Wall-Jump • `Shift` (or `X`/`J`) 8-Way Air-Dash • `P` Pause • `R` Restart Stage (`Shift+R` Full Run Reset) • `Enter` Start from Title.
- **Acceptance Thresholds**:
  1. `starter/` builds (`exit 0`) and `test:starter` exits `1` (`2/2` smoke PASS, `0/20` physics PASS).
  2. `solution/` builds (`exit 0`) and `test:solution` exits `0` (`22/22` PASS), writing `verifier/report.json` with `{"total":22,"passed":22,"failed":0,"stages_cleared":6,"nan_detected":false}`.
  3. `test:mutations` catches `4/4` anti-cheat mutants (`M1` no coyote frames, `M2` infinite air-dash, `M3` ignore spike death, `M4` no moving-platform carry) and writes `verifier/mutations-report.json` (`exit 0`).
  4. `playtest:log` verifies `5/5` flows dynamically (`85/85` headless core score, `R-01` browser WebGL separated, `blocking_defects: 0`) and `check:hygiene` passes (`exit 0`).
  5. Browser preview renders all Phaser 3 procedural textures, HUD, and particles with **`0` console, WebGL, and 404 errors**.
