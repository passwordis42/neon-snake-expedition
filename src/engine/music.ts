export type BgmTrack = "menu" | "combat" | "boss" | "shop" | "settle";

const suites = { menu: "hangar", shop: "hangar", settle: "hangar", combat: "pursuit", boss: "siege" } as const;
type Suite = (typeof suites)[BgmTrack] | "hardware" | "interface";

/** 曲目和音效按需解码一次。载入失败不阻塞游戏，之后切换场景可重新请求。 */
export class Recordings {
  private cache = new Map<Suite, Promise<AudioBuffer>>();
  constructor(private ctx: AudioContext) {}

  get(key: Suite): Promise<AudioBuffer> {
    const cached = this.cache.get(key);
    if (cached) return cached;
    const load = fetch(new URL(`audio/${key}.mp3${key === "hardware" ? "?v=96" : ""}`, document.baseURI))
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

/** 同一曲目跨界面延续播放，先准备下一段录音，再交叉淡入。 */
export class Music {
  private current?: { source: AudioBufferSourceNode; gain: GainNode };
  private wanted?: Suite;
  private volume: GainNode;

  constructor(private ctx: AudioContext, dest: GainNode, private recordings: Recordings) {
    this.volume = ctx.createGain();
    this.volume.connect(dest);
  }

  get playing(): boolean { return !!this.wanted; }

  set intensity(value: number) {
    this.volume.gain.setTargetAtTime(0.38 + 0.17 * value, this.ctx.currentTime, 0.22);
  }

  play(track: BgmTrack, fade: number): void {
    const key = suites[track];
    if (this.wanted === key) return;
    this.wanted = key;
    this.recordings.get(key).then((buffer) => {
      if (key !== this.wanted || this.current?.source.buffer === buffer) return;
      this.fadeOut(fade);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;
      source.connect(gain).connect(this.volume);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + fade);
      source.start();
      this.current = { source, gain };
    }).catch(() => { if (this.wanted === key) this.wanted = undefined; });
  }

  private fadeOut(fade: number): void {
    if (!this.current) return;
    const { source, gain } = this.current;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + fade);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.stop(now + fade);
    this.current = undefined;
  }

  stop(fade: number): void {
    this.wanted = undefined;
    this.fadeOut(fade);
  }
}
