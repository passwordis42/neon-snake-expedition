import { TALENT_NODES, treeCost } from "./talents";
import { BODY, bodyCapacity } from "./segments";
import { DRAFT, weaponSlots } from "./threat";

export type MetaGroup = "armor" | "fire" | "motion" | "tactics" | "growth";

export interface MetaDef {
  id: string;
  name: string;
  desc: string;
  max: number;
  cost: (lv: number) => number;
  group: MetaGroup;
  display?: (level:number) => string;
}

export const META_GROUPS: { id: MetaGroup; name: string }[] = [
  { id: "armor", name: "装甲生存" },
  { id: "fire", name: "火力武装" },
  { id: "motion", name: "机动操控" },
  { id: "tactics", name: "战地补给" },
  { id: "growth", name: "资源成长" },
];

const SUPPLY_UPGRADES = 2;
export function supplySlots(level: number): number {
  return 3 + (Number.isFinite(level) ? Math.max(0, Math.min(SUPPLY_UPGRADES, Math.floor(level))) : 0);
}

export const HEAD_HP_STEP = 5;

/** 局外扩容按已购买的节数结算一次，与坚韧鳞甲一起参与协议修正。 */
export function openingHeadHp(base: number, meta: Record<string, number> = {}) {
  const extra = bodyCapacity(meta.slots || 0) - BODY.base;
  return base + (meta.hp || 0) * HEAD_HP_STEP + extra * BODY.hpPerExpansion;
}

// 扩容同时提高生存与装配能力，早期需要取舍，后半段放缓涨价。
function expansionCost(first:number, step:number, turningPoint:number, lateStep:number) {
  return (lv:number) => first + step * Math.min(lv, turningPoint) + lateStep * Math.max(0, lv - turningPoint);
}

export const META: MetaDef[] = [
  { id: "hp", name: "坚韧鳞甲", desc: "蛇头生命上限提高", display: lv => lv*HEAD_HP_STEP+" 点", max: 5, cost: treeCost(30, 30), group: "armor" },
  { id: "dmg", name: "锋利獠牙", desc: "全部伤害提高", display: lv => lv*6+"%", max: 5, cost: treeCost(40, 240), group: "fire" },
  { id: "armor", name: "硬化外壳", desc: "各节护甲提高", display: lv => lv+" 点", max: 3, cost: treeCost(50, 50), group: "armor" },
  { id: "gold", name: "私房钱", desc: "开局额外获得金币", display: lv => lv*3+" 枚", max: 5, cost: treeCost(25, 20), group: "tactics" },
  { id: "greed", name: "贪婪", desc: "拾取金币收益提高", display: lv => lv*10+"%", max: 3, cost: treeCost(40, 40), group: "growth" },
  { id: "xp", name: "智慧", desc: "零件经验获取提高", display: lv => lv*10+"%", max: 4, cost: treeCost(40, 180), group: "growth" },
  { id: "magnet", name: "磁场", desc: "拾取半径增加", display: lv => lv*24+" px", max: 3, cost: treeCost(30, 30), group: "growth" },
  { id: "ult", name: "大招充能", desc: "开局获得大招能量", display: lv => lv*20+"%", max: 3, cost: treeCost(40, 40), group: "motion" },
  { id: "supply", name: "补给扩容", desc: "中央补给站每次陈列的卡牌数量", display: lv => supplySlots(lv)+" 张", max: SUPPLY_UPGRADES, cost: treeCost(50, 50), group: "tactics" },
  { id: "reroll", name: "命运骰子", desc: "补给站额外免费刷新次数", display: lv => lv+" 次", max: 3, cost: treeCost(40, 40), group: "tactics" },
  { id: "luck", name: "幸运值", desc: `强化卡和武器抽到史诗及以上的概率，每级 +${DRAFT.metaLuckStep} 个百分点，满级 +${DRAFT.metaLuckStep * DRAFT.luckCap} 个百分点`, display: lv => "+"+lv*DRAFT.metaLuckStep+"%", max: DRAFT.luckCap, cost: treeCost(35, 200), group: "growth" },
  { id: "armory", name: "主武器位", desc: `每装一把主武器，蛇头护盾上限 +${BODY.shieldPerWeapon}。升品与辅助装备不重复计入。`, display: lv => weaponSlots(lv)+" 个", max: 10, cost: expansionCost(105, 135, 2, 20), group: "fire" },
  { id: "bag", name: "芯片背包", desc: "解锁装配功能与首个槽位", max: 1, cost: () => 12, group: "armor" },
  { id: "sockets", name: "芯片扩容", desc: "每级 +1 个芯片槽", max: 5, cost: (l) => 50 + 50 * l, group: "armor" },
  { id: "slots", name: "蛇身扩容", desc: `每级长度上限 +1 节，开局蛇头生命上限 +${BODY.hpPerExpansion}。局内长节不加血。`, display: lv => bodyCapacity(lv)+" 节", max: BODY.max - BODY.base, cost: expansionCost(60, 60, 3, 10), group: "armor" },
  { id: "choice", name: "第三只眼", desc: "经验升级的候选卡数量", display: lv => (3+lv)+" 张", max: 1, cost: treeCost(180), group: "fire" },
  { id: "revive", name: "不死图腾", desc: "每局自动复活次数", display: lv => lv+" 次", max: 1, cost: treeCost(600), group: "armor" },
  { id: "soul", name: "灵魂收割", desc: "结算蛇魂收益提高", display: lv => lv*20+"%", max: 3, cost: treeCost(100, 260), group: "growth" },
  ...TALENT_NODES,
];

export const META_IDS = META.map((m) => m.id);
