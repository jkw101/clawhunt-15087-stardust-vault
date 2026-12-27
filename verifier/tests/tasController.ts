import type { PlatformerInput, StageRuntime } from '@target-core/types';

export function computeTasInput(runtime: StageRuntime): PlatformerInput {
  const p = runtime.player;
  const id = runtime.stage.id;

  if (id === 'stage_01') {
    const jump1 = p.grounded && p.x >= 196 && p.x <= 220;
    const jump2 = !p.grounded && p.coyoteLeft > 0 && p.x >= 500 && p.x <= 516;
    return {
      right: true,
      jumpPressed: jump1 || jump2,
      jumpHeld: jump1 || jump2 || p.vy < 0,
    };
  }

  if (id === 'stage_02') {
    const jumpStart = p.grounded && p.x >= 156 && p.x <= 180;
    const padJumpGrounded =
      p.grounded &&
      ((p.x >= 298 && p.x <= 328) ||
        (p.x >= 458 && p.x <= 488) ||
        (p.x >= 618 && p.x <= 648));
    const nearPad1 =
      !p.grounded &&
      p.vy > 0 &&
      p.x >= 265 &&
      p.x <= 318 &&
      p.y + p.height >= 384 &&
      p.y + p.height <= 396;
    const nearPad2 =
      !p.grounded &&
      p.vy > 0 &&
      p.x >= 425 &&
      p.x <= 478 &&
      p.y + p.height >= 360 &&
      p.y + p.height <= 372;
    const nearPad3 =
      !p.grounded &&
      p.vy > 0 &&
      p.x >= 585 &&
      p.x <= 638 &&
      p.y + p.height >= 336 &&
      p.y + p.height <= 348;
    const jp = jumpStart || padJumpGrounded || nearPad1 || nearPad2 || nearPad3;
    return {
      right: true,
      jumpPressed: jp,
      jumpHeld: jp || p.vy < 0,
    };
  }

  if (id === 'stage_03') {
    if (p.y + p.height <= 164 && p.x >= 335) {
      const hopSpike = p.grounded && p.x >= 456 && p.x <= 478;
      return {
        right: true,
        jumpPressed: hopSpike,
        jumpHeld: hopSpike || p.vy < 0,
      };
    }
    if (p.grounded && p.y >= 420) {
      const launchIntoShaft = p.x >= 254;
      return {
        right: true,
        jumpPressed: launchIntoShaft,
        jumpHeld: launchIntoShaft,
      };
    }
    if (p.wallContact === 1) {
      return { left: true, jumpPressed: true, jumpHeld: true };
    }
    if (p.wallContact === -1) {
      return { right: true, jumpPressed: true, jumpHeld: true };
    }
    if (p.y < 158 && p.vx >= 0) {
      return { right: true, jumpHeld: true };
    }
    return {
      left: p.vx < 0,
      right: p.vx >= 0,
      jumpHeld: p.vy < 0,
    };
  }

  if (id === 'stage_04') {
    const mp = runtime.movingPlatforms[0];
    if (p.x < 164) {
      // Wait at ledge edge while outbound platform returns toward startX=172
      if (p.x >= 134 && mp && (mp.x > 215 || mp.deltaX > 0)) {
        return {};
      }
      const hop = (p.grounded || p.coyoteLeft > 0) && p.x >= 140;
      return { right: true, jumpPressed: hop, jumpHeld: false };
    }
    if (p.x >= 164 && p.x < 498) {
      if (!p.grounded && mp && mp.x < 360 && p.x >= mp.x + 28) {
        return { left: p.x > mp.x + 56 };
      }
      if (p.grounded && mp && mp.x < 382) {
        return { right: p.x < mp.x + 56 };
      }
      const jumpOffMp = (p.grounded || p.coyoteLeft > 0) && mp && mp.x >= 382;
      return {
        right: true,
        jumpPressed: Boolean(jumpOffMp),
        jumpHeld: Boolean(jumpOffMp) || p.vy < 0,
      };
    }
    const finalJump = (p.grounded || p.coyoteLeft > 0) && p.x >= 604 && p.x <= 636;
    return {
      right: true,
      jumpPressed: finalJump,
      jumpHeld: finalJump || p.vy < 0,
    };
  }

  if (id === 'stage_05') {
    const canGroundJump = p.grounded || p.coyoteLeft > 0;
    const jumpDock = canGroundJump && p.x >= 132 && p.x <= 165;
    const jumpCb1 = canGroundJump && p.x >= 280 && p.x <= 326;
    const jumpCb2 = canGroundJump && p.x >= 415 && p.x <= 466;
    const jumpCb3 = canGroundJump && p.x >= 582 && p.x <= 612;
    const jp = jumpDock || jumpCb1 || jumpCb2 || jumpCb3;
    const doDash =
      !p.grounded && p.x >= 690 && p.dashCharges > 0 && p.dashLeft === 0 && p.vy >= -80;
    if (doDash) {
      return {
        right: true,
        up: true,
        dashPressed: true,
      };
    }
    return {
      right: true,
      jumpPressed: jp,
      jumpHeld: jp || p.vy < 0,
    };
  }

  // stage_06: Stardust Sanctum
  const mp = runtime.movingPlatforms[0];
  if (p.x < 142) {
    const hop = p.grounded && p.x >= 116;
    return { right: true, jumpPressed: hop, jumpHeld: hop || p.vy < 0 };
  }
  if (p.x >= 142 && p.x < 372) {
    if (p.grounded && mp && mp.x < 262) {
      return {};
    }
    const jumpToMid = p.grounded && mp && mp.x >= 262;
    return {
      right: true,
      jumpPressed: Boolean(jumpToMid),
      jumpHeld: Boolean(jumpToMid) || p.vy < 0,
    };
  }
  if (p.x >= 372 && p.x < 520) {
    const hopCrumble = p.grounded && p.x >= 436;
    return { right: true, jumpPressed: hopCrumble, jumpHeld: hopCrumble || p.vy < 0 };
  }
  if (p.x >= 520 && p.x < 606 && p.grounded) {
    const bigLaunch = p.x >= 572;
    return { right: true, jumpPressed: bigLaunch, jumpHeld: bigLaunch };
  }
  if (
    !p.grounded &&
    p.x >= 632 &&
    p.x < 690 &&
    p.dashCharges > 0 &&
    p.dashLeft === 0 &&
    p.y <= 264
  ) {
    return { right: true, dashPressed: true };
  }
  if (!p.grounded && p.x >= 705 && p.x < 805 && p.dashCharges > 0 && p.dashLeft === 0) {
    return { right: true, dashPressed: true };
  }
  return { right: true, jumpHeld: p.vy < 0 };
}
