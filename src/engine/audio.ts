import type { WeaponId } from "../config/weapons";
import type { ImpactStyle } from "../config/juice";
import { AUDIO_MIX } from "../config/r6";
import { R13_AUDIO } from "../config/r13";
import { Music, Recordings, type BgmTrack } from "./music";

export type { BgmTrack };

const BGM_FADE = Math.min(R13_AUDIO.fadeMax, Math.max(R13_AUDIO.fadeMin, R13_AUDIO.bgmFade));

// 机械音效素材剪辑后在 hardware.mp3 中的起点与时长，单位秒。
const CLIPS = {
  bolt: [0.1, 0.33],
  boom: [0.53, 0.415],
  arc: [1.045, 1.095],
  flare: [2.24, 1.055],
  acid: [3.395, 0.93],
  ice: [4.425, 0.61],
  bass: [5.135, 1.155],
  click: [6.39, 0.096],
  coin: [6.586, 0.255],
  medic: [6.941, 1.04],
  metal: [8.081, 0.8],
  charge: [8.981, 1.343],
  block: [10.424, 0.802],
  crack: [11.326, 0.72],
  thrust: [12.146, 0.82],
  siren: [13.066, 1.5],
  power: [14.666, 1.51],
  rush: [16.276, 0.96],
  pop: [17.336, 0.23],
  zap: [17.666, 0.22],
  hit: [17.986, 0.26],
  latch: [18.346, 1.27],
} as const;
type Clip = keyof typeof CLIPS;
const GUNS: Record<WeaponId | "sub", Clip> = {
  sub: "pop", blaster: "bolt", shotgun: "boom", laser: "flare", missile: "thrust",
  tesla: "arc", flamer: "rush", frost: "ice", blade: "rush", mine: "metal",
  sniper: "crack", boomerang: "rush", poison: "acid", plasma: "flare", shockwave: "block",
  stormgun: "boom", dragon: "power", zero: "ice", cluster: "thrust", thousand: "rush",
  starbreaker: "arc", plague: "acid",
};
const IMPACTS: Record<ImpactStyle, Clip> = {
  spark: "hit", pellet: "pop", pierce: "zap", slash: "metal", burst: "boom", ice: "ice",
  burn: "rush", toxic: "acid", arc: "zap", plasma: "block", shock: "block", crush: "hit",
};

