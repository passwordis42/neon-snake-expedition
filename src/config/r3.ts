/** R3：战术敌兵、精英词条、Boss 二阶段与主动战术技 */

export type EliteAffix = "elite_frenzy" | "elite_split" | "elite_shield" | "elite_gravity";

export const ELITE_AFFIXES: EliteAffix[] = ["elite_frenzy", "elite_split", "elite_shield", "elite_gravity"];

export const ELITE = {
  startWave: 3,
  baseRate: 0.08,
  perWave: 0.015,
  cap: 0.28,
  capFromCh2: 0.36,
  goldMul: 1.8,
  xpMul: 3,
  crateChance: 0.25,
  radiusMul: 1.22,
} as const;

/** 第 2 章起精英率章节加成，用来对齐策划表；仅抬上限时 2-1 只有 17%。第 3 章表内停在 34%，第 4 章落到 36%。 */
export function eliteChapterAdd(waveIndex: number): number {
  if (waveIndex < 5) return 0;
  if (waveIndex < 10) return 0.04;
  if (waveIndex < 15) return 0.06;
  return 0.08;
}

export function eliteCapFor(waveIndex: number): number {
  if (waveIndex < 5) return ELITE.cap;
  if (waveIndex < 15) return waveIndex < 10 ? ELITE.capFromCh2 : 0.34;
  return ELITE.capFromCh2;
}

export const ELITE_MODS: Record<
  EliteAffix,
  { hp: number; dmg: number; spd: number; fire: number; shield?: number; color: string; name: string }
> = {
  elite_frenzy: { hp: 2.6, dmg: 1.35, spd: 1.35, fire: 1.25, color: "#ff7a22", name: "狂暴" },
  elite_split: { hp: 2.4, dmg: 1.25, spd: 1, fire: 1, color: "#ffd24a", name: "分裂弹" },
  elite_shield: { hp: 2.2, dmg: 1, spd: 1, fire: 1, shield: 0.45, color: "#4cc9f0", name: "能量护盾" },
  elite_gravity: { hp: 2.6, dmg: 1.25, spd: 1, fire: 1, color: "#c084fc", name: "引力场" },
};

export const SHIELDER = {
  frontArc: (120 * Math.PI) / 180,
  frontMul: 0.25,
} as const;

export const MEDIC = {
  keepMin: 180,
  keepMax: 260,
  healRange: 260,
  healInterval: 2,
  healRatio: 0.08,
} as const;

export const SKILLS = {
  overclockCd: 18,
  overclockDur: 3.5,
  overclockRate: 1.6,
  pulseCd: 22,
  pulseRadius: 90,
  pulseRestore: 0.25,
  pulseShieldDur: 2.5,
  pulseDr: 0.5,
  buffer: 0.1,
} as const;

export const BOSS_P2 = {
  hpRatio: 0.5,
  hitstop: 0.055,
  beetleChargeSpd: 340,
  beetleChargeGap: 0.55,
  beetleWarn: 1.0,
  beetleFanDt: 0.38,
  beetleStun: 2.5,
  beetleCoreR: 26,
  beetleCoreVuln: 1.5,
  beetleCoreHp: 600,
  furnaceRate: 1.25,
  furnaceVentR: 75,
  furnaceVentWarn: 1.5,
  furnaceValveHpRatio: 0.14,
  furnaceValveR: 22,
  furnaceValveSlow: 0.15,
  voidScan: 0.42,
  voidWarn: 1.2,
  voidHoleEvery: 12,
  voidHoleDur: 3,
  voidNodeEvery: 12,
  voidNodeDur: 4,
  voidNodeHp: 1600,
  voidNodeR: 24,
  voidStun: 2,
  pythonSpd: 132,
  pythonBurn: 2.5,
  pythonTurretHpRatio: 0.12,
  pythonTurretR: 26,
  abyssCloneHpRatio: 0.25,
  abyssWarn: 1.3,
  abyssCloneHeal: 0.3,
} as const;

export const GRAVITY = {
  interval: 5.5,
  radius: 210,
  duration: 2.2,
  pull: 115,
} as const;

export const ELITE_SHIELD = {
  regenDelay: 8,
  regenRatio: 0.5,
  fireBlastMul: 1.35,
} as const;

export function eliteChance(waveIndex: number, heat = 0): number {
  const wave = waveIndex + 1;
  const start = heat >= 4 ? 2 : ELITE.startWave;
  if (wave < start) return 0;
  const extra = heat >= 4 ? 0.1 : 0;
  return Math.min(eliteCapFor(waveIndex) + extra, ELITE.baseRate + extra + ELITE.perWave * wave + eliteChapterAdd(waveIndex));
}

export function pickEliteAffix(rng = Math.random): EliteAffix {
  return ELITE_AFFIXES[Math.floor(rng() * ELITE_AFFIXES.length) % ELITE_AFFIXES.length];
}

export function displayedWave(waveIndex: number): number {
  return waveIndex + 1;
}
