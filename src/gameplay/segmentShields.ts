import { BODY, type SegKind } from "../config/segments";

export interface ShieldCell {
  kind: SegKind;
  shield?: number;
  shieldMax?: number;
  shieldDelay?: number;
  shieldFlash?: number;
  paralyzed?: boolean;
}

// 各节独立受击和回充。盘踞的主动屏障另行结算。
export const SHIELD_DELAY = 4;
export const SHIELD_REFILL = 6;

/** 出击时已有一节和一把主武器。记下已计入的贡献，换装只结算差值。 */
export function openingCore(hp: number, shieldBonus = 0) {
  const shield = BODY.shieldPerWeapon + shieldBonus;
  return { hp, maxHp: hp, shield, shieldMax: shield, coreCapacity: shield,
    bodyHp: Number(BODY.hpPerSegment), weaponShield: Number(BODY.shieldPerWeapon) };
}

export function bodyCell(heavy = false, bonus = 0) {
  const max = (heavy ? 8 : 5) + bonus;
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
