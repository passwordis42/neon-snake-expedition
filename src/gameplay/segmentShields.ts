import type { SegKind } from "../config/segments";

export interface ShieldCell {
  kind: SegKind;
  shield?: number;
  shieldMax?: number;
  shieldDelay?: number;
  shieldFlash?: number;
  paralyzed?: boolean;
}

// 由蛇头的基础护盾决定分段容量，各节独立受击和回充。盘踞的主动屏障另行结算。
export const SHIELD_DELAY = 4;
export const SHIELD_REFILL = 6;

export function splitCore(total: number) {
  const shield = Math.floor(total / 2);
  return { hp: total - shield, maxHp: total - shield, shield, shieldMax: shield, coreCapacity: shield };
}

export function bodyCell(capacity: number, heavy = false, bonus = 0) {
  const max = Math.round(capacity * (heavy ? 0.5 : 1/3)) + bonus;
  return { shield: max, shieldMax: max };
}

export function recharge(s: ShieldCell, dt: number, rate = 1) {
  s.shieldFlash = Math.max(0, (s.shieldFlash || 0) - dt);
  const delay = s.shieldDelay || 0;
  s.shieldDelay = Math.max(0, delay - dt);
  const max = s.shieldMax || 0;
  if (!max || s.paralyzed || dt <= delay || s.shield === max) return;
  s.shield = Math.min(max, (s.shield || 0) + max * rate * (dt - delay) / SHIELD_REFILL);
}

export function fullyCharge(segs: ShieldCell[]) {
  for (const s of segs) {
    s.shield = s.paralyzed ? 0 : s.shieldMax;
    s.shieldFlash = s.shieldDelay = 0;
  }
}
