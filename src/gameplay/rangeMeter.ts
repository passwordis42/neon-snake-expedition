/** 按模拟时间汇总。多段命中和持续伤害在同一帧合并采样，慢放和暂停不改变时间窗口。 */
export class RangeMeter {
  total = 0;
  peak = 0;
  time = 0;
  private sum = 0;
  private start?: number;
  private samples: { t: number; value: number }[] = [];

  tick(dt: number): void {
    this.time += dt;
    while (this.samples.length && this.time - this.samples[0].t >= 3 - 1e-8) {
      this.sum -= this.samples.shift()!.value;
    }
  }

  hit(dmg: number): void {
    if (!(dmg > 0) || !Number.isFinite(dmg)) return;
    this.start ??= this.time;
    this.total += dmg;
    this.peak = Math.max(this.peak, dmg);
    this.sum += dmg;
    const last = this.samples.at(-1);
    if (last && last.t === this.time) last.value += dmg;
    else this.samples.push({ t: this.time, value: dmg });
  }

  get dps(): number {
    if (!this.samples.length || this.start === undefined) return 0;
    return this.sum / Math.min(3, Math.max(1, this.time - this.start));
  }
}
