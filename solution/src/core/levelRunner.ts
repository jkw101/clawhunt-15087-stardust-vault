import { STAGES } from './levels';
import { createStageRuntime, stepPlatformer } from './platformPhysics';
import type { CampaignState, PlatformerEvent, PlatformerInput } from './types';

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

export function startCampaign(state: CampaignState): CampaignState {
  if (state.phase === 'ALL_CLEAR') {
    return resetCampaign(true);
  }
  return {
    ...state,
    phase: 'PLAYING',
    paused: false,
    events: [],
  };
}

export function loadStageState(state: CampaignState, stageIndex: number): CampaignState {
  const clamped = Math.max(0, Math.min(STAGES.length - 1, stageIndex));
  return {
    ...state,
    phase: 'PLAYING',
    paused: false,
    stageIndex: clamped,
    runtime: createStageRuntime(STAGES[clamped]),
    events: [],
  };
}

export function togglePause(state: CampaignState): CampaignState {
  if (state.phase !== 'PLAYING') {
    return { ...state, events: [] };
  }
  return {
    ...state,
    paused: !state.paused,
    events: [],
  };
}

export function restartStage(state: CampaignState): CampaignState {
  const stage = STAGES[state.stageIndex] ?? STAGES[0];
  const fresh = createStageRuntime(stage);
  const ev: PlatformerEvent = {
    type: 'RESTART',
    frame: state.speedrunFrames,
    x: fresh.player.x,
    y: fresh.player.y,
  };
  return {
    ...state,
    paused: false,
    runtime: fresh,
    events: [ev],
  };
}

export function resetCampaign(startPlaying = false): CampaignState {
  return createCampaignState(startPlaying);
}

export function stepCampaign(
  state: CampaignState,
  input: PlatformerInput = {}
): CampaignState {
  if (state.phase !== 'PLAYING' || state.paused) {
    return { ...state, events: [] };
  }

  const nextRuntime = stepPlatformer(state.runtime, input);
  const events: PlatformerEvent[] = [...nextRuntime.events];
  const deaths = state.deaths + (nextRuntime.diedThisTick ? 1 : 0);
  const speedrunFrames = state.speedrunFrames + 1;

  if (nextRuntime.reachedGoal) {
    const nextCleared = state.stagesCleared + 1;
    const nextIndex = state.stageIndex + 1;
    if (nextIndex >= STAGES.length) {
      events.push({
        type: 'ALL_CLEAR',
        frame: speedrunFrames,
        x: nextRuntime.player.x,
        y: nextRuntime.player.y,
      });
      return {
        ...state,
        phase: 'ALL_CLEAR',
        paused: false,
        stagesCleared: nextCleared,
        speedrunFrames,
        deaths,
        runtime: nextRuntime,
        events,
      };
    }

    return {
      ...state,
      phase: 'PLAYING',
      paused: false,
      stageIndex: nextIndex,
      stagesCleared: nextCleared,
      speedrunFrames,
      deaths,
      runtime: createStageRuntime(STAGES[nextIndex]),
      events,
    };
  }

  return {
    ...state,
    speedrunFrames,
    deaths,
    runtime: nextRuntime,
    events,
  };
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
