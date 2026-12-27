import { ULT_CHARGE } from "./ultCharge";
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
  rush: "撞击伤+60% 加速能量回复+15% · 射速-10%",
  firepower: "全伤+15% 暴击+5% · 蛇头生命-15% 加速能量回复-10%",
  tactical: `盘踞盾回复+15% 刷新费-20% 擦弹上限${ULT_CHARGE.tacticalCap}% · 全伤-10%`,
};

export const FIRST_TOAST_COPY = {
  ram: "冲刺撞击！撞击无视护盾",
  graze: "极限擦弹！恢复加速能量",
  gizmo: "地形机关已激活！",
  water: "水面减速；敌人湿身后电击加伤并互相传导",
  ice: "水面冻住：移动更快，转向变钝",
  grass: "藏进草丛，远处的射手看不见你；小心着火",
  wall: "加速撞碎护墙，碎片会打穿后面的敌人",
  barrel: "爆燃罐引爆！会点燃草丛并连锁",
  rock: "岩体撞不碎，也挡得住子弹；贴着岩体的那几节受伤减半",
  cave: "洞里打不着；圈满之前从另一头出去，待久了洞口会被炸",
  coil: "轻点收身躲弹，长按至箭头亮起再松开冲刺",
  coilBreak: "护盾破了：先跑动躲开，等护盾回充再盘踞",
} as const;

export const BOSS_P2_HINT = "二阶段过载！优先击破弱点";

export type FirstToastKind = keyof typeof FIRST_TOAST_COPY;

export type CombatToastKind = FirstToastKind | "lesson" | "bossWarn" | "bossP2";
