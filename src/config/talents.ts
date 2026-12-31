import { ULT_CHARGE } from "./ultCharge";
import { CAMPAIGN, WAVES_PER_CH } from "./campaign";
import type { MetaDef, MetaGroup } from "./meta";

/** 进化树统一折算蛇魂费用。每一级按原价打折后再取整，避免逐级累积误差。 */
export function treeCost(base: number, increment = 0) {
  return (level: number) => Math.round((base + increment * level) * 0.75);
}

// 进化树的每级预览和战场统一使用这里的数值。百分比在计算倍率时再除以 100。
function talent(group: MetaGroup, name: string, desc: string, step: number, unit: string,
  max: number, base: number, increment: number, initial = 0) {
  return { group, name, desc, step, max, initial, cost: treeCost(base, increment),
    display: (level:number) => Number((initial + level * step).toFixed(2)) + unit };
}

export const TALENTS = {
  headShield: talent("armor", "蛇头蓝盾", "蛇头基础护盾上限提高，可叠加武器提供的蓝盾", 5, " 点", 5, 30, 30),
  shieldAmp: talent("armor", "电容阵列", "各节护盾回充速度", 10, "%", 3, 45, 40),
  fastReset: talent("armor", "稳压回路", "各节受击后，护盾回充等待缩短", 0.15, " 秒", 3, 55, 45),
  bodyArmor: talent("armor", "蛇身护甲", "从第 2 章起，每节蛇身额外获得护甲，抵消每次受击伤害", 1, " 点", 3, 60, 50),
  bodyShield: talent("armor", "蛇身蓝盾", "从第 2 章起，每章提高每节蛇身的护盾上限，最多叠 3 次", 2, " 点/章", 3, 50, 45),
  bodyHealth: talent("armor", "蛇身生命", "从第 2 章起，每章提高每节蛇身的生命上限，最多叠 3 次", 4, " 点/章", 3, 45, 40),
  precision: talent("fire", "弱点识别", "非持续伤害的暴击率提高", 3, " 个百分点", 3, 65, 50),
  traitReserve: talent("fire", "额外特性点", "每级开局多 1 个特性点。在紫钻特性站消耗，每点选择一种特性。", 1, " 点", 3, 80, 80),
  rapidFeed: talent("fire", "高速供弹", "主副炮攻速提高，环刃转得更快，轰炸机加快装填", 5, "%", 6, 30, 160),
  critBoost: talent("fire", "致命一击", "提高暴击伤害倍率，基础 200%，满级 230%", 6, " 个百分点", 5, 25, 20),
  tailDrive: talent("fire", "尾刃传动", "尾刃接触和尾技伤害", 10, "%", 3, 35, 30),
  tailRate: talent("fire", "近战攻速", "提高尾武接触攻速，缩短对同一目标的命中间隔", 6, "%", 5, 35, 30),
  tailHaste: talent("fire", "尾技加速", "提高主动尾技冷却速率，与局内近战攻速改装相加", 5, "%", 6, 35, 30),
  ramCore: talent("fire", "撞角锻造", "加速时蛇头的撞击伤害", 10, "%", 3, 35, 30),
  ultBoost: talent("fire", "大招增幅", "强化当前机甲的大招伤害，可叠加超载核心", 6, "%", 5, 30, 20),
  coilStrike: talent("motion", "破阵冲击", "盘踞出击、起步震荡与满蓄力落点伤害", 6, "%", 5, 20, 15),
  cruiseDrive: talent("motion", "轻量骨架", "巡航移速提高，不改变加速和冲刺速度", 2, "%", 5, 30, 25),
  dashGuard: talent("motion", "冲刺减伤", "加速时蛇头和蛇身受到的伤害降低，护盾同样生效", 10, "%", 3, 45, 180, 50),
  dynamo: talent("motion", "动能回收", "停止加速后的能量恢复速度", 7.5, "%", 4, 35, 30),
  rudder: talent("motion", "矢量转向", "自由移动时的转向速度", 2, "%", 3, 30, 30),
  breach: talent("motion", "破障锥", "加速撞碎一面护墙时，能量消耗减少", 1, " 点", 2, 35, 45),
  battery: talent("motion", "能量萃取", "每个苹果额外补充大招能量", ULT_CHARGE.appleBonus, "%", 2, 50, 55),
  tracking: talent("tactics", "缺件追踪", "追踪配方并装上至少一件材料后，每波首次付费刷新提高缺件权重", 1, " 倍", 3, 40, 40, 2),
  cache: talent("tactics", "武器空投", "每级多覆盖一章。从第 1 章起，每章第 2 波加投一个武器箱", 1, " 箱", 4, 70, 35),
  fieldRepair: talent("tactics", "高效补给", "苹果的生命与蛇身修复量", 10, "%", 3, 30, 35),
  medicPower: talent("tactics", "无人机精修", "修复无人机每次修复量提高，双机分别生效", 10, "%", 3, 20, 15),
  appleShield: talent("tactics", "护盾萃取", "每个苹果额外回复蛇头护盾", 1, " 点", 2, 45, 50),
  killCharge: talent("growth", "击破充能", "每击毁 10 名有掉落资格的敌人，补充大招能量", 1, " 点", 3, 25, 20),
  tractor: talent("growth", "牵引加速", "零件、金币和芯片被吸向蛇头的速度", 7.5, "%", 4, 25, 25),
};

export type TalentId = keyof typeof TALENTS;
export const TALENT_NODES: MetaDef[] = (Object.keys(TALENTS) as TalentId[]).map(id=>({id, ...TALENTS[id]}));

export function talentValue(id: TalentId, level: number): number {
  const {max, step, initial} = TALENTS[id];
  if (!Number.isFinite(level)) return initial;
  return initial + step * Math.min(max, Math.max(0, Math.floor(level)));
}

// 只在已研发的章节第 2 波投放，额外箱不使用定时掉落的随机流。
export function cacheDue(wave: number, level: number) {
  return wave >= 0 && wave < CAMPAIGN && wave % WAVES_PER_CH === 1 && Math.floor(wave / WAVES_PER_CH) < level;
}
