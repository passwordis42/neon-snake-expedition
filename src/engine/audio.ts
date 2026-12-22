import type { WeaponFx } from "../config/weapons";

export type BgmTrack = "menu" | "combat" | "boss" | "shop";

interface BgmVoice {
  osc: OscillatorNode;
  gain: GainNode;
  lfo?: OscillatorNode;
}

export class AudioBus {
  private ctx: AudioContext | null = null;
  enabled = true;
  volume = 0.85;
  bgmOn = true;
  private last: Record<string, number> = {};
  private beatT = 0;
  private beatOn = false;
  private bgm: BgmTrack | null = null;
  private voices: BgmVoice[] = [];
  private master: GainNode | null = null;

  setEnabled(v: boolean): void {
    this.enabled = v;
    if (!v) {
      this.beatOn = false;
      this.stopBgm(0.12);
    } else if (this.bgm) {
      const keep = this.bgm;
      this.bgm = null;
      this.playBgm(keep);
    }
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  setBgmOn(v: boolean): void {
    this.bgmOn = v;
    if (!v) this.stopBgm(0.12);
    else if (this.bgm) {
      const keep = this.bgm;
      this.bgm = null;
      this.playBgm(keep);
    }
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
    g.gain.setValueAtTime(vol * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur = 0.08, vol = 0.03, hp = 800): void {
    const ctx = this.ac();
    if (!ctx) return;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = hp;
    const g = ctx.createGain();
    g.gain.value = vol * this.volume;
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start();
  }

  thr(key: string, ms: number, fn: () => void): void {
    const n = performance.now();
    if (n - (this.last[key] || 0) < ms) return;
    this.last[key] = n;
    fn();
  }

  shoot(tag: WeaponFx | "sub" = "kinetic"): void {
    this.thr("shoot-" + tag, tag === "fire" ? 40 : 70, () => {
      if (tag === "scatter") {
        this.noise(0.07, 0.028, 400);
        this.tone(240, 0.06, "square", 0.012, 90);
      } else if (tag === "pierce" || tag === "sniper") {
        this.tone(tag === "sniper" ? 980 : 720, 0.09, "sawtooth", 0.016, 180);
      } else if (tag === "lightning") {
        this.tone(1400, 0.05, "square", 0.012, 420);
        this.noise(0.04, 0.018, 1800);
      } else if (tag === "fire") {
        this.noise(0.09, 0.02, 220);
        this.tone(160, 0.07, "sawtooth", 0.01, 70);
      } else if (tag === "frost") {
        this.tone(1180, 0.08, "triangle", 0.014, 640);
      } else if (tag === "blast") {
        this.tone(90, 0.12, "sawtooth", 0.02, 40);
        this.noise(0.1, 0.022, 180);
      } else if (tag === "sub") {
        this.tone(520, 0.04, "square", 0.008, 220);
      } else {
        this.tone(780, 0.05, "square", 0.012, 280);
      }
    });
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
    this.tone(70, 0.42, "sawtooth", 0.07, 28);
    this.tone(140, 0.28, "square", 0.03, 40);
  }
  fuse(): void {
    this.tone(180, 0.18, "triangle", 0.04, 520);
    this.tone(640, 0.22, "square", 0.03, 220);
  }
  chip(): void {
    this.tone(660, 0.08, "triangle", 0.03);
    this.tone(990, 0.12, "triangle", 0.025);
  }
  bossWarn(): void {
    this.tone(110, 0.28, "sawtooth", 0.05, 70);
    this.tone(146, 0.32, "square", 0.035, 90);
  }
  setCombatBeat(on: boolean): void {
    this.beatOn = on && this.enabled;
  }
  tickBeat(dt: number): void {
    if (!this.beatOn || !this.enabled) return;
    this.beatT -= dt;
    if (this.beatT > 0) return;
    this.beatT = 0.5;
    this.tone(62, 0.08, "sine", 0.012, 48);
  }

  playBgm(track: BgmTrack): void {
    if (this.bgm === track && this.voices.length) return;
    this.stopBgm(0.45);
    this.bgm = track;
    if (!this.enabled || !this.bgmOn) return;
    const ctx = this.ac();
    if (!ctx) return;
    this.master = this.master || ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);
    const spec = {
      menu: { freqs: [110, 164.8, 196], type: "sine" as OscillatorType, vol: 0.018, lfo: 0.08 },
      combat: { freqs: [82.4, 123.5, 164.8], type: "triangle" as OscillatorType, vol: 0.016, lfo: 0.18 },
      boss: { freqs: [73.4, 98, 146.8], type: "sawtooth" as OscillatorType, vol: 0.012, lfo: 0.28 },
      shop: { freqs: [130.8, 164.8, 196], type: "sine" as OscillatorType, vol: 0.015, lfo: 0.06 },
    }[track];
    const t = ctx.currentTime;
    for (const freq of spec.freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(spec.vol, t + 0.5);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = spec.lfo;
      lfoGain.gain.value = freq * 0.012;
      lfo.connect(lfoGain).connect(osc.frequency);
      lfo.start(t);
      this.voices.push({ osc, gain, lfo });
    }
  }

  stopBgm(fade = 0.4): void {
    const ctx = this.ctx;
    const dying = this.voices;
    this.voices = [];
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const v of dying) {
      try {
        v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), t);
        v.gain.gain.exponentialRampToValueAtTime(0.0001, t + fade);
        v.osc.stop(t + fade + 0.05);
        v.lfo?.stop(t + fade + 0.05);
      } catch {
        /* already stopped */
      }
    }
  }
}
