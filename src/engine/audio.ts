import type { WeaponFx } from "../config/weapons";
import { AUDIO_MIX } from "../config/r6";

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
  private fading: BgmVoice[] = [];
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxVoices = 0;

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
    if (!v) this.stopBgm(AUDIO_MIX.bgmFade);
    else if (this.bgm) {
      const keep = this.bgm;
      this.bgm = null;
      this.playBgm(keep);
    }
  }

  mixInfo(): { threshold: number; ratio: number; attack: number; release: number; maxVoices: number; fade: number } {
    return {
      threshold: AUDIO_MIX.threshold,
      ratio: AUDIO_MIX.ratio,
      attack: AUDIO_MIX.attack,
      release: AUDIO_MIX.release,
      maxVoices: AUDIO_MIX.maxVoices,
      fade: AUDIO_MIX.bgmFade,
    };
  }

  private ac(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      this.ctx = this.ctx || new AudioContext();
      this.ensureGraph(this.ctx);
      return this.ctx;
    } catch {
      return null;
    }
  }

  private ensureGraph(ctx: AudioContext): void {
    if (this.master && this.compressor) return;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = AUDIO_MIX.threshold;
    this.compressor.ratio.value = AUDIO_MIX.ratio;
    this.compressor.attack.value = AUDIO_MIX.attack;
    this.compressor.release.value = AUDIO_MIX.release;
    this.compressor.knee.value = 8;
    this.master.connect(this.compressor);
    this.compressor.connect(ctx.destination);
  }

  private jitter(freq: number): number {
    return freq * (1 + (Math.random() * 2 - 1) * AUDIO_MIX.pitchJitter);
  }

  private takeVoice(): boolean {
    if (this.sfxVoices >= AUDIO_MIX.maxVoices) return false;
    this.sfxVoices++;
    return true;
  }

  private releaseVoice(dur: number): void {
    const wait = Math.max(20, dur * 1000 + 30);
    setTimeout(() => {
      this.sfxVoices = Math.max(0, this.sfxVoices - 1);
    }, wait);
  }

  tone(freq: number, dur = 0.1, type: OscillatorType = "square", vol = 0.04, freq2 = 0): void {
    const ctx = this.ac();
    if (!ctx || !this.master) return;
    if (!this.takeVoice()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    const f0 = this.jitter(freq);
    o.frequency.setValueAtTime(f0, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, this.jitter(freq2)), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
    this.releaseVoice(dur);
  }

  noise(dur = 0.08, vol = 0.03, hp = 800): void {
    const ctx = this.ac();
    if (!ctx || !this.master) return;
    if (!this.takeVoice()) return;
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
    g.gain.value = vol;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    this.releaseVoice(dur);
  }

  thr(key: string, ms: number, fn: () => void): void {
    const n = performance.now();
    if (n - (this.last[key] || 0) < ms) return;
    this.last[key] = n;
    fn();
  }

  shoot(tag: WeaponFx | "sub" = "kinetic"): void {
    const gap = tag === "fire" ? 36 : tag === "sub" ? 48 : AUDIO_MIX.shootGapMs;
    this.thr("shoot-" + tag, gap, () => {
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
    this.thr("hit", AUDIO_MIX.hitGapMs, () => this.tone(220, 0.04, "square", 0.014));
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
  partBreak(): void {
    this.thr("part-break", 90, () => {
      this.tone(90, 0.16, "sawtooth", 0.05, 42);
      this.noise(0.12, 0.03, 240);
      this.tone(520, 0.1, "square", 0.02, 180);
    });
  }
  comboPing(kind: string, combo: number): void {
    this.thr("combo-ping", 140, () => {
      const base = kind === "part" ? 420 : kind === "coil" ? 520 : kind === "dodge" ? 640 : 480;
      const freq = base + Math.min(12, combo) * 18;
      this.tone(freq, 0.08, "triangle", 0.028, freq * 1.25);
    });
  }
  skillReady(): void {
    this.thr("skill-ready", 160, () => {
      this.tone(920, 0.06, "triangle", 0.026, 1380);
      this.tone(1380, 0.05, "sine", 0.016, 1760);
    });
  }
  comboGoldPulse(): void {
    this.thr("combo-gold", 180, () => {
      this.tone(740, 0.07, "triangle", 0.022, 980);
    });
  }
  graze(): void {
    this.thr("graze", 90, () => {
      this.tone(1680, 0.045, "square", 0.018, 2420);
      this.noise(0.035, 0.016, 2400);
    });
  }
  fusionChord(): void {
    this.tone(392, 0.18, "triangle", 0.04, 523);
    this.tone(523, 0.22, "triangle", 0.035, 784);
    this.tone(784, 0.28, "sine", 0.03, 1174);
  }
  bountyClear(): void {
    this.tone(660, 0.1, "triangle", 0.035, 990);
    this.tone(990, 0.16, "sine", 0.028, 1320);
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
    this.crossfadeOut(AUDIO_MIX.bgmFade);
    this.bgm = track;
    if (!this.enabled || !this.bgmOn) return;
    const ctx = this.ac();
    if (!ctx || !this.master) return;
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
      gain.gain.linearRampToValueAtTime(spec.vol, t + AUDIO_MIX.bgmFade);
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

  stopBgm(fade: number = AUDIO_MIX.bgmFade): void {
    this.crossfadeOut(fade);
    this.bgm = this.enabled && this.bgmOn ? this.bgm : null;
  }

  private crossfadeOut(fade: number): void {
    const ctx = this.ctx;
    const dying = this.voices;
    this.voices = [];
    this.fading.push(...dying);
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const v of dying) {
      try {
        v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), t);
        v.gain.gain.linearRampToValueAtTime(0.0001, t + fade);
        v.osc.stop(t + fade + 0.05);
        v.lfo?.stop(t + fade + 0.05);
      } catch {
        /* already stopped */
      }
    }
    setTimeout(() => {
      this.fading = this.fading.filter((v) => !dying.includes(v));
    }, fade * 1000 + 80);
  }
}
