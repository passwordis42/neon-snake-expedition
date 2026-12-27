import { bossKindFor, chapterOf, isBossWave, type PocketId } from "../config/campaign";
import type { RouteId } from "../config/r4";

const maps = ["M01", "M02", "M03", "M04"] as const;
const bosses = [
  ["B01-1", "B01-2"], ["B02-1", "B02-2"], ["B03-1", "B03-2"],
  ["B04-1", "B04-2"], ["B05-1", "B05-2"],
] as const;
const pockets = { treasure: "R01", orchard: "R02", trial: "R03", cursed: "R04" } as const;
const districts = { elite_zone: "Z01", repair_zone: "Z02", black_market_zone: "Z03" } as const;
export type Stinger = "ST01" | "ST02" | "ST03" | "ST04";
export type BgmTrack = "T00" | "S01" | "S02" | "S03" | typeof maps[number]
  | typeof bosses[number][number] | typeof pockets[PocketId] | typeof districts[keyof typeof districts];

/** 异界独占房间曲。无尽模式的地图和首领分别轮换，不按地图猜首领。 */
export function battleTrack(wave: number, route: RouteId | null, pocket?: PocketId, p2 = false): BgmTrack {
  if (pocket) return pockets[pocket];
  if (isBossWave(wave)) return bosses[bossKindFor(wave)][p2 ? 1 : 0];
  if (route && route !== "rift_zone") return districts[route];
  return maps[chapterOf(wave)];
}

type Sample = "hardware" | "interface" | "combat" | Stinger;
export function audioUrl(key: Sample | BgmTrack): string {
  const path = key === "hardware" ? "hardware.mp3?v=96" : key === "interface" || key === "combat" ? key + ".mp3" : "ost/" + key + ".mp3";
  return new URL("audio/" + path, document.baseURI).href;
}

/** 只缓存短音效。长曲交给浏览器流式播放，避免在手机上累计数百 MB 解码缓冲。 */
export class Recordings {
  private cache = new Map<Sample, Promise<AudioBuffer>>();
  constructor(private ctx: AudioContext) {}

  get(key: Sample): Promise<AudioBuffer> {
    const cached = this.cache.get(key);
    if (cached) return cached;
    const load = fetch(audioUrl(key))
      .then((r) => {
        if (!r.ok) throw new Error("Audio " + r.status);
        return r.arrayBuffer();
      })
      .then((bytes) => this.ctx.decodeAudioData(bytes))
      .catch((error) => { this.cache.delete(key); throw error; });
    this.cache.set(key, load);
    return load;
  }
}

interface Deck {
  audio: HTMLAudioElement;
  gain: GainNode;
  key?: BgmTrack;
  timer?: number;
}

export class Music {
  private decks: Deck[] = [];
  private current?: Deck;
  private wanted?: BgmTrack;
  private revision = 0;
  private cueRevision = 0;
  private cue?: AudioBufferSourceNode;
  private volume: GainNode;
  private duck: GainNode;
  private hidden = false;

  constructor(private ctx: AudioContext, dest: GainNode, private recordings: Recordings) {
    this.volume = ctx.createGain();
    this.volume.connect(dest);
    this.duck = ctx.createGain();
    this.duck.connect(this.volume);
  }

  get playing(): boolean { return !!this.wanted; }

  static levelAt(intensity: number): number { return 0.38 + 0.17 * intensity; }

  set intensity(value: number) {
    this.volume.gain.setTargetAtTime(Music.levelAt(value), this.ctx.currentTime, 0.22);
  }

  private newDeck(): Deck {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = "none";
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    this.ctx.createMediaElementSource(audio).connect(gain).connect(this.duck);
    const deck = { audio, gain };
    this.decks.push(deck);
    return deck;
  }

  private ramp(d: Deck, level: number, fade: number): void {
    window.clearTimeout(d.timer);
    const now = this.ctx.currentTime;
    const param = d.gain.gain;
    const start = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(start, now);
    param.linearRampToValueAtTime(level, now + fade);
    if (!level) d.timer = window.setTimeout(() => d.audio.pause(), fade * 1000 + 30);
  }

  play(track: BgmTrack, fade: number): void {
    if (track === this.wanted) return;
    if (track === "T00" || track === "S01" || track === "S03") this.clearCue();
    this.wanted = track;
    const revision = ++this.revision;
    // 停止尚未就绪的旧请求，保留仍在发声的声道直至目标可播。
    for (const deck of this.decks) {
      if (deck !== this.current && deck.timer === undefined) deck.audio.pause();
    }
    if (this.hidden || document.hidden) return;
    try {
      const d = this.current?.key === track ? this.current
        : this.decks.find((slot) => slot !== this.current) ?? this.newDeck();
      window.clearTimeout(d.timer);
      d.timer = undefined;
      if (d !== this.current) {
        d.audio.pause();
        d.gain.gain.cancelScheduledValues(this.ctx.currentTime);
        d.gain.gain.value = 0;
        d.key = track;
        d.audio.src = audioUrl(track);
      }
      void d.audio.play().then(() => {
        if (revision !== this.revision) return;
        if (this.current && this.current !== d) this.ramp(this.current, 0, fade);
        this.current = d;
        this.ramp(d, 1, fade);
      }).catch(() => {
        if (revision === this.revision) this.wanted = undefined;
      });
    } catch {
      this.wanted = undefined;
    }
  }

  /** 页面隐藏时媒体元素自身也要暂停，否则音频上下文暂停后仍会向前播放。 */
  suspend(): void {
    ++this.revision;
    this.hidden = true;
    for (const d of this.decks) d.audio.pause();
  }

  resume(track: BgmTrack | null, fade: number): void {
    if (document.hidden) return;
    if (this.hidden) {
      this.hidden = false;
      this.wanted = undefined;
    }
    if (track && !this.wanted) this.play(track, fade);
  }

  private clearCue(): void {
    ++this.cueRevision;
    this.cue?.stop();
    this.cue = undefined;
    this.duck.gain.cancelScheduledValues(this.ctx.currentTime);
    this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.04);
  }

  stinger(key: Stinger): void {
    this.clearCue();
    const id = this.cueRevision;
    const started = performance.now();
    void this.recordings.get(key).then(buffer => {
      if (id !== this.cueRevision || performance.now() - started > 2200 || document.hidden) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.volume);
      this.cue = src;
      const now = this.ctx.currentTime;
      this.duck.gain.setTargetAtTime(0.23, now, 0.035);
      this.duck.gain.setTargetAtTime(1, now + Math.max(0, buffer.duration - 0.26), 0.09);
      src.onended = () => { if (this.cue === src) this.cue = undefined; src.disconnect(); };
      src.start();
    }).catch(() => {});
  }

  stop(fade: number): void {
    ++this.revision;
    this.clearCue();
    this.wanted = undefined;
    for (const d of this.decks) this.ramp(d, 0, fade);
    this.current = undefined;
  }
}
