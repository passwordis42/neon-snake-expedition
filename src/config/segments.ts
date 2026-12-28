import { weaponLevel } from "./weapons";

/** 开局已含一节起始武器，蛇身分段承伤 */

export type SegKind = "head" | "normal" | "heavy" | "weapon" | "ultimate" | "support";

// 蛇头单独计数。最后一节可装装备，同时携带常驻尾刃。
export const BODY = { base: 6, max: 20, hpPerExpansion: 10, shieldPerWeapon: 10 } as const;

export function bodyCapacity(level: number): number {
  return Math.min(BODY.max, BODY.base + Math.max(0, Math.floor(level)));
}

export const SEG = {
  head: { hp: 30, radius: 26, invuln: 0.45, armor: 10 },
  normal: { hp: 12, hpPerChapter: 12, radius: 16, invuln: 0.2, armor: 0 },
  heavy: { hp: 42, hpPerChapter: 40, radius: 20, invuln: 0.22, armor: 2 },
  weapon: { hp: 48, hpPerLevel: 15, radius: 18, invuln: 0.25, armor: 0 },
  ultimate: { hp: 110, radius: 22, invuln: 0.28, armor: 2 },
} as const;

export const RESTART = {
  weapon: 0.3,
  ultimate: 0.35,
} as const;

export const FUSION = {
  normalThreshold: 9,
  fuseCount: 3,
  heavyCap: 6,
  overclockHp: 35,
  overclockDmg: 0.15,
} as const;

export const GROWTH_EARLY = [4, 4, 5, 5, 6, 6, 7, 7] as const;
export const GROWTH_MID = [8, 9, 10, 11, 12, 14, 16, 18] as const;

export function scoreToGrow(totalSegsIncludingHead: number): number {
  const n = Math.max(1, totalSegsIncludingHead);
  if (n <= 8) return GROWTH_EARLY[n - 1];
  if (n <= 16) return GROWTH_MID[n - 9];
  if (n <= 28) return Math.round(18 + (n - 16) * 3.2);
  return Math.round(56 + (n - 28) * 5.5);
}

export function chapterIndex(wave: number): number {
  return Math.min(3, Math.floor(Math.max(0, wave) / 5));
}

export function normalMaxHp(wave: number): number {
  return SEG.normal.hp + SEG.normal.hpPerChapter * chapterIndex(wave);
}

export function heavyMaxHp(wave: number, overclock = 0): number {
  return SEG.heavy.hp + SEG.heavy.hpPerChapter * chapterIndex(wave) + overclock * FUSION.overclockHp;
}

export function weaponMaxHp(level: number): number {
  return SEG.weapon.hp + SEG.weapon.hpPerLevel * (weaponLevel(level) - 1);
}
