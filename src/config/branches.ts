/** R2：14 种基础武器 Lv3 / Lv5 双流派特化 */

import type { WeaponId } from "./weapons";

export type BranchSlot = 3 | 5;

export interface BranchMods {
  pierce?: number;
  split?: number;
  extraShots?: number;
  rangeMul?: number;
  critRate?: number;
  critDmg?: number;
  cdMul?: number;
  dmgMul?: number;
  aoeMul?: number;
  slow?: number;
  burn?: number;
  freeze?: number;
  chain?: number;
  knock?: number;
  blades?: number;
}

export interface BranchDef {
  id: string;
  weaponId: WeaponId;
  slot: BranchSlot;
  name: string;
  school: string;
  desc: string;
  icon: "pierce" | "split" | "range" | "crit" | "rapid" | "power" | "aoe" | "slow" | "burn";
  mods: BranchMods;
}

export const BRANCHES: BranchDef[] = [
  { id: "blaster_pierce", weaponId: "blaster", slot: 3, name: "穿甲脉冲", school: "贯穿", desc: "弹体穿透 +2", icon: "pierce", mods: { pierce: 2 } },
  { id: "blaster_split", weaponId: "blaster", slot: 3, name: "裂变弹头", school: "分裂", desc: "命中后分裂 2 发小弹", icon: "split", mods: { split: 2 } },
  { id: "blaster_range", weaponId: "blaster", slot: 5, name: "远距校准", school: "射程", desc: "射程 +35%", icon: "range", mods: { rangeMul: 1.35 } },
  { id: "blaster_crit", weaponId: "blaster", slot: 5, name: "致命校准", school: "暴击", desc: "暴击率 +20%，暴击伤害 +50%", icon: "crit", mods: { critRate: 0.2, critDmg: 0.5 } },

  { id: "shotgun_pierce", weaponId: "shotgun", slot: 3, name: "独头穿甲", school: "贯穿", desc: "弹体穿透 +2", icon: "pierce", mods: { pierce: 2 } },
  { id: "shotgun_split", weaponId: "shotgun", slot: 3, name: "破片霰幕", school: "分裂", desc: "命中后分裂 2 发小弹", icon: "split", mods: { split: 2 } },
  { id: "shotgun_rapid", weaponId: "shotgun", slot: 5, name: "连发泵动", school: "射速", desc: "冷却 -20%", icon: "rapid", mods: { cdMul: 0.8 } },
  { id: "shotgun_power", weaponId: "shotgun", slot: 5, name: "重装独头", school: "火力", desc: "单发伤害 +35%", icon: "power", mods: { dmgMul: 1.35 } },

  { id: "laser_pierce", weaponId: "laser", slot: 3, name: "贯穿棱镜", school: "贯穿", desc: "弹体穿透 +2", icon: "pierce", mods: { pierce: 2 } },
  { id: "laser_split", weaponId: "laser", slot: 3, name: "分光棱镜", school: "分裂", desc: "命中后分裂 2 发小弹", icon: "split", mods: { split: 2 } },
  { id: "laser_range", weaponId: "laser", slot: 5, name: "聚焦远射", school: "射程", desc: "射程 +35%", icon: "range", mods: { rangeMul: 1.35 } },
  { id: "laser_crit", weaponId: "laser", slot: 5, name: "过载焦点", school: "暴击", desc: "暴击率 +20%，暴击伤害 +50%", icon: "crit", mods: { critRate: 0.2, critDmg: 0.5 } },

  { id: "missile_aoe", weaponId: "missile", slot: 3, name: "广域战斗部", school: "范围", desc: "爆炸范围 +35%", icon: "aoe", mods: { aoeMul: 1.35 } },
  { id: "missile_burn", weaponId: "missile", slot: 3, name: "燃烧战斗部", school: "灼烧", desc: "命中附加灼烧", icon: "burn", mods: { burn: 2.4 } },
  { id: "missile_rapid", weaponId: "missile", slot: 5, name: "速装填", school: "射速", desc: "冷却 -20%", icon: "rapid", mods: { cdMul: 0.8 } },
  { id: "missile_power", weaponId: "missile", slot: 5, name: "高爆战斗部", school: "火力", desc: "单发伤害 +35%", icon: "power", mods: { dmgMul: 1.35 } },

  { id: "tesla_pierce", weaponId: "tesla", slot: 3, name: "高压贯穿", school: "贯穿", desc: "弹体穿透 +2，连锁 +1", icon: "pierce", mods: { pierce: 2, chain: 1 } },
  { id: "tesla_split", weaponId: "tesla", slot: 3, name: "分叉电弧", school: "分裂", desc: "命中后分裂 2 发小弹", icon: "split", mods: { split: 2 } },
  { id: "tesla_range", weaponId: "tesla", slot: 5, name: "远距线圈", school: "射程", desc: "射程 +35%", icon: "range", mods: { rangeMul: 1.35 } },
  { id: "tesla_crit", weaponId: "tesla", slot: 5, name: "过载电弧", school: "暴击", desc: "暴击率 +20%，暴击伤害 +50%", icon: "crit", mods: { critRate: 0.2, critDmg: 0.5 } },

  { id: "flamer_aoe", weaponId: "flamer", slot: 3, name: "广角喷嘴", school: "范围", desc: "喷射范围 +35%", icon: "aoe", mods: { aoeMul: 1.35, rangeMul: 1.2 } },
  { id: "flamer_slow", weaponId: "flamer", slot: 3, name: "黏着燃油", school: "减速", desc: "命中附加减速", icon: "slow", mods: { slow: 1.4 } },
  { id: "flamer_rapid", weaponId: "flamer", slot: 5, name: "高压泵", school: "射速", desc: "冷却 -20%", icon: "rapid", mods: { cdMul: 0.8 } },
  { id: "flamer_power", weaponId: "flamer", slot: 5, name: "富氧燃烧", school: "火力", desc: "单发伤害 +35%", icon: "power", mods: { dmgMul: 1.35, burn: 1.6 } },

  { id: "frost_pierce", weaponId: "frost", slot: 3, name: "冰锥贯穿", school: "贯穿", desc: "弹体穿透 +2", icon: "pierce", mods: { pierce: 2 } },
  { id: "frost_slow", weaponId: "frost", slot: 3, name: "深寒迟滞", school: "减速", desc: "附加更强减速", icon: "slow", mods: { slow: 2.2 } },
  { id: "frost_range", weaponId: "frost", slot: 5, name: "极地远射", school: "射程", desc: "射程 +35%", icon: "range", mods: { rangeMul: 1.35 } },
  { id: "frost_crit", weaponId: "frost", slot: 5, name: "脆裂暴击", school: "暴击", desc: "暴击率 +20%，暴击伤害 +50%", icon: "crit", mods: { critRate: 0.2, critDmg: 0.5 } },

  { id: "blade_aoe", weaponId: "blade", slot: 3, name: "扩刃回旋", school: "范围", desc: "回旋半径 +35%", icon: "aoe", mods: { aoeMul: 1.35, rangeMul: 1.35 } },
  { id: "blade_split", weaponId: "blade", slot: 3, name: "双刃裂解", school: "分裂", desc: "额外 +1 刃", icon: "split", mods: { blades: 1 } },
  { id: "blade_rapid", weaponId: "blade", slot: 5, name: "高速回旋", school: "射速", desc: "切割频率提升，等效冷却 -20%", icon: "rapid", mods: { cdMul: 0.8, dmgMul: 1.12 } },
  { id: "blade_power", weaponId: "blade", slot: 5, name: "重刃切割", school: "火力", desc: "单发伤害 +35%", icon: "power", mods: { dmgMul: 1.35 } },

  { id: "mine_aoe", weaponId: "mine", slot: 3, name: "广域感应", school: "范围", desc: "爆炸范围 +35%", icon: "aoe", mods: { aoeMul: 1.35 } },
  { id: "mine_slow", weaponId: "mine", slot: 3, name: "迟滞雷场", school: "减速", desc: "爆炸附加减速", icon: "slow", mods: { slow: 1.8 } },
  { id: "mine_rapid", weaponId: "mine", slot: 5, name: "速布雷", school: "射速", desc: "冷却 -20%", icon: "rapid", mods: { cdMul: 0.8 } },
  { id: "mine_power", weaponId: "mine", slot: 5, name: "高爆雷芯", school: "火力", desc: "单发伤害 +35%", icon: "power", mods: { dmgMul: 1.35 } },

  { id: "sniper_pierce", weaponId: "sniper", slot: 3, name: "穿甲弹芯", school: "贯穿", desc: "弹体穿透 +2", icon: "pierce", mods: { pierce: 2 } },
  { id: "sniper_split", weaponId: "sniper", slot: 3, name: "碎甲弹头", school: "分裂", desc: "命中后分裂 2 发小弹", icon: "split", mods: { split: 2 } },
  { id: "sniper_range", weaponId: "sniper", slot: 5, name: "超视距", school: "射程", desc: "射程 +35%", icon: "range", mods: { rangeMul: 1.35 } },
  { id: "sniper_crit", weaponId: "sniper", slot: 5, name: "处决校准", school: "暴击", desc: "暴击率 +20%，暴击伤害 +50%", icon: "crit", mods: { critRate: 0.2, critDmg: 0.5 } },

  { id: "boomerang_pierce", weaponId: "boomerang", slot: 3, name: "锯齿贯穿", school: "贯穿", desc: "弹体穿透 +2", icon: "pierce", mods: { pierce: 2 } },
  { id: "boomerang_split", weaponId: "boomerang", slot: 3, name: "裂刃折返", school: "分裂", desc: "命中后分裂 2 发小弹", icon: "split", mods: { split: 2 } },
  { id: "boomerang_range", weaponId: "boomerang", slot: 5, name: "远投折返", school: "射程", desc: "射程 +35%", icon: "range", mods: { rangeMul: 1.35 } },
  { id: "boomerang_crit", weaponId: "boomerang", slot: 5, name: "回旋暴击", school: "暴击", desc: "暴击率 +20%，暴击伤害 +50%", icon: "crit", mods: { critRate: 0.2, critDmg: 0.5 } },

  { id: "poison_aoe", weaponId: "poison", slot: 3, name: "扩散毒雾", school: "范围", desc: "毒区范围 +35%", icon: "aoe", mods: { aoeMul: 1.35 } },
  { id: "poison_slow", weaponId: "poison", slot: 3, name: "麻痹毒素", school: "减速", desc: "毒区附加减速", icon: "slow", mods: { slow: 1.6 } },
  { id: "poison_rapid", weaponId: "poison", slot: 5, name: "速投", school: "射速", desc: "冷却 -20%", icon: "rapid", mods: { cdMul: 0.8 } },
  { id: "poison_power", weaponId: "poison", slot: 5, name: "浓缩剧毒", school: "火力", desc: "单发伤害 +35%", icon: "power", mods: { dmgMul: 1.35 } },

  { id: "plasma_aoe", weaponId: "plasma", slot: 3, name: "膨胀等离子", school: "范围", desc: "球体范围 +35%", icon: "aoe", mods: { aoeMul: 1.35 } },
  { id: "plasma_burn", weaponId: "plasma", slot: 3, name: "熔蚀等离子", school: "灼烧", desc: "命中附加灼烧", icon: "burn", mods: { burn: 2.2 } },
  { id: "plasma_range", weaponId: "plasma", slot: 5, name: "远距投射", school: "射程", desc: "射程 +35%", icon: "range", mods: { rangeMul: 1.35 } },
  { id: "plasma_crit", weaponId: "plasma", slot: 5, name: "临界暴击", school: "暴击", desc: "暴击率 +20%，暴击伤害 +50%", icon: "crit", mods: { critRate: 0.2, critDmg: 0.5 } },

  { id: "shockwave_aoe", weaponId: "shockwave", slot: 3, name: "广域震荡", school: "范围", desc: "震荡范围 +35%", icon: "aoe", mods: { aoeMul: 1.35, rangeMul: 1.35 } },
  { id: "shockwave_slow", weaponId: "shockwave", slot: 3, name: "迟滞震荡", school: "减速", desc: "命中附加减速", icon: "slow", mods: { slow: 1.5, knock: 18 } },
  { id: "shockwave_rapid", weaponId: "shockwave", slot: 5, name: "连震", school: "射速", desc: "冷却 -20%", icon: "rapid", mods: { cdMul: 0.8 } },
  { id: "shockwave_power", weaponId: "shockwave", slot: 5, name: "重锤震荡", school: "火力", desc: "单发伤害 +35%", icon: "power", mods: { dmgMul: 1.35 } },
];

