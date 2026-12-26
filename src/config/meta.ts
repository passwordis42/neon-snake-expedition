import { BODY } from "./segments";

export type MetaGroup = "armor" | "fire" | "tactics";

export interface MetaDef {
  id: string;
  name: string;
  desc: string;
  max: number;
  cost: (lv: number) => number;
  group: MetaGroup;
}

export const META_GROUPS: { id: MetaGroup; name: string }[] = [
  { id: "armor", name: "装甲生存" },
  { id: "fire", name: "火力武装" },
  { id: "tactics", name: "战术经济" },
];

const SUPPLY_UPGRADES = 2;
export function supplySlots(level: number): number {
  return 3 + (Number.isFinite(level) ? Math.max(0, Math.min(SUPPLY_UPGRADES, Math.floor(level))) : 0);
}

export const META: MetaDef[] = [
  { id: "hp", name: "坚韧鳞甲", desc: "蛇头生命与护盾合计 +7.5，合计后取整", max: 5, cost: (l) => 30 + l * 30, group: "armor" },
  { id: "dmg", name: "锋利獠牙", desc: "全部伤害 +6%", max: 5, cost: (l) => 40 + l * 35, group: "fire" },
  { id: "armor", name: "硬化外壳", desc: "护甲 +1", max: 3, cost: (l) => 50 + l * 50, group: "armor" },
  { id: "gold", name: "私房钱", desc: "开局金币 +3", max: 5, cost: (l) => 25 + l * 20, group: "tactics" },
  { id: "greed", name: "贪婪", desc: "拾取金币 +10%", max: 3, cost: (l) => 40 + l * 40, group: "tactics" },
  { id: "xp", name: "智慧", desc: "经验获取 +10%", max: 3, cost: (l) => 40 + l * 40, group: "tactics" },
  { id: "magnet", name: "磁场", desc: "拾取范围 +24 px", max: 3, cost: (l) => 30 + l * 30, group: "tactics" },
  { id: "ult", name: "大招充能", desc: "开局大招能量 +20%", max: 3, cost: (l) => 40 + l * 40, group: "fire" },
  { id: "supply", name: "补给扩容", desc: "中央补给站每次多抽 1 张卡，最多 5 张", max: SUPPLY_UPGRADES, cost: (l) => 50 + l * 50, group: "tactics" },
  { id: "reroll", name: "命运骰子", desc: "每次补给站免费刷新 +1", max: 3, cost: (l) => 40 + l * 40, group: "tactics" },
  { id: "luck", name: "幸运值", desc: "每级提高强化卡与武器的史诗及以上概率，第 1 至 4 章分别 +0.5、1、1.5、2 个百分点", max: 5, cost: (l) => 35 + l * 35, group: "tactics" },
  { id: "armory", name: "主武器位", desc: "每级 +1 个主武器位（初始 3 个）", max: 10, cost: (l) => 45 + 25 * l, group: "fire" },
  { id: "bag", name: "芯片背包", desc: "解锁装配功能与首个槽位", max: 1, cost: () => 12, group: "armor" },
  { id: "sockets", name: "芯片扩容", desc: "每级 +1 个芯片槽", max: 5, cost: (l) => 50 + 50 * l, group: "armor" },
  { id: "slots", name: "蛇身扩容", desc: `开局带 1 节主武器，拾取零件生长。初始上限 6 节，每级提高 1 节。每节为蛇头增加 ${BODY.hpPerSegment} 点生命上限，合计取整。尾节也能装装备。`, max: BODY.max - BODY.base, cost: l => 30 + l * 15, group: "armor" },
  { id: "choice", name: "第三只眼", desc: "升级选项 3 变为 4", max: 1, cost: () => 180, group: "fire" },
  { id: "revive", name: "不死图腾", desc: "每局可复活一次", max: 1, cost: () => 250, group: "armor" },
  { id: "soul", name: "灵魂收割", desc: "蛇魂获取 +20%", max: 3, cost: (l) => 60 + l * 60, group: "tactics" },
];

export const META_IDS = META.map((m) => m.id);
