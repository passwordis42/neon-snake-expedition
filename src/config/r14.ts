/** R14 RC2：黄金前 3 分钟、Boss 演出、边缘用例与战报 */

import type { SnakeId } from "./snakes";
import type { ProtocolId } from "./r12";

export const R14_TOAST = {
  firstSec: 1.3,
  warnSec: 0.9,
  p2Sec: 1.3,
  copyFlashMs: 1500,
  gateMs: 50,
} as const;

export const SNAKE_ROLE: Record<SnakeId, string> = {
  neon: "机动突进",
  ember: "熔岩近战",
  volt: "连锁电击",
  frost: "冰冻控制",
  midas: "金币经济",
};

export const PROTOCOL_BRIEF: Record<ProtocolId, string> = {
  standard: "全属性无修正 · 无负面词条",
  rush: "撞击伤+60% 冲刺回复+15% · 射速-10%",
  firepower: "全伤+15% 暴击+5% · 蛇头生命-15% 冲刺回复-10%",
  tactical: "技能冷却-15% 刷新费-20% 擦弹上限30% · 全伤-10%",
};

export const FIRST_TOAST_COPY = {
  ram: "冲刺撞击！撞击无视护盾",
  graze: "极限擦弹！冲刺冷却缩短",
  gizmo: "地形机关已激活！",
} as const;

export const BOSS_P2_HINT = "二阶段过载！优先击破弱点";

export type FirstToastKind = keyof typeof FIRST_TOAST_COPY;

export type CombatToastKind = FirstToastKind | "bossWarn" | "bossP2";