export const BRANCH_BY_ID: Record<string, BranchDef> = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));

export function branchesFor(weaponId: WeaponId, slot: BranchSlot): BranchDef[] {
  return BRANCHES.filter((b) => b.weaponId === weaponId && b.slot === slot);
}

export function branchName(id: string | undefined): string {
  if (!id) return "";
  return BRANCH_BY_ID[id]?.name || "";
}

/** 底栏角标用的两字中文简称，避免把内部 ID 残片展示给玩家。 */
export const BRANCH_SHORT: Record<string, string> = {
  blaster_pierce: "穿甲",
  blaster_split: "裂变",
  blaster_range: "远距",
  blaster_crit: "致命",
  shotgun_pierce: "独头",
  shotgun_split: "破片",
  shotgun_rapid: "连发",
  shotgun_power: "重装",
  laser_pierce: "棱镜",
  laser_split: "分光",
  laser_range: "聚焦",
  laser_crit: "焦点",
  missile_aoe: "广爆",
  missile_burn: "燃烧",
  missile_rapid: "速装",
  missile_power: "高爆",
  tesla_pierce: "高压",
  tesla_split: "分叉",
  tesla_range: "线圈",
  tesla_crit: "电弧",
  flamer_aoe: "广角",
  flamer_slow: "黏着",
  flamer_rapid: "泵压",
  flamer_power: "富氧",
  frost_pierce: "冰锥",
  frost_slow: "深寒",
  frost_range: "极地",
  frost_crit: "脆裂",
  blade_aoe: "扩刃",
  blade_split: "双刃",
  blade_rapid: "高速",
  blade_power: "重刃",
  mine_aoe: "感应",
  mine_slow: "雷滞",
  mine_rapid: "布雷",
  mine_power: "雷芯",
  sniper_pierce: "弹芯",
  sniper_split: "碎甲",
  sniper_range: "超视",
  sniper_crit: "处决",
  boomerang_pierce: "锯齿",
  boomerang_split: "裂刃",
  boomerang_range: "远投",
  boomerang_crit: "折返",
  poison_aoe: "毒雾",
  poison_slow: "麻痹",
  poison_rapid: "速投",
  poison_power: "浓缩",
  plasma_aoe: "膨胀",
  plasma_burn: "熔蚀",
  plasma_range: "投射",
  plasma_crit: "临界",
  shockwave_aoe: "震域",
  shockwave_slow: "震滞",
  shockwave_rapid: "连震",
  shockwave_power: "重锤",
};

export function branchShortName(id: string | undefined): string {
  if (!id) return "";
  if (BRANCH_SHORT[id]) return BRANCH_SHORT[id];
  const name = branchName(id);
  return name ? name.slice(0, 2) : "";
}

export function branchHudLabel(branch3?: string, branch5?: string): string {
  return branchShortName(branch5 || branch3);
}
