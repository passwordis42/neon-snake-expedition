/** 战斗时间驱动。每次命中可积累小数层，普通减速独立计时并取较强效果。 */
export interface ChillState {
  freezeT: number;
  boss?: boolean;
  chill?: number;
  chillT?: number;
  thawT?: number;
  /** 绝对零度参与本轮积累。叠层散尽或免控到期即清除。 */
  zeroChill?: boolean;
  blizzard?: { left: number; next: number };
}
export const CHILL = { max: 4, hold: 2.4, decay: 0.6, resist: 0.55, immune: 3, pulse: 0.2 } as const;

export function controlImmune(e: Pick<ChillState, "zeroChill" | "thawT">): boolean {
  return !!e.zeroChill && (e.thawT ?? 0) > 0;
}

export function chillSpeed(e: ChillState): number {
  if (e.freezeT > 0) return e.boss ? 0.8 : 0;
  return 1 - (e.chill || 0) * (e.boss ? 0.05 : 0.12);
}

/** 每击最多两层。冰封和刚解冻时不能重新积累，也不能刷新冻结计时。 */
export function addChill(e: ChillState, amount: number, duration: number, zero = false): boolean {
  if (e.freezeT > 0 || (e.thawT || 0) > 0 || amount <= 0) return false;
  if (zero) e.zeroChill = true;
  e.chill = (e.chill || 0) + Math.min(amount, 2);
  e.chillT = CHILL.hold;
  if (e.chill < CHILL.max) return false;
  e.chill = e.chillT = 0;
  e.freezeT = e.blizzard ? (e.boss ? 2.5 : 5) : duration * (e.boss ? 0.3 : 1);
  delete e.blizzard;
  return true;
}

/** 极寒刃影的大招在 0.6 秒内连续降温。已经结冰的敌人只受伤与易伤，不再叠加锁定。 */
export function blizzard(e: ChillState): void {
  if (e.freezeT > 0 || controlImmune(e)) return;
  e.thawT = 0;
  e.blizzard = { left: 3, next: CHILL.pulse };
  addChill(e, 1, 5);
}

export function tickChill(e: ChillState, dt: number): void {
  if (e.freezeT > 0) {
    if (e.freezeT > dt + 1e-8) {
      e.freezeT -= dt;
      return;
    }
    // 首帧只扣除超出冰封的时间，暂停和低帧率下依旧有完整的免控期。
    dt = Math.max(0, dt - e.freezeT);
    e.freezeT = 0;
    e.thawT = e.zeroChill ? CHILL.immune : CHILL.resist;
  }
  if (e.thawT) {
    e.thawT = Math.max(0, e.thawT - dt);
    if (e.thawT < 1e-8) {
      e.thawT = 0;
      delete e.zeroChill;
    }
  }
  if (e.blizzard) {
    e.blizzard.next -= dt;
    while (e.blizzard && e.blizzard.next <= 1e-6) {
      e.blizzard.next += CHILL.pulse;
      e.blizzard.left--;
      if (addChill(e, 1, 5)) return;
      if (!e.blizzard.left) delete e.blizzard;
    }
  }
  if (!e.chill) return;
  e.chillT = (e.chillT ?? 0) - dt;
  while (e.chill && e.chillT <= 1e-6) {
    e.chill = Math.max(0, e.chill - 1);
    if (!e.chill) delete e.zeroChill;
    e.chillT += CHILL.decay;
  }
}
