/** 程序化合成器配乐：十六分音符步进，前瞻调度，强度随战况叠加声部。 */

export type BgmTrack = "menu" | "combat" | "boss" | "shop" | "settle";

interface Song {
  bpm: number;
  /** 每小节根音，MIDI 音高 */
  roots: number[];
  /** 和弦音程 */
  chord: number[];
  kick: string;
  snare: string;
  hat: string;
  bass: string;
  arp: string;
  bassWave: OscillatorType;
  cutoff: number;
  pad: number;
  gain: number;
}

// x 触发；o 弱触发；. 休止。bass/arp 的数字是和弦音序号，大写 O 是高八度根音
const SONGS: Record<BgmTrack, Song> = {
  menu: { bpm: 86, roots: [33, 29, 36, 31], chord: [0, 7, 12, 15], kick: "x.......x.......", snare: "........o.......", hat: "..o...o...o...o.", bass: "0.....0...0.....", arp: "0.1.2.3.2.1.2.3.", bassWave: "triangle", cutoff: 900, pad: 0.05, gain: 0.8 },
  combat: { bpm: 118, roots: [33, 33, 29, 31], chord: [0, 7, 12, 15], kick: "x...x...x...x...", snare: "....x.......x..o", hat: "o.x.o.x.o.x.o.xo", bass: "0.00.0O.0.00.O0.", arp: "0.2.3.1.3.2.0.3.", bassWave: "sawtooth", cutoff: 620, pad: 0.03, gain: 1 },
  boss: { bpm: 134, roots: [28, 28, 29, 27], chord: [0, 7, 12, 13], kick: "x..xx...x..xx.x.", snare: "....x.......x.oo", hat: "xoxoxoxoxoxoxoxo", bass: "00O000O000O00OO0", arp: "3.3.2.3.0.3.2.1.", bassWave: "sawtooth", cutoff: 900, pad: 0.035, gain: 1.05 },
  shop: { bpm: 92, roots: [36, 33, 29, 31], chord: [0, 4, 7, 11], kick: "x.....x...x.....", snare: "....o.......o...", hat: "..o...o...o...o.", bass: "0...0...0..0....", arp: "0...2...3...1...", bassWave: "triangle", cutoff: 800, pad: 0.05, gain: 0.75 },
  settle: { bpm: 72, roots: [29, 33, 31, 28], chord: [0, 7, 12, 15], kick: "x...............", snare: "................", hat: "........o.......", bass: "0.......0.......", arp: "0..1..2..3..2...", bassWave: "triangle", cutoff: 700, pad: 0.06, gain: 0.75 },
};

const AHEAD = 0.22;
const TICK_MS = 60;
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class Music {
  private song: Song | null = null;
  private bus: GainNode | null = null;
  private delay: DelayNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextT = 0;
  intensity = 0.4;

  constructor(
    private ctx: BaseAudioContext,
    private out: AudioNode,
    private noise: AudioBuffer,
  ) {}

  get playing(): boolean {
    return this.song !== null;
  }

  play(track: BgmTrack, fade: number): void {
    this.stop(fade);
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.song = SONGS[track];
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.linearRampToValueAtTime(this.song.gain, t + fade);
    bus.connect(this.out);
    this.bus = bus;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = (60 / this.song.bpm) * 0.75;
    const back = ctx.createGain();
    back.gain.value = 0.34;
    delay.connect(back).connect(delay);
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    delay.connect(wet).connect(bus);
    this.delay = delay;
    this.step = 0;
    this.nextT = t + 0.05;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  stop(fade: number): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.song = null;
    const bus = this.bus;
    this.bus = null;
    this.delay = null;
    if (!bus) return;
    const t = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), t);
    bus.gain.linearRampToValueAtTime(0.0001, t + fade);
    setTimeout(() => bus.disconnect(), fade * 1000 + 400);
  }

  /** 把 [现在, until) 内的音符排进时间线；离线渲染时可直接传入终点。 */
  schedule(until = this.ctx.currentTime + AHEAD): void {
    const s = this.song;
    if (!s || !this.bus) return;
    // 后台标签页恢复时丢弃积压的步子
    if (this.nextT < this.ctx.currentTime - 0.3) this.nextT = this.ctx.currentTime + 0.05;
    const len = 60 / s.bpm / 4;
    while (this.nextT < until) {
      this.note(s, this.step, this.nextT + (this.step % 2 ? len * 0.08 : 0), len);
      this.step++;
      this.nextT += len;
    }
  }

  private note(s: Song, step: number, t: number, len: number): void {
    const i = step % 16;
    const bar = Math.floor(step / 16);
    const root = s.roots[bar % s.roots.length];
    const hot = this.intensity;
    if (s.kick[i] !== ".") this.kick(t, 0.17);
    if (s.snare[i] !== "." && hot > 0.2) this.burst(t, s.snare[i] === "x" ? 0.075 : 0.03, 0.15, "bandpass", 1900);
    if (s.hat[i] !== "." && hot > 0.35) this.burst(t, s.hat[i] === "x" ? 0.026 : 0.013, 0.04, "highpass", 8200);
    const b = s.bass[i];
    if (b !== ".") this.synth(t, hz(root + (b === "O" ? 12 : 0)), len * 1.5, s.bassWave, 0.075, s.cutoff * (0.7 + hot * 0.9), false);
    const a = s.arp[i];
    if (a !== "." && hot > 0.5) this.synth(t, hz(root + 36 + s.chord[Number(a)]), len * 1.8, "square", 0.012 + hot * 0.008, 1400 + hot * 2200, true);
    if (i === 0) for (const c of s.chord.slice(0, 3)) this.padNote(t, hz(root + 24 + c), len * 16, s.pad);
  }

  private kick(t: number, vol: number): void {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(this.bus!);
    o.start(t);
    o.stop(t + 0.26);
  }

  private burst(t: number, vol: number, dur: number, type: BiquadFilterType, freq: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.bus!);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  private synth(t: number, freq: number, dur: number, type: OscillatorType, vol: number, cutoff: number, wet: boolean): void {
    const o = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    f.type = "lowpass";
    f.Q.value = 6;
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(90, cutoff * 0.25), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this.bus!);
    if (wet && this.delay) g.connect(this.delay);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private padNote(t: number, freq: number, dur: number, vol: number): void {
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    f.type = "lowpass";
    f.frequency.setValueAtTime(380, t);
    f.frequency.linearRampToValueAtTime(900, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(380, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol / 3, t + dur * 0.25);
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
    f.connect(g).connect(this.bus!);
    for (const cents of [-9, 8]) {
      const o = this.ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = freq;
      o.detune.value = cents;
      o.connect(f);
      o.start(t);
      o.stop(t + dur * 1.06);
    }
  }
}
