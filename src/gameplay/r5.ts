import { encounter } from "../config/encounters";
import { BOSSES, CAMPAIGN, isBossWave, WAVES_PER_CH } from "../config/campaign";
import { THREAT } from "../config/threat";
import { BASE_WEAPON_IDS, LEVEL_DMG, MAX_WEAPON_LEVEL, weaponLevel, type WeaponId } from "../config/weapons";
import type { Seg } from "../engine/Game";
import { gunCredit } from "./damageLedger";
import { ENDLESS_SCALE, ENDLESS_SHOP, ENDLESS_START, HEAT_FAIR, PERF_CAPS } from "../config/r5";
import type { EliteAffix } from "../config/r3";

/** 标准难度章节倍率。1-1（waveIndex 0）全部为 1，保持教学关原曲线。 */
export const CHAPTER_CURVE = [
  { hp: 1.2, dmg: 1.12, spd: 1.03, shotInterval: 0.95, bossHp: 1.25, eliteCap: 0.28, eliteAdd: 0 },
  { hp: 1.35, dmg: 1.25, spd: 1.06, shotInterval: 0.9, bossHp: 1.35, eliteCap: 0.36, eliteAdd: 0.04 },
  { hp: 1.45, dmg: 1.35, spd: 1.09, shotInterval: 0.86, bossHp: 1.45, eliteCap: 0.36, eliteAdd: 0.06 },
  { hp: 1.55, dmg: 1.45, spd: 1.12, shotInterval: 0.82, bossHp: 1.55, eliteCap: 0.36, eliteAdd: 0.08 },
] as const;

export const TUTORIAL_CURVE = {
  hp: 1,
  dmg: 1,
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
  return encounter(waveIndex).rate;
}

export function campaignSpdMul(waveIndex: number): number {
  return chapterCurveOf(waveIndex).spd;
}

export function campaignShotIntervalMul(waveIndex: number): number {
  return chapterCurveOf(waveIndex).shotInterval;
}

export function enemyShotInterval(type: string, waveIndex: number, fireMul = 1): number {
  const base = type === "sniperE" ? 3.4 : 2.6;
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

// 只限制生命公式的指数。极长远征的波数、首领轮换与奖励照常推进。
const ENDLESS_HP_LIMIT = 200;

export function endlessHpMul(waveIndex: number): number {
  const k = Math.min(ENDLESS_HP_LIMIT, endlessK(waveIndex));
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

/** 章节生命与伤害增幅分摊到波次。首波保持教学值，每章首领波抵达原有目标。 */
function campaignFactor(waveIndex: number, stat: "hp" | "dmg"): number {
  const end = Math.floor(waveIndex / WAVES_PER_CH) * WAVES_PER_CH + WAVES_PER_CH - 1;
  const start = Math.max(0, end - WAVES_PER_CH);
  const a = chapterCurveOf(start)[stat];
  const b = chapterCurveOf(end)[stat];
  return a + (b - a) * (waveIndex - start) / (end - start);
}

export function scaleHpR5(waveIndex: number): number {
  if (waveIndex < CAMPAIGN) return campaignHpScale(waveIndex) * campaignFactor(waveIndex, "hp");
  return campaignHpScale(CAMPAIGN - 1) * chapterCurveOf(CAMPAIGN - 1).hp * endlessHpMul(waveIndex);
}

export function scaleDmgR5(waveIndex: number): number {
  const raw =
    waveIndex < CAMPAIGN
      ? campaignDmgScale(waveIndex) * campaignFactor(waveIndex, "dmg")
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

/** 按发射武器的实例归属判定。机甲大招会复用普通弹道，但不带主武器编号。 */
export function campaignBossWeaponMul(waveIndex: number, credit?: string,
  mounts?: readonly Pick<Seg, "id" | "mountVersion" | "weaponId" | "weaponLv">[]): number {
  if (!credit || waveIndex < 0 || waveIndex >= CAMPAIGN || !isBossWave(waveIndex)) return 1;
  const sep = credit.indexOf(":");
  if (sep < 1 || !BASE_WEAPON_IDS.includes(credit.slice(0, sep) as WeaponId)) return 1;
  const standard = THREAT.baseGunBoss[Math.floor(waveIndex / WAVES_PER_CH)];
  if (waveIndex >= WAVES_PER_CH) return standard;
  const gun = mounts?.find(s => s.weaponId && gunCredit(s) === credit);
  if (!gun) return standard;
  // 首章按已含等级的最终伤害线性增长，Lv1 到 Lv10 从 2.60 升到 2.90。
  // 在普通武器原本的等级乘区外，只补足差值，避免降档或重复计级。
  const rank = weaponLevel(gun.weaponLv) - 1;
  const finalRank = MAX_WEAPON_LEVEL - 1;
  const end = standard * (1 + LEVEL_DMG * finalRank);
  const target = THREAT.firstBossLv1 + (end - THREAT.firstBossLv1) * rank / finalRank;
  return target / (1 + LEVEL_DMG * rank);
}

/** 本体、一次性盾与双子共用预算。转阶段分身和可选部件不影响击杀条件。 */
export function bossHealthPool(waveIndex: number, kind: number, heatHpMul = 1) {
  if (waveIndex < CAMPAIGN) {
    return { main: BOSSES[kind].hp * THREAT.bossHp[kind] * heatHpMul, shield: 0, twin: 0 };
  }
  const last = CAMPAIGN / WAVES_PER_CH - 1;
  const anchor = BOSSES[last].hp * THREAT.bossHp[last];
  const step = Math.ceil(Math.min(ENDLESS_HP_LIMIT, endlessK(waveIndex)) / WAVES_PER_CH);
  const total = anchor * 1.32 ** step * heatHpMul;
  const mode = endlessBossMode(waveIndex);
  if (mode === "dual") {
    const main = total / 1.18;
    return { main, shield: total - main, twin: 0 };
  }
  if (mode === "twin") {
    const main = total / 1.72;
    return { main, shield: 0, twin: total - main };
  }
  return { main: total, shield: 0, twin: 0 };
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
