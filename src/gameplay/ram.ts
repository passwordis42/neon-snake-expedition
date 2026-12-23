/** 冲刺撞击：伤害、能量消耗与击退的纯函数。 */

import { CHIP_RULES, hasChip, type ChipId } from "../config/chips";
import { RAM } from "../config/movement";

export interface RamMods {
  wave: number;
  dmgMul: number;
  perk: number;
  protocolAdd: number;
  dailyMul: number;
  chips: readonly ChipId[];
}

export function ramDamage(m: RamMods): number {
  const base = RAM.baseDamage + RAM.damagePerWave * Math.max(0, m.wave);
  const chip = hasChip(m.chips, "ram_breaker") ? CHIP_RULES.ramBreakerDmg : 1;
  return base * m.dmgMul * (1 + RAM.perkAdd * m.perk + m.protocolAdd) * m.dailyMul * chip;
}

export function ramKnock(chips: readonly ChipId[]): number {
  return RAM.knock * (hasChip(chips, "ram_breaker") ? CHIP_RULES.ramBreakerKnock : 1);
}

export function ramEnergyCost(heavy: boolean, chips: readonly ChipId[]): number {
  const cost = heavy ? RAM.energyHeavy : RAM.energyLight;
  return cost * (hasChip(chips, "ram_breaker") ? CHIP_RULES.ramBreakerEnergy : 1);
}

export interface KnockTarget {
  type: string;
  boss: boolean;
  elite: boolean;
}

const KNOCK_BY_TYPE: Record<string, number> = {
  tank: 0.3,
  shielder: 0.55,
  worm: 0,
  charger: 0.7,
  goldbug: 0.6,
  mini: 1.35,
  runner: 1.2,
};

/** 体型越重越推不动；首领完全不吃击退，避免被推离预警位置。 */
export function knockResist(e: KnockTarget): number {
  if (e.boss) return 0;
  return (KNOCK_BY_TYPE[e.type] ?? 1) * (e.elite ? 0.5 : 1);
}

export const KNOCK = { decay: 7.5, max: 900, stop: 12 } as const;

export function addKnock(v: { x: number; y: number }, ang: number, power: number): { x: number; y: number } {
  const x = v.x + Math.cos(ang) * power;
  const y = v.y + Math.sin(ang) * power;
  const sp = Math.hypot(x, y);
  if (sp <= KNOCK.max) return { x, y };
  return { x: (x / sp) * KNOCK.max, y: (y / sp) * KNOCK.max };
}

export function decayKnock(v: { x: number; y: number }, dt: number): { x: number; y: number } {
  const k = Math.exp(-KNOCK.decay * dt);
  const x = v.x * k;
  const y = v.y * k;
  return Math.hypot(x, y) < KNOCK.stop ? { x: 0, y: 0 } : { x, y };
}

export function ramResultText(hits: number, kills: number): string {
  if (hits < RAM.highlightHits) return "";
  return kills > 0 ? `撞飞 ${hits} 个 · 击破 ${kills}` : `撞飞 ${hits} 个`;
}
