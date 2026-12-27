import type { PlatformerEvent } from '../core/types';

export class SynthAudio {
  private ctx: AudioContext | null = null;

  public unlock(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
    } catch {
      this.ctx = null;
    }
  }

  public playEvents(events: PlatformerEvent[]): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    for (const ev of events) {
      try {
        switch (ev.type) {
          case 'JUMP':
          case 'COYOTE_JUMP':
          case 'BUFFERED_JUMP':
            this.playTone(260, 540, 0.11, 'triangle', 0.13);
            break;
          case 'WALL_JUMP':
            this.playTone(330, 720, 0.12, 'triangle', 0.15);
            break;
          case 'DASH':
            this.playTone(520, 170, 0.13, 'sawtooth', 0.14);
            break;
          case 'CRYSTAL':
            this.playTone(660, 1320, 0.18, 'sine', 0.16);
            this.playTone(990, 1760, 0.22, 'triangle', 0.1);
            break;
          case 'CRUMBLE_START':
            this.playTone(170, 120, 0.08, 'square', 0.08);
            break;
          case 'CRUMBLE_BREAK':
            this.playTone(130, 55, 0.14, 'sawtooth', 0.12);
            break;
          case 'CHECKPOINT':
            this.playTone(523, 784, 0.2, 'sine', 0.15);
            break;
          case 'DEATH':
            this.playTone(210, 52, 0.26, 'sawtooth', 0.18);
            break;
          case 'STAGE_CLEAR':
            this.playTone(440, 880, 0.24, 'triangle', 0.16);
            break;
          case 'ALL_CLEAR':
            this.playTone(523, 1046, 0.38, 'triangle', 0.2);
            break;
          default:
            break;
        }
      } catch {
        // Silent headless fallback
      }
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }
}
