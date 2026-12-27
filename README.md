# Stardust Vault (`星尘飞跃`) — Phaser 3 Expert Precision Platformer Benchmark

**Stardust Vault** is a self-contained, MIT-licensed **Expert-difficulty Phaser 3 (`3.87.0`) 2D Precision Platformer** benchmark engineered for AI coding-agent training, evaluation, and reproducible game verification.

It includes the original specification ([`TASK.md`](./TASK.md)), a compilable Phaser 3 starter scaffold with procedural pixel/vector textures and 6 progressive level JSONs ([`starter/`](./starter)), a complete playable reference solution ([`solution/`](./solution)) with a unified diff ([`patch.diff`](./patch.diff)), an independent 22-test 60Hz deterministic Vitest & TAS verification suite with 4 anti-cheat mutations ([`verifier/`](./verifier)), and a quantitative playtest rubric ([`PLAYTEST_RUBRIC.md`](./PLAYTEST_RUBRIC.md)).

---

## 1. Environment & Pinned Stack

- **Declared Runtime Compatibility (`engines`)**: `Node.js >= 20.18.0`, `npm >= 10.0.0` (standard ES2022 + built-in Node ESM modules with Vite/Vitest TS loading; zero native addons)
- **Verified Clean-Clone Test Environment**: Verified end-to-end on **`Node.js v24.21.0`** and **`npm 11.19.0`** (Windows 11 x64 + headless Chromium WebGL)
- **Pinned Packages** (pure JS/TS, zero external image/audio downloads, zero API keys):
  - `phaser@3.87.0`
  - `vite@6.2.0`, `typescript@5.8.2`
  - `vitest@3.0.9`
- **Build Artifacts Note (`dist/`)**: `starter/dist/` and `solution/dist/` are generated locally at build time via `npm --prefix starter run build` and `npm --prefix solution run build` and are excluded from Git tracking via `.gitignore`.

---

## 2. Repository Structure

```text
.
├── TASK.md                    # Expert platformer physics & 6-stage specs (REQ-01..REQ-08)
├── PLAYTEST_RUBRIC.md         # Controls, 5 playtest flows & 0-100 quantitative rubric (>=85 pass)
├── VERIFICATION_MATRIX.md     # 1-to-1 REQ <-> T-01..22 <-> Mutants M1..M4 <-> Rubric mapping
├── DESIGN_CHANGELOG.md        # 3-iteration swept AABB, coyote/wall-jump & platform carry log
├── AI_TRAJECTORY.md           # Engineering trajectory, snapshots & playtest rubric evaluation
├── LICENSE                    # MIT License (explicitly covers AI training, evaluation & modification)
├── THIRD_PARTY_NOTICES.md     # Dependency notices & 100% original procedural asset provenance
├── patch.diff                 # Unified git diff from starter/ to solution/ (git apply --check)
├── starter/                   # Buildable Vite + TS + Phaser 3 scenes, textures & 6 stage JSONs
├── solution/                  # Complete 60Hz swept-AABB core, 6-stage campaign, VFX & WebAudio
└── verifier/                  # 22 Vitest/TAS tests, report.json, 4 mutants, playtest-log & hygiene
```

---

## 3. Reproducible Clean-Clone Verification Pipeline

Run from the repository root:

```bash
# 1. Commit, environment & patch applicability check
git rev-parse HEAD && node -v && npm -v && git apply --check patch.diff

# 2. Starter build (exit 0) & baseline verification (expected exit 1: 2/2 smoke PASS, 0/20 physics PASS)
npm --prefix starter ci && npm --prefix starter run build && npm --prefix verifier ci && npm --prefix verifier run test:starter

# 3. Reference solution install & production build (exit 0)
npm --prefix solution ci && npm --prefix solution run build

# 4. Reference solution 22-test 60Hz & 6-stage TAS verification (exit 0: writes verifier/report.json)
npm --prefix verifier run test:solution

# 5. Anti-cheat negative mutation suite (exit 0: 4/4 mutants M1..M4 caught, writes verifier/mutations-report.json)
npm --prefix verifier run test:mutations

# 6. Dynamic 60Hz playtest trajectory log (exit 0: 5/5 flows, writes verifier/playtest-log.json)
npm --prefix verifier run playtest:log

# 7. License, provenance, matrix-sync & zero-secret hygiene audit (exit 0: 0 violations)
npm --prefix verifier run check:hygiene
```

---

## 4. Playable Browser Preview (`solution/`)

```bash
npm --prefix solution run preview -- --host 127.0.0.1 --port 4173
```

### Controls
- `Enter`: Start Campaign from Title Screen
- `A` / `D` (`ArrowLeft` / `ArrowRight`): Move Left / Right (`240 px/s`)
- `W` / `S` (`ArrowUp` / `ArrowDown`): Aim 8-Way Air-Dash
- `Space` (`Z` / `K`): Jump (`-540 px/s`, release early for `0.45x` low hop, `6f` Coyote Time, `7f` Jump Buffer, Wall-Jump)
- `Shift` (`X` / `J`): 8-Way Air-Dash (`10f` zero-gravity burst, recharged on ground or Dash Crystal)
- `P` (`Escape`): Pause / Resume
- `R` / `Shift+R`: Restart Current Stage / Full Campaign Zero-Leak Reset

---

## 5. License

Released under the [MIT License](./LICENSE). See [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) for full provenance and dependency notices.
