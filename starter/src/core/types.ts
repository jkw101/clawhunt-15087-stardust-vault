export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MovingPlatformSpec {
  id: string;
  width: number;
  height: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  periodFrames: number;
}

export interface CrumblingBlockSpec extends Rect {
  id: string;
}

export interface CrystalSpec extends Rect {
  id: string;
}

export interface CheckpointSpec extends Rect {
  id: string;
  spawnX: number;
  spawnY: number;
}

export interface StageData {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  voidY: number;
  spawn: { x: number; y: number };
  goal: Rect;
  platforms: Rect[];
  movingPlatforms: MovingPlatformSpec[];
  crumblingBlocks: CrumblingBlockSpec[];
  spikes: Rect[];
  crystals: CrystalSpec[];
  checkpoints: CheckpointSpec[];
}

export interface MovingPlatformState extends MovingPlatformSpec {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  deltaX: number;
  deltaY: number;
}

export type CrumblePhase = 'INTACT' | 'SHAKING' | 'BROKEN';

export interface CrumblingBlockState extends CrumblingBlockSpec {
  phase: CrumblePhase;
  timerFrames: number;
}

export interface CrystalState extends CrystalSpec {
  active: boolean;
  respawnFramesLeft: number;
}

export interface PlatformerInput {
  left?: boolean;
  right?: boolean;
  up?: boolean;
  down?: boolean;
  jumpPressed?: boolean;
  jumpHeld?: boolean;
  dashPressed?: boolean;
  pausePressed?: boolean;
  restartPressed?: boolean;
  fullResetPressed?: boolean;
  startPressed?: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  wallContact: -1 | 0 | 1;
  lastWallDir: -1 | 0 | 1;
  wallGraceLeft: number;
  wallSliding: boolean;
  coyoteLeft: number;
  jumpBufferLeft: number;
  jumpCutApplied: boolean;
  jumpingFromGroundOrWall: boolean;
  wallJumpLockLeft: number;
  dashLeft: number;
  dashDirX: number;
  dashDirY: number;
  dashCharges: number;
  ridingPlatformId: string | null;
}

export type PlatformerEventType =
  | 'JUMP'
  | 'COYOTE_JUMP'
  | 'BUFFERED_JUMP'
  | 'WALL_JUMP'
  | 'DASH'
  | 'LAND'
  | 'CRYSTAL'
  | 'CRUMBLE_START'
  | 'CRUMBLE_BREAK'
  | 'CHECKPOINT'
  | 'DEATH'
  | 'STAGE_CLEAR'
  | 'ALL_CLEAR'
  | 'RESTART';

export interface PlatformerEvent {
  type: PlatformerEventType;
  frame: number;
  x: number;
  y: number;
}

export interface StageRuntime {
  stage: StageData;
  stageFrame: number;
  player: PlayerState;
  respawnX: number;
  respawnY: number;
  activeCheckpointId: string | null;
  movingPlatforms: MovingPlatformState[];
  crumblingBlocks: CrumblingBlockState[];
  crystals: CrystalState[];
  reachedGoal: boolean;
  diedThisTick: boolean;
  events: PlatformerEvent[];
}

export type CampaignPhase = 'TITLE' | 'PLAYING' | 'ALL_CLEAR';

export interface CampaignState {
  phase: CampaignPhase;
  paused: boolean;
  stageIndex: number;
  stagesCleared: number;
  speedrunFrames: number;
  deaths: number;
  runtime: StageRuntime;
  events: PlatformerEvent[];
}
