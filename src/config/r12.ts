import { ULT_CHARGE } from "./ultCharge";
/** R12：核心协议、四章天气、转向手感与战场反馈 */

export type ProtocolId = "standard" | "rush" | "firepower" | "tactical";

export type TurnFeel = "standard" | "agile";

export type WeatherKind = "rain" | "ember" | "frost" | "void";

export interface ProtocolDef {
  id: ProtocolId;
  name: string;
  plus: string;
  minus: string;
  dmgAdd: number;
  rateAdd: number;
  critAdd: number;
  ramDmgAdd: number;
  headHpAdd: number;
  dashRegenAdd: number;
  coilRegenAdd: number;
  shopRerollAdd: number;
  grazeUltCap: number;
}

export const PROTOCOL_IDS: ProtocolId[] = ["standard", "rush", "firepower", "tactical"];

export const PROTOCOLS: Record<ProtocolId, ProtocolDef> = {
  standard: {
    id: "standard",
    name: "标准",
    plus: "全属性无修正",
    minus: "无负面词条",
    dmgAdd: 0,
    rateAdd: 0,
    critAdd: 0,
    ramDmgAdd: 0,
    headHpAdd: 0,
    dashRegenAdd: 0,
    coilRegenAdd: 0,
    shopRerollAdd: 0,
    grazeUltCap: ULT_CHARGE.grazeCap,
  },
  rush: {
    id: "rush",
    name: "突袭",
    plus: "冲刺撞击伤害 +60% · 加速能量回复 +15%",
    minus: "武器射速 -10%",
    dmgAdd: 0,
    rateAdd: -0.1,
    critAdd: 0,
    ramDmgAdd: 0.6,
    headHpAdd: 0,
    dashRegenAdd: 0.15,
    coilRegenAdd: 0,
    shopRerollAdd: 0,
    grazeUltCap: ULT_CHARGE.grazeCap,
  },
  firepower: {
    id: "firepower",
    name: "火力",
    plus: "全武器伤害 +15% · 暴击率 +5%",
    minus: "蛇头最大生命 -15% · 加速能量回复 -10%",
    dmgAdd: 0.15,
    rateAdd: 0,
    critAdd: 0.05,
    ramDmgAdd: 0,
    headHpAdd: -0.15,
    dashRegenAdd: -0.1,
    coilRegenAdd: 0,
    shopRerollAdd: 0,
    grazeUltCap: ULT_CHARGE.grazeCap,
  },
  tactical: {
    id: "tactical",
    name: "战术",
    plus: `盘踞盾回复速度 +15% · 刷新费 -20% · 擦弹上限 ${ULT_CHARGE.tacticalCap}%`,
    minus: "全武器基础伤害 -10%",
    dmgAdd: -0.1,
    rateAdd: 0,
    critAdd: 0,
    ramDmgAdd: 0,
    headHpAdd: 0,
    dashRegenAdd: 0,
    coilRegenAdd: 0.15,
    shopRerollAdd: -0.2,
    grazeUltCap: ULT_CHARGE.tacticalCap,
  },
};

export const TURN_FEEL = {
  standard: { omegaMul: 1, damp: 0.22 },
  agile: { omegaMul: 1.28, damp: 0.08 },
} as const;

export const WEATHER = {
  cap: 96,
  rain: 56,
  ripple: 10,
  ember: 42,
  frost: 40,
  dust: 16,
  star: 48,
  ring: 8,
  alpha: 0.18,
  reduceMul: 0.25,
} as const;

export const WEATHER_BY_CHAPTER: WeatherKind[] = ["rain", "ember", "frost", "void"];

export const LOW_HP = {
  ratio: 0.25,
} as const;

export const ANALYTICS = {
  topN: 3,
} as const;
