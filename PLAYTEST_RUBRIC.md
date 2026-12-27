# Agent & Human Playtest Rubric — Stardust Vault

## 1. Runtime Launch & Control Scheme

```bash
npm --prefix solution ci
npm --prefix solution run build
npm --prefix solution run preview -- --host 127.0.0.1 --port 4173
```

### Complete Control Scheme
| Key(s) | Action | Rule & Frame Summary |
| :---: | :--- | :--- |
| `Enter` (or click **ENTER VAULT**) | Start Campaign | Transitions `TITLE -> PLAYING` on `stage_01` |
| `A` / `D` (`ArrowLeft` / `ArrowRight`) | Run Left / Right | Target horizontal speed `240 px/s` |
| `W` / `S` (`ArrowUp` / `ArrowDown`) | Vertical Dash Aim | Combines with `A/D` for 8-direction dash aiming |
| `Space` (`Z` / `K`) | Jump / Wall-Jump | `vy = -540 px/s`; early release cuts `vy * 0.45`; `6f` Coyote Time; `7f` Jump Buffer |
| Hold Toward Wall + Airborne Fall | Wall-Slide | Clamps downward velocity to `<= 140 px/s`; press `Space` to Wall-Jump (`310, -510 px/s`) |
| `Shift` (`X` / `J`) | **8-Way Air-Dash** | `10f` zero-gravity burst at `520 px/s`; `1` charge restored on ground or Dash Crystal |
| `P` (`Escape`) | Pause / Resume | Freezes 60Hz physics, moving platforms, crumbling timers, and speedrun clock |
| `R` / `Shift+R` | Stage / Full Reset | `R` restarts current stage at checkpoint/spawn; `Shift+R` resets full 6-stage run cleanly |

### Browser Playtester Telemetry Bridge (`window.__STARDUST_VAULT__`)
`solution/` exposes a deterministic inspection/control bridge on `window.__STARDUST_VAULT__`:
- `getState()`: Live 60Hz `CampaignState` (`phase`, `paused`, `stageIndex`, `stagesCleared`, `speedrunFrames`, `deaths`, `runtime.player`, `events`).
- `start()`, `togglePause()`, `restartStage()`, `resetCampaign()`, `loadStage(idx)`, `step(input)`.

---

## 2. Five Structured Playtest Flows

### Flow 1 — Swept AABB Integrity, Variable Jump-Cut, Coyote Time (`6f`) & Jump Buffer (`7f`) (`REQ-01`, `REQ-02`)
1. Launch `solution` preview: confirm Phaser 3 renders procedural starlight vault tiles, glowing player sprite, portal, and HUD (`STAGE 1/6`, `TIME 00:00.000`, `DEATHS 0`, `DASH READY`) with `0` console, WebGL, and network 404 errors.
2. Compare a `5f` tap of `Space` (low hop via `0.45x` jump-cut) against a full hold of `Space` (`~86.8 px` apex).
3. Run off the Stage 1 ledge and press `Space` `4–5` frames after leaving the platform (`<= 6f` Coyote Time): confirm jump triggers cleanly across the gap.
4. On Stage 2, press `Space` `4–6` frames before touching a narrow landing pad (`<= 7f` Jump Buffer): confirm automatic frame-1 takeoff upon landing.

### Flow 2 — Wall-Slide (`140 px/s`) & Alternating Wall-Jump Ascent (`REQ-03`)
1. Enter Stage 3 (*Prism Shaft*): jump onto the vertical shaft wall while holding toward it.
2. Confirm downward slide speed clamps smoothly to `140 px/s` with wall-friction dust particles.
3. Press `Space` repeatedly to wall-jump back and forth up the shaft and clear the upper goal portal.

