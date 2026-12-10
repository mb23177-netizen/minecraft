export class SoundSynth {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private pitchVar(base: number): number {
    return base * (0.92 + Math.random() * 0.16);
  }

  public playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.12,
    endFreq?: number,
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(this.pitchVar(freq), now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playNoise(duration: number, filterFreq: number, gainVal = 0.14): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.pitchVar(filterFreq);

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playMineTap(isStone: boolean): void {
    if (isStone) {
      this.playTone(420, 0.06, 'square', 0.06, 260);
    } else {
      this.playNoise(0.06, 850, 0.08);
    }
  }

  public playBlockBreak(isStone: boolean): void {
    if (isStone) {
      this.playNoise(0.14, 1200, 0.16);
      this.playTone(220, 0.1, 'triangle', 0.1, 90);
    } else {
      this.playNoise(0.13, 720, 0.15);
      this.playTone(150, 0.09, 'sine', 0.1, 75);
    }
  }

  public playBlockPlace(): void {
    this.playTone(190, 0.08, 'triangle', 0.12, 110);
    this.playNoise(0.05, 950, 0.06);
  }

  public playPickup(): void {
    this.playTone(580, 0.07, 'sine', 0.09, 920);
  }

  public playFootstep(inWater: boolean): void {
    if (inWater) {
      this.playNoise(0.11, 520, 0.07);
    } else {
      this.playNoise(0.05, 480, 0.045);
    }
  }

  public playJump(): void {
    this.playTone(180, 0.09, 'sine', 0.07, 290);
  }

  public playHurt(): void {
    this.playNoise(0.16, 480, 0.18);
    this.playTone(140, 0.15, 'sawtooth', 0.1, 65);
  }

  public playHitMob(): void {
    this.playNoise(0.09, 900, 0.14);
    this.playTone(210, 0.08, 'square', 0.08, 110);
  }

  public playExplosion(): void {
    this.playNoise(0.55, 260, 0.28);
    this.playTone(95, 0.45, 'sawtooth', 0.16, 32);
  }

  public playCraft(): void {
    this.playTone(520, 0.08, 'triangle', 0.09, 780);
  }

  public playEat(): void {
    this.playNoise(0.09, 1100, 0.1);
    this.playTone(320, 0.07, 'sine', 0.06, 220);
  }
}
