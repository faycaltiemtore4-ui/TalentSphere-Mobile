import type { AlarmStyle } from '../types';

class AlarmAudioController {
  private ctx: AudioContext | null = null;
  private intervalId: number | null = null;
  private gainNode: GainNode | null = null;
  private active = false;

  isPlaying(): boolean {
    return this.active;
  }

  start(style: AlarmStyle = 'ramp10'): void {
    if (this.active || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.gainNode = this.ctx.createGain();
    this.gainNode.connect(this.ctx.destination);

    const startTime = this.ctx.currentTime;
    if (style === 'brutal') {
      this.gainNode.gain.setValueAtTime(0.45, startTime);
    } else {
      this.gainNode.gain.setValueAtTime(0.03, startTime);
      this.gainNode.gain.linearRampToValueAtTime(0.42, startTime + 10);
    }

    this.active = true;
    const pulse = () => {
      if (!this.ctx || !this.gainNode || !this.active) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(784, now); // G5
      osc.frequency.setValueAtTime(987.77, now + 0.16); // B5
      osc.connect(this.gainNode);
      osc.start(now);
      osc.stop(now + 0.34);
    };

    pulse();
    this.intervalId = window.setInterval(pulse, 900);
  }

  stop(): void {
    this.active = false;
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.gainNode = null;
  }
}

export const alarmAudio = new AlarmAudioController();
