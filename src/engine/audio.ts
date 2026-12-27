import { DEFAULT_SETTINGS, type GameSettings } from "../config/r5";
import type { WeaponId } from "../config/weapons";
import type { ImpactStyle } from "../config/juice";
import { COMBAT, HITS, SHOTS, type CombatClip } from "./combatSound";
import { AUDIO_MIX } from "../config/r6";
import { R13_AUDIO } from "../config/r13";
import { Music, Recordings, type BgmTrack, type Stinger } from "./music";

export type { BgmTrack };

const BGM_FADE = Math.min(R13_AUDIO.fadeMax, Math.max(R13_AUDIO.fadeMin, R13_AUDIO.bgmFade));

// 机械音效素材剪辑后在 hardware.mp3 中的起点与时长，单位秒。
const CLIPS = {
  bolt: [0.10000, 0.23000],
  boom: [0.43000, 0.41500],
  arc: [0.94500, 1.09500],
  flare: [2.14000, 0.84000],
  acid: [3.08000, 0.98000],
  ice: [4.16000, 0.61000],
  bass: [4.87000, 1.15500],
  click: [6.12500, 0.09600],
  coin: [6.32100, 0.25500],
  medic: [6.67600, 1.04000],
  metal: [7.81600, 0.97000],
  charge: [8.88600, 1.34300],
  block: [10.32900, 0.80200],
  crack: [11.23100, 0.72000],
  thrust: [12.05100, 0.82000],
  siren: [12.97100, 0.64000],
  power: [13.71100, 1.40100],
  rush: [15.21200, 0.55000],
  pop: [15.86200, 0.23000],
  zap: [16.19200, 0.22000],
  hit: [16.51200, 0.17500],
  latch: [16.78700, 1.27000],
  armor: [18.15700, 0.18400],
  break: [18.44100, 0.86000],
  relay: [19.40100, 0.49000],
  scrap: [19.99100, 0.69000],
  gate: [20.78100, 1.13500],
  spark: [22.01600, 0.40500],
} as const;
const INTERFACE = {
  shard: [0.074, 0.32], pickup: [1.625, 0.22], hover: [2.818, 0.21],
  accept: [4.27, 0.34], switch: [5.56, 0.22], back: [6.785, 0.32], travel: [8.18, 2.3],
} as const;
type Cue = keyof typeof INTERFACE;
type Clip = keyof typeof CLIPS;
const GUNS: Record<WeaponId | "sub", Clip> = {
  sub: "pop", blaster: "bolt", shotgun: "boom", laser: "flare", missile: "thrust",
  tesla: "arc", flamer: "rush", frost: "ice", blade: "rush", mine: "metal",
  sniper: "crack", boomerang: "rush", poison: "acid", plasma: "flare", shockwave: "block",
  swift: "rush", sawwing: "metal", maul: "block", valkyrie: "power",
  kestrel: "bolt", harrier: "thrust", kite: "arc", carrier: "power",
  stormgun: "boom", dragon: "power", zero: "ice", cluster: "thrust", thousand: "rush",
  sunwheel: "metal", arcrail: "arc", acidrain: "acid",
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
  private listening = false;
  private recordings?: Recordings;
  private effects?: AudioBuffer;
  private combat?: AudioBuffer;
  private combatPending?: Promise<void>;
  private offense?: GainNode;
  private alternateShot = false;
  private alternateHit = false;
  private heavyHitUntil = 0;
  private cueDuck?:GainNode;
  private cueUntil=0;
  private retryCombatAt = 0;
  private uiEffects?: AudioBuffer;
  private uiPending?: Promise<void>;
  private lastUI?: { cue: Cue; gain: number; rate: number; at: number };
  private intensity = 0.4;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxVoices = 0;
  private mix = { ...DEFAULT_SETTINGS };
  private score?: GainNode;
  private effectsBus?: GainNode;

  setMix(s: GameSettings): void {
    this.mix = { ...s };
    if (!this.ctx || !this.score || !this.effectsBus) return;
    const t = this.ctx.currentTime;
    this.score.gain.setTargetAtTime(s.musicVolume, t, .14);
    this.effectsBus.gain.setTargetAtTime(s.effectsVolume, t, .14);
  }

  private unlockBound = false;

  setEnabled(v: boolean): void {
    if (v === this.enabled) return;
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
    if (v === this.bgmOn) return;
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
    if (this.listening) {
      this.ac(true);
      return;
    }
    const ctx = this.ac();
    if (!ctx) return;
    if (!this.effects || !this.uiEffects || !this.combat) this.loadEffects();
    if (this.bgmOn && this.bgm) this.music?.resume(this.bgm, BGM_FADE);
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
    this.music?.suspend();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    void ctx.suspend().catch(() => undefined);
  }

  private ac(preview = false): AudioContext | null {
    if (!this.enabled && !preview) return null;
    try {
      const Ctor = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        || (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = this.ctx || new Ctor();
      this.ensureGraph(this.ctx);
      // Safari 被通话中断时也需要在下一次用户手势恢复。
      if (this.ctx.state !== "running" && this.ctx.state !== "closed") void this.ctx.resume().catch(() => undefined);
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
    this.score = ctx.createGain();
    this.effectsBus = ctx.createGain();
    this.score.gain.value = this.mix.musicVolume;
    this.effectsBus.gain.value = this.mix.effectsVolume;
    this.cueDuck=ctx.createGain();
    this.score.connect(this.cueDuck).connect(this.master);
    this.effectsBus.connect(this.master);
    this.offense = ctx.createGain();
    this.offense.connect(this.effectsBus);
    this.music = new Music(ctx, this.score, this.recordings);
    this.loadEffects();
  }

  private loadEffects(): void {
    if (!this.uiPending && !this.uiEffects && this.recordings) {
      this.uiPending = this.recordings.get("interface").then(b => {
        this.uiEffects = b;
        const pending = this.lastUI;
        if (pending && performance.now() - pending.at < 450) this.cue(pending.cue, pending.gain, pending.rate);
      }).catch(() => {}).finally(() => { this.uiPending = undefined; this.lastUI = undefined; });
    }
    if (!this.combat && !this.combatPending && this.recordings && performance.now()>=this.retryCombatAt) {
      this.combatPending = this.recordings.get("combat").then(b => { this.combat = b; })
        .catch(() => { this.retryCombatAt = performance.now() + 15000; })
        .finally(() => { this.combatPending = undefined; });
    }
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

  /** 连射预留六个声部，其中最后一个专供预警。 */
  private play(key: Clip, volume: number, rate = 1, important = false): void {
    this.sample(this.effects, CLIPS[key], volume, rate, important);
  }

  private sample(buffer: AudioBuffer | undefined, [start, length]: readonly [number, number],
    volume: number, rate: number, important: boolean, bus: "attack"|"defense"|"alert"|"other" = "other", delay = 0): boolean {
    const ctx=this.ctx;
    if (!buffer || !this.enabled || !ctx || !this.effectsBus || ctx.state !== "running") return false;
    const reserve=bus==="alert" ? 0 : bus==="defense" ? 1 : important ? 4 : 6;
    if (this.sfxVoices >= AUDIO_MIX.maxVoices - reserve) return false;
    const src = ctx.createBufferSource();
    const amp = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * AUDIO_MIX.pitchJitter);
    if(bus==="alert" && !delay){
      src.playbackRate.setValueAtTime(src.playbackRate.value,ctx.currentTime);
      src.playbackRate.exponentialRampToValueAtTime(1.45,ctx.currentTime+.11);
    }
    amp.gain.value = volume;
    src.connect(amp).connect(bus==="attack" && this.offense ? this.offense : this.effectsBus);
    this.sfxVoices++;
    src.onended = () => {
      this.sfxVoices--;
      src.disconnect();
      amp.disconnect();
    };
    src.start(ctx.currentTime+delay, start, length);
    return true;
  }

  private due(key: string, ms: number): boolean {
    const now = performance.now();
    if (now - (this.last[key] ?? -Infinity) < ms) return false;
    this.last[key] = now;
    return true;
  }

  // 新音效加载期间或下载失败时，仍然使用原有机械音效。
  private attack(clip:CombatClip, fallback:Clip, gain:number, rate=1, important=false) {
    return this.sample(this.combat ?? this.effects, this.combat ? COMBAT[clip] : CLIPS[fallback],
      gain,rate,important,"attack");
  }

  shoot(id: WeaponId | "sub", tail = false): void {
    if (id === "sub") {
      if (this.due("sub", 147)) this.attack("burst","pop",.105,1.32);
      return;
    }
    const [clip,gain,rate,group,gap]=SHOTS[id];
    // 主动尾技及不同发声类型可同时响。只有真正播出的射击才占用单武器冷却。
    const now=performance.now(), lane=tail ? "tail" : "shot:"+group;
    if (!tail && now-(this.last[id]??-Infinity)<gap) return;
    if (now-(this.last[lane]??-Infinity)<(tail ? 54 : AUDIO_MIX.shootGapMs)) return;
    const alternate=clip==="pulse" && this.alternateShot;
    const layered=now-(this.last[lane]??-Infinity)<135;
    if (this.attack(alternate ? "pulseB" : clip,GUNS[id],tail ? .34 : gain*(layered?.68:1),rate,tail)) {
      this.last[lane]=now;
      if(!tail) this.last[id]=now;
      if(clip==="pulse") this.alternateShot=!this.alternateShot;
    }
  }

  followUp():void { if(this.due("follow",48)) this.attack("burst","bolt",.21,1.1); }
  intercept():void { if(this.due("intercept",100)) this.attack("cut","metal",.21,1.4); }

  hit(style: ImpactStyle, crit: boolean): void {
    if (crit) {
      if (this.due("crit",112)) this.attack("crit","metal",.275,1,true);
      return;
    }
    if (!this.due("impact", AUDIO_MIX.hitGapMs * 2)) return;
    const [clip,gain,rate]=HITS[style];
    if (clip==="strike") this.alternateHit=!this.alternateHit;
    this.attack(clip==="strike" && this.alternateHit ? "strikeB" : clip, IMPACTS[style],gain,rate);
  }

  explode(r: number): void {
    if (this.due("blast", 145)) this.attack("blast","bass",r > 100 ? .288 : .225,r > 100 ? .85 : 1.19);
  }

  kill(tier: 0 | 1 | 2 | 3): void {
    if (tier === 3) { this.play("power", 0.44, 0.96, true); this.attack("blast","break",.32,.79,true); }
    else if (this.due("kill", 140)) this.attack("down","scrap",tier === 2 ? .23 : tier ? .18 : .135,tier === 2 ? .74 : tier ? 1 : 1.22);
  }

  /** 受击时短暂压低进攻音量，不动护盾、装甲、预警与音乐。 */
  private damage(clip:"guard"|"shatter"|"armor"|"hull"|"wreck",fallback:Clip,volume:number,gap:number,rate=1) {
    if (!this.enabled || !this.ctx || !this.offense || !this.due(clip,gap)) return;
    if (!this.sample(this.combat ?? this.effects,this.combat ? COMBAT[clip] : CLIPS[fallback],
      volume,rate,true,"defense")) return;
    const t=this.ctx.currentTime, gain=this.offense.gain;
    const light=clip==="guard" || clip==="armor";
    // 同一帧有多节挨打时，轻击不能缩短破盾或蛇头受损的提示。
    if (light && t < this.heavyHitUntil) return;
    if (!light) { this.heavyHitUntil = t + .12; this.makeRoom(.19); }
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(gain.value,t);
    gain.linearRampToValueAtTime(light ? .56 : .31, t + .008);
    gain.setTargetAtTime(1, t + (light ? .05 : .10), light ? .042 : .075);
  }

  private makeRoom(hold:number) {
    if(!this.ctx || !this.cueDuck)return;
    const t=this.ctx.currentTime, gain=this.cueDuck.gain;
    this.cueUntil=Math.max(t+hold,this.cueUntil);
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(.48,t,.012);
    gain.setTargetAtTime(1,this.cueUntil,.08);
  }

  windup(boss=false):void {
    if(!this.ctx || !this.enabled || !this.due(boss?"bossWindup":"foeWindup",boss?450:680))return;
    if(!this.sample(this.effects,CLIPS.zap,boss?.265:.15,.84,true,"alert"))return;
    this.sample(this.effects,CLIPS.click,boss?.29:.19,1.58,true,"alert",.078);
    this.makeRoom(.16);
  }
  reconnect():void {
    if(!this.enabled||!this.due("restart",180))return;
    if(this.sample(this.effects,CLIPS.relay,.34,1.46,true,"defense"))this.makeRoom(.2);
  }
  shieldHit(broken: boolean,head=false): void {
    if (broken) this.damage("shatter","break",head?.365:.305,150,head?1.26:1.06);
    else this.damage("guard","spark",.29,114);
  }
  bodyHit(): void { this.damage("armor","armor",.297,124); }
  hurt(): void { this.damage("hull","scrap",.414,115,.84); }
  segmentBreak(): void { this.damage("wreck","break",.36,155); }

  async previewCombat(): Promise<void> {
    this.unlock();
    if(!this.enabled || !this.due("preview",1300)) return;
    const started=performance.now();
    await this.combatPending;
    if(performance.now()-started>850) return;
    if(!this.combat) { this.play("boom",.32); return; }
    // 用音频时钟排好四个事件，不占用战斗的限流或改变混音。
    this.sample(this.combat,COMBAT.pulse,.34,1,true);
    this.sample(this.combat,COMBAT.crit,.275,1,true,"other",.19);
    this.sample(this.combat,COMBAT.shatter,.335,1,true,"other",.51);
    this.sample(this.combat,COMBAT.hull,.414,1,true,"other",.94);
  }

  private cue(cue: Cue, gain: number, rate = 1): void {
    if (!this.enabled) return;
    if (!this.uiEffects && cue !== "hover") {
      this.lastUI = { cue, gain, rate, at: performance.now() };
      return;
    }
    this.sample(this.uiEffects, INTERFACE[cue], gain, rate, cue !== "hover" && cue !== "shard");
  }

  weaponCrate(): void { this.cue("pickup", 0.44, 1.05); }
  experience(): void { if (this.due("shard", 82)) this.cue("shard", 0.092, 1.06); }
  hover(): void { if (this.due("hover", 95)) this.cue("hover", 0.12); }
  confirm(): void { this.cue("accept", 0.24); }
  travel(): void { this.cue("travel", 0.45, 1.28); }
  interact(act: string): void {
    if (act === "sampleSfx") return;
    if (["go","start","confirmNew","nextWave","lv","waveReward","pickTrait","route","dailyStart","settle"].includes(act)) this.confirm();
    else if (/^(close|cancel|leave|menu|undo|resume|inspectClose|pauseBack)/.test(act)) this.cue("back", 0.17, 0.78);
    else if (act && !["equipChip","char"].includes(act)) this.cue("switch", 0.33);
  }
  pick(): void { if (this.due("pick", 155)) this.play("coin", 0.105, 1.23); }
  tailCharge(): void { this.play("bolt", 0.22, 1.58, true); }
  wave(): void { this.play("latch", 0.3, 1.2, true); }
  ult(): void { this.play("power", 0.52, 1, true); }
  evo(): void { this.play("power", 0.48, 1.15, true); }
  ram(): void { if (this.due("ram", 110)) this.attack("hammer","boom",.31,.88,true); }
  dash(): void { if (this.due("dash", 330)) this.play("thrust", 0.28, 1.15, true); }
  coilUp(): void { this.play("charge", 0.32, 1.1); }
  coilBlock(charge: number): void {
    if (this.due("block", 130)) this.play("block", 0.26, 0.86 + charge * 0.28);
  }
  coilCharge(level: number): void { if (this.due("coil", 270)) this.play("bolt", 0.18, 0.8 + level * 0.13); }
  coilLow(): void { if (this.due("low", 1150)) this.play("siren", 0.13, 1.3); }
  coilDenied(): void { if (this.due("denied", 340)) this.play("click", 0.16, 0.63); }
  coilBreak(): void { this.play("ice", 0.35, 0.73, true); this.play("crack", 0.31); }
  strike(level: number): void {
    this.play("thrust", 0.35, 1, true);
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
  bossAlarm(): void { if (this.due("boss", 1200)) this.play("gate", 0.37, 1, true); }
  bossP2(): void { this.play("relay", 0.36, 0.88, true); }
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
    if (this.listening || !this.enabled || !this.bgmOn) return;
    if (!this.ac() || !this.music) return;
    this.intensity = track.startsWith("B") ? 1 : track.startsWith("S") ? 0.3 : 0.5;
    this.music.intensity = this.intensity;
    this.music.play(track, BGM_FADE);
  }

  /** 试听期间保留机库的播放位置。用户手势只能唤醒试听，不能同时重启机库曲。 */
  openOst(audio: HTMLAudioElement) {
    this.listening = true;
    const ctx = this.ac(true);
    this.music?.suspend();
    // 同一音频上下文和限幅器，独立试听音量。手机上直接写 media.volume 可能无效。
    let source: MediaElementAudioSourceNode | undefined;
    try {
      source = ctx?.createMediaElementSource(audio);
    } catch { /* 部分 WebView 仅支持直接播放媒体元素。 */ }
    const gain = source && ctx?.createGain();
    if (gain && source && this.compressor) source.connect(gain).connect(this.compressor);
    const level = (this.volume || DEFAULT_SETTINGS.volume) * Music.levelAt(.5);
    const setVolume = (value: number) => {
      if (gain && ctx) gain.gain.setTargetAtTime(level * value, ctx.currentTime, .02);
      else audio.volume = level * value;
    };
    if (gain) gain.gain.value = level * this.mix.musicVolume;
    else setVolume(this.mix.musicVolume);
    return {
      volume: this.mix.musicVolume,
      autoplay: this.enabled && this.bgmOn && this.mix.musicVolume > 0,
      setVolume,
      close: () => {
        audio.pause();
        source?.disconnect();
        gain?.disconnect();
        this.listening = false;
        this.music?.resume(this.enabled && this.bgmOn ? this.bgm : null, BGM_FADE);
      },
    };
  }

  stinger(key: Stinger): void {
    if (this.enabled && this.bgmOn && this.ac()) this.music?.stinger(key);
  }

  stopBgm(fade: number = BGM_FADE): void {
    this.music?.stop(Math.min(R13_AUDIO.fadeMax, Math.max(R13_AUDIO.fadeMin, fade)));
  }
}
