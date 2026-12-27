# Verification Matrix — Requirements, Tests, Mutations & Rubric Mapping

This matrix maps every requirement in [`TASK.md`](./TASK.md) (`REQ-01`–`REQ-08`) and every benchmark Acceptance Criterion (`AC 1`–`AC 5`) to deterministic Vitest tests in [`verifier/tests/platformer.spec.ts`](./verifier/tests/platformer.spec.ts), anti-cheat negative mutants in [`verifier/scripts/run-mutations.mjs`](./verifier/scripts/run-mutations.mjs), and playtest criteria in [`PLAYTEST_RUBRIC.md`](./PLAYTEST_RUBRIC.md).

---

## 1. Requirement-to-Test & Rubric Traceability (`REQ-01` – `REQ-08`)

| Req ID | Specification Summary | Automated Vitest IDs (`verifier/`) | Rubric Item | Objective Pass Condition |
| :---: | :--- | :--- | :---: | :--- |
| **`REQ-01`** | 60Hz deterministic sub-stepped/swept AABB physics (`gravity=1680`, `runSpeed=240`, zero tunneling, zero `NaN`) | `T-01` (Smoke), `T-02` (Smoke), `T-03`, `T-04` | `R-01`, `R-02` | `starter/` passes `T-01..02` (`2/2`); `solution/` prevents `1800 px/s` thin-wall tunneling & lands cleanly with `nan_detected: false` |
| **`REQ-02`** | Jump (`-540 px/s`), variable jump-cut (`0.45x`), Coyote Time (`6f / 100ms`) & Jump Buffer (`7f / ~117ms`) | `T-05`, `T-06`, `T-07` | `R-02`, `R-03` | Early release lowers apex; ledge jump succeeds at `<= 6f` & fails at `>= 7f` (`Anti-M1`); `<= 7f` pre-land press auto-jumps |
| **`REQ-03`** | Wall-slide (`140 px/s` terminal fall) & Wall-jump (`310, -510 px/s`) | `T-08`, `T-09` | `R-04` | Holding toward wall clamps `vy <= 140`; wall-jump reverses horizontal direction and gains vertical elevation |
| **`REQ-04`** | 8-direction `10f` Air-Dash (`520 px/s`, 1 charge) & Dash Crystal mid-air recharge | `T-10` | `R-05` | Cardinal & `1/√2` diagonal zero-gravity burst; 2nd mid-air dash rejected (`Anti-M2`) unless Dash Crystal collected |
| **`REQ-05`** | Moving platforms (frame delta carry) & Crumbling blocks (`24f` decay / `120f` respawn) | `T-11`, `T-12` | `R-06` | Idle rider inherits moving platform `(dx, dy)` (`Anti-M4`); crumbling block holds `24f`, breaks at `25f`, respawns after `120f` |
| **`REQ-06`** | Spike hazards, void abyss death counter & mid-stage Checkpoint respawn | `T-13` | `R-07` | Overlapping spike increments `deaths` and respawns at activated checkpoint while preserving speedrun clock (`Anti-M3`) |
| **`REQ-07`** | 6 progressive level JSONs (`stage_01..06.json`), deterministic TAS clears & `ALL_CLEAR` (`stages_cleared: 6`) | `T-14`, `T-15`, `T-16`, `T-17`, `T-18`, `T-19`, `T-20` | `R-07` | Deterministic 60Hz TAS scripts clear each of Stages 1–6 individually and full 6-stage campaign (`stages_cleared === 6`) |
| **`REQ-08`** | Lifecycle phases (`TITLE/PLAYING/ALL_CLEAR`), `PAUSED` freeze & zero-leak `restartStage` / `resetCampaign` | `T-21`, `T-22` | `R-08` | Pause freezes physics/platforms/timer; `resetCampaign` restores `0` deaths, `0` timer, Stage 1, and bit-identical replay |

---

## 2. Full Test Catalog (`T-01` – `T-22`)

