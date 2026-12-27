# Design Changelog — Stardust Vault (`v0.1` -> `v1.0`)

This changelog records three iterative physics, feel, and level-design refinements during the engineering of **Stardust Vault**.

---

## Iteration 1 (`v0.1` -> `v0.4`): Sub-Stepped Swept AABB vs High-Speed Dash Tunneling

### Observation
- In `v0.1`, single-step Euler integration moved the player by `520 * (1/60) = 8.67 px/frame` during dashes and up to `12 px/frame` at terminal fall speed (`720 px/s`), occasionally clipping corners or tunneling through thin `16px` platforms under stress velocities (`> 1000 px/s`).

### Design Revision
- Replaced single-step movement with axis-separated **sub-pixel stepped AABB resolution** (`maxSubStepPx = 4`, splitting any frame displacement `|dx|` or `|dy|` into `ceil(max(|dx|, |dy|) / 4)` sub-steps, resolving X collisions then Y collisions per sub-step).
- **Outcome**: Eliminated thin-wall and thin-floor tunneling even under `1800 px/s` stress tests (`T-03`) with zero `NaN` drift.

---

## Iteration 2 (`v0.4` -> `v0.7`): Coyote Time, Jump Buffer & Wall-Jump Horizontal Lock Tuning

### Observation
- Raw frame-exact ledge jumps felt overly punishing on Stage 1 and Stage 6 gaps, and pressing `Space` during wall-slide while still holding `A` toward the left wall caused the player to immediately re-stick to the same wall within `3` frames instead of crossing the `120px` Stage 3 shaft.

### Design Revision
1. Tuned **Coyote Time** to `6 frames` (`100ms`) and **Jump Input Buffer** to `7 frames` (`~117ms`), consuming `coyoteLeft = 0` immediately on jump takeoff so players never get accidental double-jumps.
2. Added `wallJumpLockFrames = 8` (`~133ms`) after a wall-jump (`vx = -wallDir * 310`, `vy = -510`), preventing opposite-wall re-magnetization during the initial kick-off arc.
3. **Outcome**: Alternating shaft wall-jumps in Stage 3 (*Prism Shaft*) and Stage 6 (*Stardust Sanctum*) became crisp, forgiving for human players, and 100% deterministic for TAS replays.

---

## Iteration 3 (`v0.7` -> `v1.0`): Moving Platform Carry Order, Crumble Forgiveness & Crystal Pacing

### Observation
- Updating moving platforms *after* player collision caused `1`-frame vertical jitter (`grounded` oscillating `true/false` when a vertical platform moved downward).
- Instant-break crumbling blocks punished slight landing hesitation.

### Design Revision
1. **Carry-First Moving Platform Step**: Each tick advances moving platforms first, detects whether the player was standing on a moving platform at tick start (`ridingPlatformId`), applies `(deltaX, deltaY)` carry through collision-safe sub-steps, and keeps the player snapped cleanly to downward-moving decks.
2. **`0.4s` (`24f`) Crumble Warning + `2.0s` (`120f`) Respawn**: Stepping on an `INTACT` crumbling block triggers a `24f` visual jitter/crack phase before breaking, giving players fair reaction time to sprint or air-dash off in Stage 5 and Stage 6.
3. **Mid-Air Dash Crystal (`180f` Respawn)**: Positioned Stage 6's Dash Crystal mid-chasm so players execute `Jump -> Air-Dash -> Crystal Touch (+1 charge) -> Up-Right Diagonal Air-Dash` into the final Sanctum gate.
