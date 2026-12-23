import { CAMPAIGN, isBossWave } from "../config/campaign";
import { ENDLESS_SCALE, ENDLESS_SHOP, ENDLESS_START, HEAT_FAIR, PERF_CAPS } from "../config/r5";
import type { EliteAffix } from "../config/r3";

/** 标准难度章节倍率。1-1（waveIndex 0）全部为 1，保持教学关原曲线。 */
export const CHAPTER_CURVE = [
  { hp: 1.2, dmg: 1.12, spawn: 1.12, spd: 1.03, shotInterval: 0.95, bossHp: 1.25, eliteCap: 0.28, eliteAdd: 0 },
  { hp: 1.35, dmg: 1.25, spawn: 1.18, spd: 1.06, shotInterval: 0.9, bossHp: 1.35, eliteCap: 0.36, eliteAdd: 0.04 },
  { hp: 1.45, dmg: 1.35, spawn: 1.2, spd: 1.09, shotInterval: 0.86, bossHp: 1.45, eliteCap: 0.36, eliteAdd: 0.06 },
  { hp: 1.55, dmg: 1.45, spawn: 1.2, spd: 1.12, shotInterval: 0.82, bossHp: 1.55, eliteCap: 0.36, eliteAdd: 0.08 },
] as const;

export const TUTORIAL_CURVE = {
  hp: 1,
  dmg: 1,
  spawn: 1,
  spd: 1,
  shotInterval: 1,
  bossHp: 1,
  eliteCap: 0.28,
  eliteAdd: 0,
} as const;

export function chapterCurveOf(waveIndex: number): (typeof CHAPTER_CURVE)[number] | typeof TUTORIAL_CURVE {
  if (waveIndex <= 0) return TUTORIAL_CURVE;
  const chapter = waveIndex >= CAMPAIGN ? 3 : Math.min(3, Math.floor(waveIndex / 5));
  return CHAPTER_CURVE[chapter];
}

export function campaignSpawnRate(waveIndex: number): number {
  const base = (0.8 + waveIndex * 0.28) * (isBossWave(waveIndex) ? 0.45 : 1);
  return base * chapterCurveOf(waveIndex).spawn;
}

export function campaignSpdMul(waveIndex: number): number {
  return chapterCurveOf(waveIndex).spd;
}

export function campaignShotIntervalMul(waveIndex: number): number {
  return chapterCurveOf(waveIndex).shotInterval;
}

export function enemyShotInterval(type: string, waveIndex: number, fireMul = 1): number {
  const base = type === "sniperE" ? 2.4 : 1.8;
  return (base * campaignShotIntervalMul(waveIndex)) / Math.max(0.001, fireMul);
}

export function displayedWaveOf(waveIndex: number): number {
  return waveIndex + 1;
}

export function endlessK(waveIndex: number): number {
  return Math.max(0, displayedWaveOf(waveIndex) - 20);
}

export function isEndlessWave(waveIndex: number): boolean {
  return displayedWaveOf(waveIndex) >= ENDLESS_START;
}

export function endlessHpMul(waveIndex: number): number {
  const k = endlessK(waveIndex);
  if (k <= 0) return 1;
  return (1 + ENDLESS_SCALE.hpLinear * k) * Math.pow(ENDLESS_SCALE.hpPow, k);
}

export function endlessSpdMul(waveIndex: number): number {
  const k = endlessK(waveIndex);
  if (k <= 0) return 1;
  return Math.min(ENDLESS_SCALE.spdCap, 1 + 0.028 * k);
}

export function endlessShotMul(waveIndex: number): number {
  const k = endlessK(waveIndex);
  if (k <= 0) return 1;
  return Math.min(ENDLESS_SCALE.shotCap, 1 + 0.026 * k);
}

export function capEnemyDmgMul(mul: number): number {
  return Math.min(ENDLESS_SCALE.dmgCap, Math.max(0, mul));
}

export function capEnemySpdMul(mul: number): number {
  return Math.min(ENDLESS_SCALE.spdCap, Math.max(0.2, mul));
}

export function capShotSpdMul(heatShot: number, waveIndex: number): number {
  return Math.min(ENDLESS_SCALE.shotCap, heatShot * endlessShotMul(waveIndex));
}

export function campaignHpScale(waveIndex: number): number {
  return 1 + 0.2 * waveIndex + 0.01 * waveIndex * waveIndex;
}

export function campaignDmgScale(waveIndex: number): number {
  return 1 + 0.06 * waveIndex;
}

export function scaleHpR5(waveIndex: number): number {
  if (waveIndex < CAMPAIGN) return campaignHpScale(waveIndex) * chapterCurveOf(waveIndex).hp;
  return campaignHpScale(CAMPAIGN - 1) * chapterCurveOf(CAMPAIGN - 1).hp * endlessHpMul(waveIndex);
}

export function scaleDmgR5(waveIndex: number): number {
  const raw =
    waveIndex < CAMPAIGN
      ? campaignDmgScale(waveIndex) * chapterCurveOf(waveIndex).dmg
      : campaignDmgScale(CAMPAIGN - 1) * chapterCurveOf(CAMPAIGN - 1).dmg * (1 + 0.07 * endlessK(waveIndex));
  return capEnemyDmgMul(raw);
}

export function bountyHpMulFor(waveIndex: number): number {
  return displayedWaveOf(waveIndex) <= 4 ? 3.2 : 4.5;
}

export function isEndlessBossMilestone(waveIndex: number): boolean {
  const w = displayedWaveOf(waveIndex);
  return w >= 25 && w % 5 === 0;
}

export function endlessBossMode(waveIndex: number): "dual" | "twin" | null {
  if (!isEndlessBossMilestone(waveIndex)) return null;
  return displayedWaveOf(waveIndex) % 10 === 0 ? "twin" : "dual";
}

export function repairMulCapped(heat: number, shopCost: number): number {
  if (heat >= 8) return Math.min(HEAT_FAIR.heat8RepairMulCap, shopCost);
  return shopCost;
}

export function dualAffixAllowed(type: string, a: EliteAffix, b: EliteAffix, heat: number, liveDual: number): boolean {
  if (heat < 7) return true;
  if (liveDual >= HEAT_FAIR.heat7DualEliteCap) return false;
  if (type === "charger") {
    const pair = new Set([a, b]);
    if (pair.has("elite_frenzy") && pair.has("elite_gravity")) return false;
  }
  return true;
}

export function overflowCompensation(live: number, skipped: number): { eliteAdd: number; hpMul: number } {
  if (live < PERF_CAPS.enemies && skipped <= 0) return { eliteAdd: 0, hpMul: 1 };
  const over = Math.max(0, live - PERF_CAPS.enemies) + skipped;
  return {
    eliteAdd: Math.min(0.22, over * PERF_CAPS.overflowEliteAdd * 0.25 + (live >= PERF_CAPS.enemies ? PERF_CAPS.overflowEliteAdd : 0)),
    hpMul: 1 + Math.min(0.45, over * PERF_CAPS.overflowHpPerSkip),
  };
}

export function endlessShopPrice(kind: "overclock" | "nano", owned: number): number {
  const spec = kind === "overclock" ? ENDLESS_SHOP.overclock : ENDLESS_SHOP.nano;
  return spec.basePrice + owned * spec.priceStep;
}

export function shakeAmp(level: "standard" | "gentle" | "off", raw: number): number {
  if (level === "off") return 0;
  if (level === "gentle") return raw * 0.38;
  return raw;
}