| Test ID | Category | Expected on `starter/` | Expected on `solution/` | Assertion Target |
| :---: | :---: | :---: | :---: | :--- |
| `T-01` | Smoke | **PASS** | **PASS** | Core module exports & 6 valid level JSON schemas (`stage_01..06`) |
| `T-02` | Smoke | **PASS** | **PASS** | `PHYSICS_CONFIG` constants (`60Hz`, `1680`, `-540`, `0.45`, `6f`, `7f`, `140`, `10f`) & initial `CampaignState` |
| `T-03` | Physics (`REQ-01`) | FAIL | **PASS** | High-speed `1800 px/s` swept/sub-stepped AABB prevents thin-wall/floor tunneling (`0` `NaN`) |
| `T-04` | Physics (`REQ-01`) | FAIL | **PASS** | Gravity acceleration (`1680 px/s^2`), terminal fall clamp & grounded flag resolution |
| `T-05` | Physics (`REQ-02`) | FAIL | **PASS** | Primary jump (`-540 px/s`) vs variable jump-cut (`0.45x` upward velocity cut on release) |
| `T-06` | Physics (`REQ-02`) | FAIL | **PASS** | Coyote Time (`6f`): ledge jump succeeds on frame `5`, rejected on frame `8`, no double-jump |
| `T-07` | Physics (`REQ-02`) | FAIL | **PASS** | Jump Input Buffer (`7f`): pre-landing press within `7f` auto-jumps on touch; expired `10f` press does not |
| `T-08` | Physics (`REQ-03`) | FAIL | **PASS** | Wall-slide clamps downward speed to `<= 140 px/s` when pressing into wall |
| `T-09` | Physics (`REQ-03`) | FAIL | **PASS** | Wall-jump launches away from wall (`vx` away, `vy = -510 px/s`) |
| `T-10` | Physics (`REQ-04`) | FAIL | **PASS** | 8-direction `10f` Air-Dash, single-charge gate & mid-air Dash Crystal recharge |
| `T-11` | Physics (`REQ-05`) | FAIL | **PASS** | Moving platform carries grounded player horizontally and vertically without slip |
| `T-12` | Physics (`REQ-05`) | FAIL | **PASS** | Crumbling block holds solid for `24f` (`0.4s`), breaks for `120f` (`2.0s`), then respawns |
| `T-13` | Physics (`REQ-06`) | FAIL | **PASS** | Spike hazard & void death increment `deaths` and respawn at active Checkpoint |
| `T-14` | TAS (`REQ-07`) | FAIL | **PASS** | Stage 01 (*Vault Entrance*) deterministic 60Hz TAS clear |
| `T-15` | TAS (`REQ-07`) | FAIL | **PASS** | Stage 02 (*Buffer Spire*) deterministic 60Hz TAS clear |
| `T-16` | TAS (`REQ-07`) | FAIL | **PASS** | Stage 03 (*Prism Shaft*) deterministic 60Hz TAS clear |
| `T-17` | TAS (`REQ-07`) | FAIL | **PASS** | Stage 04 (*Kinetic Bridge*) deterministic 60Hz TAS clear |
| `T-18` | TAS (`REQ-07`) | FAIL | **PASS** | Stage 05 (*Fracture Core*) deterministic 60Hz TAS clear |
| `T-19` | TAS (`REQ-07`) | FAIL | **PASS** | Stage 06 (*Stardust Sanctum*) deterministic 60Hz TAS clear |
| `T-20` | TAS (`REQ-07`) | FAIL | **PASS** | Full 6-stage campaign clear (`stages_cleared: 6`, `phase === 'ALL_CLEAR'`, `nan_detected: false`) |
| `T-21` | Lifecycle (`REQ-08`) | FAIL | **PASS** | `PAUSED` freezes player, moving platforms, crumbling timers & `speedrunFrames` |
| `T-22` | Lifecycle (`REQ-08`) | FAIL | **PASS** | Zero-leak `resetCampaign` & bit-identical 60Hz deterministic replay |

---

## 3. Anti-Cheat Negative Mutation Suite (`npm --prefix verifier run test:mutations`)

Machine-generated into [`verifier/mutations-report.json`](./verifier/mutations-report.json) and automatically cross-checked against this table by `npm --prefix verifier run check:hygiene`:

| Mutant ID | Injected Fault | Target Defect Class | Catching Tests | Required Verifier Outcome |
| :---: | :--- | :--- | :--- | :---: |
| **`M1`** | Zero out Coyote Time (`coyoteLeft = 0` on ledge leave) | Missing `100ms / 6f` ledge grace window | `T-06`, `T-14`, `T-20` | Verifier **FAILS** (Mutant Caught) |
| **`M2`** | Disable single air-dash charge gate (`dashCharges <= 0` bypassed) | Infinite air-dash exploit bypassing platforming | `T-10` | Verifier **FAILS** (Mutant Caught) |
| **`M3`** | Ignore spike hazard overlap (`checkSpikeDeath` disabled) | Invulnerable walk-through on lethal spikes | `T-13` | Verifier **FAILS** (Mutant Caught) |
| **`M4`** | Drop moving-platform `(deltaX, deltaY)` carry transfer | Player slides off moving platforms into void | `T-11`, `T-19`, `T-20` | Verifier **FAILS** (Mutant Caught) |
