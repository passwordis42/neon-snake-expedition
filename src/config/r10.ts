/** R10：每日挑战词条、四章可交互机关与详情速查 */

import { SOUL_REWARD_MULTIPLIER } from "./souls";
import type { SnakeId } from "./snakes";

export type DailyAffixTone = "positive" | "challenge";

export type DailyAffixId =
  | "ram_surge"
  | "chip_start"
  | "dash_cool"
  | "early_fuse"
  | "elite_double"
  | "enemy_rush"
  | "shop_limit"
  | "apple_drop";

export interface DailyAffixDef {
  id: DailyAffixId;
  name: string;
  desc: string;
  tone: DailyAffixTone;
}

export const DAILY_POSITIVE: DailyAffixDef[] = [
  { id: "ram_surge", name: "冲撞狂潮", desc: "冲刺撞击伤害 +60%", tone: "positive" },
  { id: "chip_start", name: "芯片洪流", desc: "非首领敌人的芯片掉率翻倍", tone: "positive" },
  { id: "dash_cool", name: "极速超频", desc: "加速能量回满时间 -40%", tone: "positive" },
  { id: "early_fuse", name: "早熟熔炉", desc: "融合门槛降至 6", tone: "positive" },
];

export const DAILY_CHALLENGE: DailyAffixDef[] = [
  { id: "elite_double", name: "精英狂潮", desc: "精英率翻倍", tone: "challenge" },
  { id: "enemy_rush", name: "疾行敌潮", desc: "敌移速 +20%", tone: "challenge" },
  { id: "shop_limit", name: "限购补给", desc: "补给站限购 2 件", tone: "challenge" },
  { id: "apple_drop", name: "空投补给", desc: "无常规苹果，改为每 15 秒空投强化苹果", tone: "challenge" },
];

export const DAILY_AFFIX_POOL: DailyAffixDef[] = [...DAILY_POSITIVE, ...DAILY_CHALLENGE];

export const DAILY_AFFIX_BY_ID: Record<DailyAffixId, DailyAffixDef> = Object.fromEntries(
  DAILY_AFFIX_POOL.map((a) => [a.id, a]),
) as Record<DailyAffixId, DailyAffixDef>;

export const DAILY_RULES = {
  heat: 0,
  firstClearSouls: 200 * SOUL_REWARD_MULTIPLIER,
  ramMul: 1.6,
  chipDropMul: 2,
  dashCdMul: 0.6,
  fuseThreshold: 6,
  eliteMul: 2,
  enemySpdMul: 1.2,
  shopBuyLimit: 2,
  appleDropInterval: 15,
  appleHealMul: 1.5,
  historyCap: 30,
} as const;

export const DAILY_SNAKES: SnakeId[] = ["neon", "ember", "volt", "frost", "midas"];

export type GizmoKind = "capacitor" | "heatvent" | "frostpillar" | "gravityanchor";

export const GIZMO_BY_CHAPTER: GizmoKind[] = ["capacitor", "heatvent", "frostpillar", "gravityanchor"];

export const GIZMO_NAME: Record<GizmoKind, string> = {
  capacitor: "超载电容节点",
  heatvent: "热能喷口",
  frostpillar: "低温共振柱",
  gravityanchor: "重力奇点锚",
};

export const GIZMO_CHAPTER_NAME = ["霓虹回廊", "熔岩铸造厂", "寒霜数据塔", "虚空核心"] as const;

export const GIZMO = {
  countMin: 2,
  countMax: 3,
  clearance: 360,
  capacitor: { cd: 10, radius: 240, stun: 1.4, dmgBase: 45, dmgPerWave: 6, chargeNeed: 1 },
  // 旧喷口逐帧扣血并触发无敌，实际三秒约 7 点。改用独立结算后按秒标定。
  heatvent: { cycle: 12, warn: 1.2, erupt: 3.5, radius: 118, burnMul: 2, dashBuff: 4, fireMul: 1.2, playerDps: 2.5 },
  frost: { cd: 12, radius: 260, slow: 0.4, slowDur: 3, triggerR: 72 },
  gravity: { cd: 14, dur: 3, radius: 280, pull: 92 },
} as const;

export const CRIT_FLOAT = {
  scale: 1.25,
  color: "#ffe27a",
} as const;

export const SPEEDLINE = {
  comboA: 25,
  comboB: 50,
  dur: 0.42,
} as const;
