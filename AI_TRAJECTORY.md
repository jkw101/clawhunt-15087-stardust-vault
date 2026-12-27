# AI Engineering Trajectory & Playtest Verification — Stardust Vault

This document records the engineering trajectory from specification to verified Phaser 3 reference implementation, deterministic 6-stage TAS verification, and playtest feedback resolution.

---

## Phase 1 — Headless-Decoupled Phaser 3 Architecture (`TASK.md`)
- Separated pure TypeScript `60Hz` platforming physics and 6-stage campaign state (`src/core/types.ts`, `levels.ts`, `platformPhysics.ts`, `levelRunner.ts`) from Phaser 3 rendering and WebAudio (`src/render/proceduralTextures.ts`, `src/scenes/BootScene.ts`, `GameScene.ts`, `HudScene.ts`, `src/audio/synthAudio.ts`).
- Embedded all 6 progressive stage layouts as pure JSON modules (`assets/levels/stage_01.json`–`stage_06.json`), enabling zero-network loading in both browser bundles and headless Vitest TAS tests.

## Phase 2 — Starter Scaffold (`starter/`)
- Built a compilable Phaser 3 + Vite + TypeScript baseline (`npm --prefix starter run build` -> exit `0`) including all 6 stage JSONs, procedural pixel/vector texture generation via `Graphics.generateTexture()`, `BootScene`/`GameScene`/`HudScene`, inline SVG data-URI favicon (`0` browser 404s), and keyboard controls.
- Left `platformPhysics.ts` and `levelRunner.ts` step functions as clean `TODO(REQ-01..08)` stubs so smoke tests (`T-01`, `T-02`) pass (`2/2`) while all 20 physics/TAS tests (`T-03`–`T-22`) fail (`0/20`, exit `1`).

## Phase 3 — Reference Physics Core, 6-Stage TAS Verification & Phaser Presentation (`solution/`)
- Implemented sub-pixel stepped AABB collision, variable jump-cut (`0.45x`), Coyote Time (`6f`), Jump Input Buffer (`7f`), wall-slide (`140 px/s`) + wall-jump, 8-way air-dash (`10f`) + crystal recharge, moving platform carry, crumbling blocks (`24f` decay / `120f` respawn), spike/void death + checkpoint respawn, speedrun timer, pause freeze, and zero-leak campaign reset.
- Authored deterministic 60Hz TAS input tapes clearing all 6 progressive stages (`stages_cleared = 6`, `nan_detected = false`).

## Phase 4 — Playtest Feedback, Reproducible Snapshots & Defect Fixes

Reproducible 60Hz trajectories and state snapshots for all 5 rubric flows (`Flow-1`–`Flow-5`) are generated deterministically via:
```bash
npm --prefix verifier run playtest:log
```
which writes [`verifier/playtest-log.json`](./verifier/playtest-log.json) (using explicitly pinned `vite@6.2.0`).

1. **Feedback #1 (Spike Hitbox Fairness on Ledge Corners — Verified in `Flow-1` & `T-13`)**:
   - *Observation*: Raw full-tile spike AABBs clipped the player's trailing heel pixel when jumping off adjacent pads in Stage 2.
   - *Fix*: Inset lethal spike collision boxes by a `2px` fairness bevel while keeping visual spike triangles crisp, preserving lethal center hits (`T-13` & `Anti-M3`) without phantom corner deaths.
2. **Feedback #2 (Downward Moving Platform Detachment — Verified in `Flow-3` & `T-11`)**:
   - *Observation*: Riding a downward-moving platform briefly toggled `grounded = false` for 1 tick, flickering HUD `DASH` status.
   - *Fix*: Applied platform `(deltaX, deltaY)` carry directly to riders detected on the top surface prior to gravity integration (`Flow-3.snapshots.moving_platform_carry` & `T-11`).
3. **Feedback #3 (Diagonal Dash Speed Normalization & Zero Console/404 Hygiene — Verified in `Flow-4` & Browser)**:
   - *Observation*: Unnormalized `(1, -1)` diagonal dashes traveled `1.414x` faster than horizontal dashes; missing favicon caused a `/favicon.ico` 404 in headless Chromium.
   - *Fix*: Normalized diagonal dash vectors by `1 / Math.SQRT2` (`~367.7 px/s` per axis, `520 px/s` Euclidean magnitude) and embedded an inline SVG `<link rel="icon" ...>` in `starter/index.html` and `solution/index.html`.

### Quantitative Playtest Rubric Evaluation (`verifier/playtest-log.json` + Independent Browser Verification)

`npm --prefix verifier run playtest:log` derives `R-02`–`R-08` (`85 / 85` points max) dynamically from live 60Hz assertions (`blocking_defects` computed dynamically, ISO `timestamp` recorded) and separates `R-01` (`15` points) for independent browser WebGL verification:

| Rubric ID | Dimension | Max | Measured | Verification Mode & Evidence |
| :---: | :--- | :---: | :---: | :--- |
| `R-01` | Phaser 3 Procedural Rendering, VFX & `0` Browser/WebGL/404 Errors | 15 | **15** *(browser)* | **Independent Headless Chromium WebGL Preview**: 200 OK local bundle assets, inline SVG `link[rel=icon]`, `0` console/WebGL/404 errors |
| `R-02` | 60Hz Swept AABB Collision & Variable Jump-Cut (`0.45x`) | 10 | **10** | Dynamic (`playtest-log.json` `Flow-1` variable hop apex & `T-03..05`) |
| `R-03` | Coyote Time (`6f / 100ms`) & Jump Input Buffer (`7f / ~117ms`) | 15 | **15** | Dynamic (`playtest-log.json` `Flow-1` coyote & buffer snapshots + `T-06..07`) |
| `R-04` | Wall-Slide (`140 px/s`) & Wall-Jump Shaft Ascent | 15 | **15** | Dynamic (`playtest-log.json` `Flow-2` Stage 3 climb + `T-08..09`) |
| `R-05` | 8-Way Air-Dash (`10f`, 1 Charge) & Crystal Recharge | 15 | **15** | Dynamic (`playtest-log.json` `Flow-4` single-charge gate & crystal chain + `T-10`) |
| `R-06` | Moving Platform Carry & Crumbling Block (`0.4s / 2.0s`) | 10 | **10** | Dynamic (`playtest-log.json` `Flow-3` platform carry & crumble cycle + `T-11..12`) |
| `R-07` | Spike Hazards, Checkpoints & 6-Stage Campaign Clear | 10 | **10** | Dynamic (`playtest-log.json` `Flow-5` `stagesCleared = 6` + `T-13..20`) |
| `R-08` | Pause Freeze, Speedrun Timer & Zero-Leak Restart | 10 | **10** | Dynamic (`playtest-log.json` `Flow-5` pause freeze & clean reset + `T-21..22`) |
| **Subtotal (Headless)** | **Automated 60Hz Core (`R-02..R-08`)** | **85** | **85** | **Computed dynamically in `verifier/playtest-log.json` (`blocking_defects: 0`)** |
| **Combined Total** | **Headless Core + Independent Browser `R-01` (`Pass >= 85 / 100`)** | **100** | **100** | **Headless `85/85` + Independent Chromium WebGL `R-01` `15/15`** |
