export class AudioBus {
  private ctx: AudioContext | null = null;
  enabled = true;
  private last: Record<string, number> = {};

  setEnabled(v: boolean): void {
    this.enabled = v;
  }

  private ac(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      this.ctx = this.ctx || new AudioContext();
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq: number, dur = 0.1, type: OscillatorType = "square", vol = 0.04, freq2 = 0): void {
    const ctx = this.ac();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  thr(key: string, ms: number, fn: () => void): void {
    const n = performance.now();
    if (n - (this.last[key] || 0) < ms) return;
    this.last[key] = n;
    fn();
  }

  shoot(): void {
    this.thr("shoot", 70, () => this.tone(780, 0.05, "square", 0.012, 280));
  }
  hit(): void {
    this.thr("hit", 40, () => this.tone(220, 0.04, "square", 0.014));
  }
  hurt(): void {
    this.thr("hurt", 120, () => this.tone(180, 0.22, "sawtooth", 0.06, 50));
  }
  pick(): void {
    this.tone(880, 0.08, "triangle", 0.04);
  }
  wave(): void {
    this.tone(392, 0.12, "square", 0.04);
    this.tone(523, 0.12, "square", 0.04);
  }
  ult(): void {
    this.tone(70, 0.8, "sawtooth", 0.06, 500);
  }
  evo(): void {
    this.tone(523, 0.2, "triangle", 0.05);
    this.tone(784, 0.25, "triangle", 0.05);
  }
  coil(): void {
    this.tone(140, 0.3, "sawtooth", 0.05, 40);
  }
}
