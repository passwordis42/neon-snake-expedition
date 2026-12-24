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

export const META: MetaDef[] = [
  { id: "hp", name: "坚韧鳞甲", desc: "蛇头生命与护盾合计 +15", max: 5, cost: (l) => 30 + l * 30, group: "armor" },
  { id: "dmg", name: "锋利獠牙", desc: "全部伤害 +6%", max: 5, cost: (l) => 40 + l * 35, group: "fire" },
  { id: "armor", name: "硬化外壳", desc: "护甲 +1", max: 3, cost: (l) => 50 + l * 50, group: "armor" },
  { id: "gold", name: "私房钱", desc: "开局金币 +3", max: 5, cost: (l) => 25 + l * 20, group: "tactics" },
  { id: "greed", name: "贪婪", desc: "拾取金币 +10%", max: 3, cost: (l) => 40 + l * 40, group: "tactics" },
  { id: "xp", name: "智慧", desc: "经验获取 +10%", max: 3, cost: (l) => 40 + l * 40, group: "tactics" },
  { id: "magnet", name: "磁场", desc: "拾取范围 +24 px", max: 3, cost: (l) => 30 + l * 30, group: "tactics" },
  { id: "ult", name: "大招充能", desc: "开局大招能量 +20%", max: 3, cost: (l) => 40 + l * 40, group: "fire" },
  { id: "reroll", name: "命运骰子", desc: "每次补给站免费刷新 +1", max: 3, cost: (l) => 40 + l * 40, group: "tactics" },
  { id: "slots", name: "高级武装槽", desc: "开局额外携带 1 节装甲普通节", max: 2, cost: (l) => 160 + l * 160, group: "armor" },
  { id: "choice", name: "第三只眼", desc: "升级选项 3 变为 4", max: 1, cost: () => 180, group: "fire" },
  { id: "revive", name: "不死图腾", desc: "每局可复活一次", max: 1, cost: () => 250, group: "armor" },
  { id: "soul", name: "灵魂收割", desc: "蛇魂获取 +20%", max: 3, cost: (l) => 60 + l * 60, group: "tactics" },
];

export const META_IDS = META.map((m) => m.id);
