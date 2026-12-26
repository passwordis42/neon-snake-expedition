import type { GameSettings, RadioLanguage } from "../config/r5";
import lines from "../config/radioLines.json";
import timings from "../config/radioIndex.json";
import { RadioQueue, type Call, type Priority } from "../gameplay/radio";

const banks = ["field", "zone", "boss"] as const;
const URLS = (lang: RadioLanguage, bank: string) =>
  new URL("audio/radio/" + lang + "-" + bank + ".mp3?v=920", document.baseURI).href;

/** A single voice on the game's master bus. No microphone, OS voice or inference at runtime. */
export class BattleRadio {
  private ctx?: AudioContext;
  private channel?: GainNode;
  private settings?: GameSettings;
  private lang: RadioLanguage = "zh";
  private controller?: AbortController;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Set<string>();
  private queue = new RadioQueue();
  private timer?: number;
  private speaking?: { src: AudioBufferSourceNode; gain: GainNode; priority: Priority; key: Call };
  private duck?: (active: boolean) => void;
  private available = false;

  connect(ctx: AudioContext, master: GainNode, duck: (active: boolean) => void): void {
    this.ctx = ctx;
    this.channel = ctx.createGain();
    this.channel.connect(master);
    this.duck = duck;
    this.warm();
  }

  configure(s: GameSettings, enabled: boolean): void {
    const changed = s.radioLanguage !== this.lang;
    this.settings = { ...s };
    this.available = enabled && s.radioOn && s.voiceVolume > 0 && s.volume > 0;
    if (changed || !this.available) {
      this.stop(true);
      this.controller?.abort();
      this.controller = undefined;
      this.loading.clear();
      if (changed) this.buffers.clear();
      this.lang = s.radioLanguage;
    }
    if (!s.radioCaptions) this.caption();
    this.warm();
  }

  warm(): void {
    if (!this.ctx || !this.channel || !this.settings || !this.available) return;
    this.channel.gain.setTargetAtTime(this.settings.voiceVolume * .68, this.ctx.currentTime, .018);
    this.controller ??= new AbortController();
    for (const bank of banks) this.load(bank);
  }

  private load(bank: string): void {
    if (!this.ctx || !this.controller || this.buffers.has(bank) || this.loading.has(bank)) return;
    const ctx = this.ctx;
    const signal = this.controller.signal;
    this.loading.add(bank);
    void fetch(URLS(this.lang, bank), { signal }).then(r => {
      if (!r.ok) throw new Error("Radio " + r.status);
      return r.arrayBuffer();
    }).then(data => ctx.decodeAudioData(data)).then(buffer => {
      if (!signal.aborted) this.buffers.set(bank, buffer);
    }).catch(() => {
      if (!signal.aborted && bank === "field") this.status("语音加载失败，请重试");
    }).finally(() => { if (!signal.aborted) this.loading.delete(bank); });
  }

  say(key: Call, priority: Priority = 2, group: string = key, cooldown = 10000, live?: () => boolean): void {
    if (!this.available || !this.settings || !this.ctx || document.hidden) return;
    const now = performance.now();
    const ttl = key === "test" ? 9000 : group === "arrival" ? 2400
      : priority === 5 ? 1450 : priority === 4 ? 700 : 850;
    if (!this.queue.offer({ key, priority, group, gap: cooldown, expires: now + ttl, live }, now, this.settings.radioDensity)) return;
    const [bank] = timings[this.lang][key];
    this.load(String(bank));
    // Coalesce hits in the same simulation step. Danger calls go out on the next task.
    this.schedule(priority >= 4 || key === "charge" || key === "laser" ? 0 : priority === 1 ? 120 : 45);
  }

  preview(): void {
    this.stop();
    if (!this.available || !this.ctx) {
      this.status("请先开启总音量和战报语音");
      return;
    }
    this.status("正在接通…");
    this.say("test", 5, "test", 0);
  }

  private schedule(delay: number): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.pump(), delay);
  }

  private pump(): void {
    const ctx = this.ctx, s = this.settings;
    if (!ctx || !this.channel || !s || !this.available || document.hidden) return;
    const now = performance.now();
    const p = this.queue.next(now, s.radioDensity, this.speaking?.priority ?? 0);
    if (p && ctx.state === "running") {
      const [bank, at, duration] = timings[this.lang][p.key];
      const buffer = this.buffers.get(String(bank));
      if (buffer) {
        this.silence();
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        src.connect(gain).connect(this.channel);
        const begin = ctx.currentTime + .025;
        this.duck?.(true);
        this.speaking = { src, gain, priority: p.priority, key: p.key };
        this.queue.started(p, now);
        if (p.key === "test") this.status(lines.test[{zh:0,en:1,ja:2}[this.lang]]);
        else if (s.radioCaptions) this.caption(p.key, p.priority);
        src.onended = () => {
          src.disconnect();
          gain.disconnect();
          if (this.speaking?.src !== src) return;
          this.speaking = undefined;
          this.duck?.(false);
          this.caption();
          if (p.key === "test") this.status("");
        };
        src.start(begin, Number(at)/1000, Number(duration)/1000);
        return;
      }
    }
    if (this.queue.waiting) this.schedule(45);
    else if (!this.speaking && document.getElementById("radioStatus")?.textContent === "正在接通…") this.status("语音未就绪，请重试");
  }

  private status(value: string): void {
    const status = document.getElementById("radioStatus");
    if (status) status.textContent = value;
  }

  private caption(key?: Call, priority = 0): void {
    const node = document.getElementById("radioCaption");
    if (!node) return;
    node.hidden = !key;
    node.classList.toggle("urgent", priority === 4);
    node.textContent = key ? lines[key][0] : "";
  }

  private silence(): void {
    const old = this.speaking;
    if (!old || !this.ctx) return;
    this.speaking = undefined;
    old.gain.gain.setTargetAtTime(0, this.ctx.currentTime, .005);
    old.src.stop(this.ctx.currentTime + .02);
    this.duck?.(false);
    this.caption();
    if (old.key === "test") this.status("");
  }

  stop(reset = false): void {
    this.queue.clear(reset);
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
    this.silence();
  }
}
