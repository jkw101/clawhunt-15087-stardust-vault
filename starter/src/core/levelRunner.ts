import { STAGES } from './levels';
import { createStageRuntime } from './platformPhysics';
import type { CampaignState, PlatformerInput } from './types';

export function createCampaignState(startPlaying = false): CampaignState {
  const runtime = createStageRuntime(STAGES[0]);
  return {
    phase: startPlaying ? 'PLAYING' : 'TITLE',
    paused: false,
    stageIndex: 0,
    stagesCleared: 0,
    speedrunFrames: 0,
    deaths: 0,
    runtime,
    events: [],
  };
}

/**
 * TODO(REQ-08): Start campaign from TITLE phase.
 */
export function startCampaign(state: CampaignState): CampaignState {
  return { ...state, events: [] };
}

/**
 * TODO(REQ-07): Load a specific stage index (0..5) into active runtime.
 */
export function loadStageState(state: CampaignState, _stageIndex: number): CampaignState {
  return { ...state, events: [] };
}

/**
 * TODO(REQ-08): Toggle PAUSED freeze flag during active gameplay.
 */
export function togglePause(state: CampaignState): CampaignState {
  return { ...state, events: [] };
}

/**
 * TODO(REQ-08): Restart current stage cleanly without leaking transient physics state.
 */
export function restartStage(state: CampaignState): CampaignState {
  return { ...state, events: [] };
}

/**
 * TODO(REQ-08): Reset entire 6-stage campaign (deaths=0, speedrunFrames=0, stagesCleared=0).
 */
export function resetCampaign(startPlaying = false): CampaignState {
  return createCampaignState(startPlaying);
}

/**
 * TODO(REQ-06..REQ-08): Step campaign 1 tick at 60Hz, advancing speedrun timer, death counter, and stage progression.
 */
export function stepCampaign(
  state: CampaignState,
  _input: PlatformerInput = {}
): CampaignState {
  return { ...state, events: [] };
}

export function hasNaN(state: CampaignState): boolean {
  const p = state.runtime.player;
  return (
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.y) ||
    !Number.isFinite(p.vx) ||
    !Number.isFinite(p.vy) ||
    !Number.isFinite(state.speedrunFrames) ||
    !Number.isFinite(state.deaths)
  );
}
