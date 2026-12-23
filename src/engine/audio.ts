import type { WeaponId } from "../config/weapons";
import type { ImpactStyle } from "../config/juice";
import { AUDIO_MIX } from "../config/r6";
import { R13_AUDIO } from "../config/r13";
import { Music, type BgmTrack } from "./music";

export type { BgmTrack };

const BGM_FADE = Math.min(R13_AUDIO.fadeMax, Math.max(R13_AUDIO.fadeMin, R13_AUDIO.bgmFade));

export class AudioBus {
  private ctx: AudioContext | null = null;
  enabled = true;
  volume = 0.85;
  bgmOn = true;
  private last: Record<string, number> = {};
  private bgm: BgmTrack | null = null;
  private music: Music | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private intensity = 0.4;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxVoices = 0;
  private unlockBound = false;

  setEnabled(v: boolean): void {
    this.enabled = v;
    if (!v) {
      this.stopBgm(BGM_FADE);
      this.silenceMaster();
    } else {
      this.restoreMaster();
      if (this.bgm) {
        const keep = this.bgm;
        this.bgm = null;
        this.playBgm(keep);
      }
    }
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.03);
      } catch {
        this.master.gain.value = this.enabled ? this.volume : 0;
      }
    }
  }

  setBgmOn(v: boolean): void {
    this.bgmOn = v;
    if (!v) this.stopBgm(BGM_FADE);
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
      fade: BGM_FADE,
    };
  }

  unlock(): void {
    const ctx = this.ac();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
  }

  bindUnlock(): void {
    if (this.unlockBound || typeof window === "undefined") return;
    this.unlockBound = true;
    const kick = () => this.unlock();
    window.addEventListener("pointerdown", kick, { passive: true });
    window.addEventListener("keydown", kick);
    window.addEventListener("touchstart", kick, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.suspend();
      else this.unlock();
    });
  }

  suspend(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    void ctx.suspend().catch(() => undefined);
  }

  private ac(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      const Ctor = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        || (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = this.ctx || new Ctor();
      this.ensureGraph(this.ctx);
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => undefined);
      return this.ctx;
    } catch {
      return null;
    }
  }

  private ensureGraph(ctx: AudioContext): void {
    if (this.master && this.compressor) return;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = AUDIO_MIX.threshold;
    this.compressor.ratio.value = AUDIO_MIX.ratio;
    this.compressor.attack.value = AUDIO_MIX.attack;
    this.compressor.release.value = AUDIO_MIX.release;
    this.compressor.knee.value = 8;
    this.master.connect(this.compressor);
    this.compressor.connect(ctx.destination);
    const n = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, n, n);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    this.music = new Music(ctx, this.master, this.noiseBuf);
  }

  private silenceMaster(): void {
    if (!this.master || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
      this.master.gain.linearRampToValueAtTime(0.0001, t + BGM_FADE);
    } catch {
      this.master.gain.value = 0;
    }
  }

  private restoreMaster(): void {
    if (!this.master || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
      this.master.gain.linearRampToValueAtTime(this.volume, t + BGM_FADE);
    } catch {
      this.master.gain.value = this.volume;
    }
  }

  private jitter(freq: number): number {
    return freq * (1 + (Math.random() * 2 - 1) * AUDIO_MIX.pitchJitter);
  }

  private takeVoice(priority: "high" | "low" = "low"): boolean {
    if (this.sfxVoices >= AUDIO_MIX.maxVoices) {
      if (priority !== "high") return false;
    }
    this.sfxVoices++;
    return true;
  }

  warn(): void {
    this.tone(180, 0.16, "sawtooth", 0.05, 90);
  }

  private releaseVoice(dur: number): void {
    const wait = Math.max(20, dur * 1000 + 30);
    setTimeout(() => {
      this.sfxVoices = Math.max(0, this.sfxVoices - 1);
    }, wait);
  }

  tone(freq: number, dur = 0.1, type: OscillatorType = "square", vol = 0.04, freq2 = 0, attack = 0.005): void {
    const ctx = this.ac();
    if (!ctx || !this.master) return;
    if (!this.takeVoice()) return;
    try {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      const f0 = this.jitter(freq);
      o.frequency.setValueAtTime(f0, t);
      if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, this.jitter(freq2)), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* suspended or closed */
    }
    this.releaseVoice(dur);
  }

  /** 滤波噪声；type 为 lowpass 时用于爆炸和闷响。 */
  noise(dur = 0.08, vol = 0.03, freq = 800, type: BiquadFilterType = "highpass", freq2 = 0): void {
    const ctx = this.ac();
    if (!ctx || !this.master || !this.noiseBuf) return;
    if (!this.takeVoice()) return;
    try {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(freq, t);
      if (freq2) filter.frequency.exponentialRampToValueAtTime(freq2, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(g).connect(this.master);
      src.start(t, Math.random() * Math.max(0, 0.95 - dur), dur + 0.02);
    } catch {
      /* ignore */
    }
    this.releaseVoice(dur);
  }

  /** 低频下坠的冲击声，提供打击的重量。 */
  thump(f0: number, f1: number, dur: number, vol: number): void {
    this.tone(f0, dur, "sine", vol, f1, 0.002);
  }

  thr(key: string, ms: number, fn: () => void): void {
    const n = performance.now();
    if (n - (this.last[key] || 0) < ms) return;
    this.last[key] = n;
    fn();
  }

  shoot(id: WeaponId | "sub"): void {
    const gap = id === "sub" ? 60 : id === "flamer" || id === "stormgun" ? 70 : AUDIO_MIX.shootGapMs;
    this.thr("shoot-" + id, gap, () => {
      switch (id) {
        case "sub":
          return this.tone(620, 0.035, "square", 0.007, 240);
        case "blaster":
          this.tone(1150, 0.07, "square", 0.02, 260);
          return this.noise(0.025, 0.02, 3200);
        case "shotgun":
          this.thump(170, 48, 0.14, 0.1);
          this.noise(0.13, 0.085, 1400, "lowpass", 300);
          return this.noise(0.03, 0.04, 3000);
        case "laser":
          this.tone(1900, 0.16, "sawtooth", 0.022, 320);
          return this.tone(950, 0.18, "square", 0.012, 160);
        case "missile":
        case "cluster":
          this.noise(0.32, 0.05, 500, "bandpass", 1700);
          return this.thump(130, 60, 0.12, id === "cluster" ? 0.09 : 0.06);
        case "tesla":
          this.noise(0.09, 0.045, 2600, "bandpass", 5200);
          return this.tone(140, 0.1, "sawtooth", 0.026, 95);
        case "flamer":
          return this.noise(0.12, 0.032, 650, "lowpass", 380);
        case "dragon":
          this.noise(0.3, 0.085, 900, "lowpass", 220);
          return this.thump(120, 44, 0.2, 0.08);
        case "frost":
          this.tone(2300, 0.12, "triangle", 0.026, 1300);
          return this.noise(0.06, 0.018, 6000);
        case "mine":
          this.tone(420, 0.05, "square", 0.02, 420);
          return this.tone(300, 0.07, "sine", 0.03, 180);
        case "sniper":
          this.thump(240, 40, 0.2, 0.13);
          this.noise(0.05, 0.09, 2500);
          return this.noise(0.34, 0.03, 1800, "bandpass", 500);
        case "boomerang":
          this.tone(360, 0.18, "triangle", 0.034, 780);
          return this.noise(0.14, 0.022, 1500, "bandpass", 3000);
        case "poison":
          this.tone(210, 0.12, "sine", 0.05, 460);
          return this.tone(330, 0.08, "sine", 0.03, 150);
        case "plasma":
          this.tone(95, 0.3, "sawtooth", 0.034, 210);
          return this.tone(640, 0.26, "sine", 0.026, 240);
        case "shockwave":
        case "plague":
          this.thump(150, 30, 0.34, 0.15);
          return this.noise(0.28, 0.05, 1600, "lowpass", 200);
        case "stormgun":
          this.tone(1500, 0.045, "square", 0.018, 420);
          return this.noise(0.035, 0.026, 3600);
        case "zero":
          this.tone(2800, 0.34, "triangle", 0.03, 900);
          return this.noise(0.36, 0.035, 5200, "bandpass", 2400);
        case "thousand":
          this.noise(0.2, 0.045, 2400, "bandpass", 5600);
          return this.tone(700, 0.16, "triangle", 0.028, 1500);
        case "starbreaker":
          this.thump(200, 26, 0.7, 0.22);
          this.tone(1300, 0.6, "sawtooth", 0.05, 90);
          return this.noise(0.7, 0.09, 3400, "lowpass", 180);
      }
    });
  }
  /** 命中音按打击类型区分材质，暴击再叠一层高频脆响。 */
  hit(style: ImpactStyle, crit: boolean): void {
    this.thr("hit-" + style, AUDIO_MIX.hitGapMs, () => {
      if (style === "spark") this.tone(420, 0.045, "square", 0.018, 150);
      else if (style === "pellet") this.noise(0.05, 0.042, 1500, "bandpass", 700);
      else if (style === "pierce") {
        this.thump(280, 60, 0.12, 0.085);
        this.noise(0.06, 0.05, 2800);
      } else if (style === "slash") this.noise(0.07, 0.042, 3000, "bandpass", 5600);
      else if (style === "burst" || style === "shock" || style === "crush") this.thump(180, 42, 0.15, 0.1);
      else if (style === "ice") {
        this.tone(2600, 0.07, "triangle", 0.022, 3400);
        this.noise(0.05, 0.022, 5200);
      } else if (style === "arc") this.noise(0.06, 0.034, 3400, "bandpass", 6400);
      else if (style === "plasma") this.tone(260, 0.1, "sawtooth", 0.026, 120);
      else if (style === "burn") this.noise(0.06, 0.02, 900, "bandpass", 500);
      else this.tone(320, 0.07, "sine", 0.026, 180);
    });
    if (crit) this.thr("crit", 70, () => {
      this.tone(1760, 0.07, "square", 0.02, 2640);
      this.thump(220, 60, 0.09, 0.07);
    });
  }
  explode(r: number): void {
    this.thr("explode", 55, () => {
      const k = Math.min(1.5, r / 70);
      this.thump(130, 28, 0.32 * k, 0.17);
      this.noise(0.34 * k, 0.13, 1800, "lowpass", 160);
    });
  }
  kill(tier: 0 | 1 | 2 | 3): void {
    if (tier === 3) {
      this.thump(110, 22, 1.2, 0.26);
      this.noise(1, 0.16, 2600, "lowpass", 90);
      this.tone(880, 0.9, "sawtooth", 0.04, 55);
      return;
    }
    this.thr("kill-" + tier, 45, () => {
      this.thump(tier ? 170 : 230, tier ? 38 : 70, tier ? 0.24 : 0.1, 0.07 + tier * 0.03);
      this.noise(0.08 + tier * 0.09, 0.045 + tier * 0.02, 2200, "bandpass", 500);
    });
  }
  hurt(): void {
    this.thr("hurt", 120, () => {
      this.thump(150, 40, 0.2, 0.14);
      this.tone(210, 0.2, "sawtooth", 0.05, 60);
      this.noise(0.08, 0.05, 1200, "lowpass", 300);
    });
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
  ram(): void {
    this.thr("ram", 70, () => {
      this.thump(190, 34, 0.24, 0.2);
      this.noise(0.12, 0.1, 1500, "lowpass", 300);
      this.tone(520, 0.08, "square", 0.022, 140);
    });
  }
  coilUp(): void {
    this.tone(150, 0.24, "sine", 0.07, 420);
    this.noise(0.22, 0.03, 500, "bandpass", 2600);
  }
  /** 蓄力越高音越高，听得出攒了多少。 */
  coilBlock(charge: number): void {
    this.thr("coil-block", 55, () => {
      this.tone(420 + charge * 620, 0.09, "triangle", 0.05, 700 + charge * 900);
      this.noise(0.05, 0.035, 4200, "bandpass", 2200);
    });
  }
  coilCharge(level: number): void {
    this.tone(520 + level * 170, 0.14, "square", 0.028, 780 + level * 260);
    if (level === 3) this.tone(1560, 0.3, "triangle", 0.04, 2080);
  }
  coilLow(): void {
    this.tone(980, 0.07, "square", 0.03, 720);
  }
  coilDenied(): void {
    this.thr("coil-denied", 260, () => this.tone(170, 0.12, "square", 0.03, 110));
  }
  coilBreak(): void {
    this.thump(150, 26, 0.5, 0.22);
    this.noise(0.5, 0.13, 5200, "highpass", 1200);
    this.tone(1500, 0.36, "sawtooth", 0.045, 90);
  }
  strike(level: number): void {
    this.thump(210 - level * 25, 30, 0.26 + level * 0.09, 0.16 + level * 0.03);
    this.noise(0.2 + level * 0.06, 0.09, 900, "bandpass", 3600);
    this.tone(260, 0.22, "sawtooth", 0.04, 900 + level * 300);
  }
  wallBreak(): void {
    this.thr("wall-break", 90, () => {
      this.thump(120, 30, 0.34, 0.2);
      this.noise(0.4, 0.12, 2600, "lowpass", 260);
      this.noise(0.18, 0.05, 3800, "bandpass", 1600);
    });
  }
  splash(): void {
    this.thr("splash", 220, () => this.noise(0.2, 0.035, 900, "bandpass", 2400));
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
      const base = kind === "part" ? 420 : kind === "ram" ? 520 : kind === "dodge" ? 640 : 480;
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
  selectSnake(id: string): void {
    const table: Record<string, [number, number]> = {
      neon: [740, 1180],
      ember: [220, 360],
      volt: [980, 1460],
      frost: [620, 930],
      midas: [520, 780],
    };
    const pair = table[id] || table.neon;
    this.thr("select-snake", 70, () => {
      this.tone(pair[0], 0.07, "triangle", 0.028, pair[1]);
      this.tone(pair[1], 0.09, "sine", 0.018, pair[0] * 1.5);
    });
  }
  bossAlarm(): void {
    this.thr("boss-alarm", 240, () => {
      this.tone(62, 0.42, "sawtooth", 0.045, 38);
      this.tone(93, 0.36, "square", 0.022, 55);
      this.tone(48, 0.5, "sine", 0.03, 32);
    });
  }
  bossP2(): void {
    this.thr("boss-p2", 280, () => {
      this.tone(84, 0.28, "sawtooth", 0.04, 42);
      this.tone(168, 0.22, "square", 0.02, 96);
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
  /** 0 到 1，决定配乐叠加多少声部；缓慢趋近避免忽强忽弱。 */
  setIntensity(v: number, dt: number): void {
    this.intensity += (Math.max(0, Math.min(1, v)) - this.intensity) * Math.min(1, dt * 0.9);
    if (this.music) this.music.intensity = this.intensity;
  }

  playBgm(track: BgmTrack): void {
    if (this.bgm === track && this.music?.playing) return;
    this.bgm = track;
    if (!this.enabled || !this.bgmOn) return;
    if (!this.ac() || !this.music) return;
    this.intensity = track === "combat" ? 0.4 : track === "boss" ? 1 : 0.7;
    this.music.intensity = this.intensity;
    this.music.play(track, BGM_FADE);
  }

  stopBgm(fade: number = BGM_FADE): void {
    this.music?.stop(Math.min(R13_AUDIO.fadeMax, Math.max(R13_AUDIO.fadeMin, fade)));
  }
}