export class AudioBus {
  private ctx: AudioContext | null = null;
  enabled = true;
  volume = 0.85;
  bgmOn = true;
  private last: Record<string, number> = {};
  private bgm: BgmTrack | null = null;
  private music: Music | null = null;
  private recordings?: Recordings;
  private effects?: AudioBuffer;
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
    if (!this.effects) this.loadEffects();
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
    this.recordings = new Recordings(ctx);
    this.music = new Music(ctx, this.master, this.recordings);
    this.loadEffects();
  }

  private loadEffects(): void {
    if (this.effects) return;
    this.recordings?.get("hardware").then(b => { this.effects = b; }).catch(() => {});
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

  /** 低优先级的连射不能淹没受伤、冲刺与首领预警。 */
  private play(key: Clip, volume: number, rate = 1, important = false): void {
    if (!this.effects || !this.enabled || !this.ctx || !this.master || this.ctx.state !== "running") return;
    if (this.sfxVoices >= AUDIO_MIX.maxVoices - (important ? 0 : 5)) return;
    const [start, length] = CLIPS[key];
    const src = this.ctx.createBufferSource();
    const amp = this.ctx.createGain();
    src.buffer = this.effects;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * AUDIO_MIX.pitchJitter);
    amp.gain.value = volume;
    src.connect(amp).connect(this.master);
    this.sfxVoices++;
    src.onended = () => {
      this.sfxVoices--;
      src.disconnect();
      amp.disconnect();
    };
    src.start(0, start, length);
  }

  private due(key: string, ms: number): boolean {
    const now = performance.now();
    if (now - (this.last[key] ?? -Infinity) < ms) return false;
    this.last[key] = now;
    return true;
  }

  shoot(id: WeaponId | "sub"): void {
    if (id === "sub") {
      if (this.due("sub", 147)) this.play("pop", 0.088, 0.94);
      return;
    }
    if (!this.due(id, id === "flamer" ? 275 : 72) || !this.due("gun", AUDIO_MIX.shootGapMs)) return;
    this.play(GUNS[id], id === "stormgun" ? 0.15 : 0.24, id === "laser" ? 1.35 : 1);
    if (["cluster", "zero", "plague", "starbreaker", "thousand"].includes(id)) this.play("bass", 0.14, 1.18);
  }

  hit(style: ImpactStyle, crit: boolean): void {
    if (!this.due("impact", AUDIO_MIX.hitGapMs * 2)) return;
    this.play(IMPACTS[style], crit ? 0.16 : 0.085, crit ? 0.86 : 1.12);
  }

  explode(r: number): void {
    if (this.due("blast", 145)) this.play("bass", 0.26, r > 100 ? 0.85 : 1.2);
  }

  kill(tier: 0 | 1 | 2 | 3): void {
    if (tier === 3) this.play("power", 0.53, 0.86, true);
    else if (this.due("kill", 140)) this.play(tier ? "metal" : "hit", tier ? 0.19 : 0.12, 0.84);
  }

  hurt(): void { this.play("crack", 0.46, 0.72, true); }
  pick(): void { if (this.due("pick", 155)) this.play("coin", 0.105, 1.23); }
  wave(): void { this.play("latch", 0.3, 1.2, true); }
  ult(): void { this.play("power", 0.52, 1, true); }
  evo(): void { this.play("power", 0.48, 1.15, true); }
  ram(): void { if (this.due("ram", 110)) this.play("boom", 0.38, 0.78); }
  dash(): void { if (this.due("dash", 330)) this.play("rush", 0.42, 1.05, true); }
  coilUp(): void { this.play("charge", 0.32, 1.1); }
  coilBlock(charge: number): void {
    if (this.due("block", 130)) this.play("block", 0.26, 0.86 + charge * 0.28);
  }
  coilCharge(level: number): void { if (this.due("coil", 270)) this.play("bolt", 0.18, 0.8 + level * 0.13); }
  coilLow(): void { if (this.due("low", 1150)) this.play("siren", 0.13, 1.3); }
  coilDenied(): void { if (this.due("denied", 340)) this.play("click", 0.16, 0.63); }
  coilBreak(): void { this.play("ice", 0.35, 0.73, true); this.play("crack", 0.31); }
  strike(level: number): void {
    this.play("thrust", 0.43, 1, true);
    this.play("rush", 0.3, 1.1 - Math.min(3, level) * 0.08);
  }
  wallBreak(): void { if (this.due("wall", 135)) this.play("metal", 0.29, 0.77); }
  splash(): void { if (this.due("pool", 325)) this.play("acid", 0.095, 0.85); }
  fuse(): void { this.play("latch", 0.32, 1); }
  chip(): void { this.play("medic", 0.26, 1.08); }
  warn(): void { if (this.due("warn", 850)) this.play("siren", 0.24, 1.22, true); }
  bossWarn(): void { this.bossAlarm(); }
  partBreak(): void { this.play("crack", 0.32); this.play("metal", 0.32); }
  comboPing(_kind: string, combo: number): void {
    if (this.due("combo", 800)) this.play("bolt", 0.11, 1 + Math.min(combo, 40) * 0.007);
  }
  skillReady(): void { if (this.due("ready", 600)) this.play("click", 0.18); }
  comboGoldPulse(): void { this.pick(); }
  graze(): void { if (this.due("graze", 370)) this.play("rush", 0.12, 1.6); }
  selectSnake(_id: string): void { this.play("bolt", 0.26, 0.89); }
  bossAlarm(): void { if (this.due("boss", 1200)) this.play("siren", 0.43, 0.94, true); }
  bossP2(): void { this.play("siren", 0.44, 0.82, true); }
  fusionChord(): void { this.play("metal", 0.22, 1.05); }
  bountyClear(): void { this.play("medic", 0.32, 1.22); }

  /** 轻微调整配乐响度，避免频繁击杀时反复切歌。 */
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