### Flow 3 — Moving Platform Carry, Checkpoints & Crumbling Blocks (`REQ-05`, `REQ-06`)
1. Enter Stage 4 (*Kinetic Bridge*): land on the oscillating platform and stand idle — confirm player `(x, y)` rides in exact lockstep with platform movement without slipping.
2. Touch the mid-stage Checkpoint beacon (`CHECKPOINT!` cue), then touch a spike hazard: confirm `deaths` increments by `1` and player respawns at the Checkpoint rather than stage start.
3. Enter Stage 5 (*Fracture Core*): step onto a crumbling block — confirm `0.4s` (`24f`) warning shake while solid, `2.0s` (`120f`) broken phase, and clean solid respawn.

### Flow 4 — 8-Direction Air-Dash & Mid-Air Crystal Recharge Chain (`REQ-04`)
1. Jump and press `Shift` + `W` + `D` (up-right diagonal): confirm normalized `10f` zero-gravity dash burst with cyan afterimage trail and HUD `DASH EMPTY` until landing.
2. Attempt a second mid-air `Shift` press before landing: confirm rejected (`0` infinite air-dash).
3. Enter Stage 6 (*Stardust Sanctum*): air-dash into the floating Dash Crystal — confirm `dashCharges` immediately refills to `1` mid-air, enabling a second consecutive air-dash across the final spike abyss.

### Flow 5 — Full 6-Stage Campaign Clear, Pause Freeze & Zero-Leak Reset (`REQ-07`, `REQ-08`)
1. Press `P` mid-jump: confirm player coordinates, moving platforms, crumbling timers, and speedrun clock freeze completely; press `P` to resume.
2. Clear Stage 6 to reach `ALL_CLEAR` (`stagesCleared === 6`): confirm final summary displays total speedrun time and death count.
3. Trigger full reset (`Shift+R` or `PLAY AGAIN`): confirm zero-leak reset to Stage 1 (`deaths = 0`, `speedrunFrames = 0`, `stagesCleared = 0`, `dashCharges = 1`).

---

## 3. Quantitative 0–100 Scoring Rubric

| ID | Evaluation Dimension | Linked Req | Max | Objective Full-Score Criteria |
| :---: | :--- | :---: | :---: | :--- |
| **R-01** | Phaser 3 Procedural Rendering, VFX & Zero Browser Errors | `REQ-01` | **15** | Procedural textures, camera follow, particles & HUD render smoothly in browser with `0` console, WebGL, and 404 errors |
| **R-02** | 60Hz Swept AABB Collision & Variable Jump-Cut (`0.45x`) | `REQ-01/02` | **10** | Zero tunneling at high speed, zero `NaN`, crisp variable jump height on early button release |
| **R-03** | Coyote Time (`6f / 100ms`) & Jump Input Buffer (`7f / ~117ms`) | `REQ-02` | **15** | Ledge grace jump works on frames `1..6` (rejected `>= 7`); buffered jump fires automatically on landing |
| **R-04** | Wall-Slide (`140 px/s`) & Wall-Jump Shaft Ascent | `REQ-03` | **15** | Wall contact clamps fall to `<= 140 px/s`; wall-jump kicks away cleanly to scale Stage 3 |
| **R-05** | 8-Way Air-Dash (`10f`, 1 Charge) & Crystal Recharge | `REQ-04` | **15** | Normalized 8-way zero-gravity burst; strictly 1 air charge until ground or Dash Crystal touch |
| **R-06** | Moving Platform Carry & Crumbling Block (`0.4s / 2.0s`) | `REQ-05` | **10** | Standing player inherits moving platform `(dx, dy)`; crumbling blocks decay in `24f` and respawn in `120f` |
| **R-07** | Spike Hazards, Checkpoints & 6-Stage Campaign Clear | `REQ-06/07` | **10** | Spikes/void increment deaths & respawn at active checkpoint; all 6 progressive JSON stages clearable (`stages_cleared = 6`) |
| **R-08** | Pause Freeze, Speedrun Timer & Zero-Leak Restart | `REQ-08` | **10** | `P` freezes physics & clock; full reset restores Stage 1 with `0` deaths, `0` timer, and `0` state leakage |
| **Total** | **Overall Playtest Score** | `REQ-01..08` | **100** | **Pass Threshold: `>= 85 / 100` AND zero blocking defects** |
