import { OVERCHARGE, ultPowerText } from "../config/ultCharge";
import { SCHOLAR_CAP, scholarPercent } from "../config/perks";
import { canExpandMedic, type RepairMount } from "./support";
import { ratePoints } from "../config/attackSpeed";
import { CAMPAIGN } from "../config/campaign";
import { DRAFT } from "../config/threat";
import { runLuckStep } from "./rewardOdds";
import { cruiseBonus, CRUISE_CAP } from "./survival";
import type { WeaponId } from "../config/weapons";
import { applyUpgrade, canLevelGun, cappedUpgrade, cardOdds, makeCard, specialCap, statsFor, tierOf, variantName, type Upgrade, type DraftSeg, type LevelDraftCard, type Tier } from "./weaponMods";
import { superTraits, type SuperTrait } from "./superTraits";
import { hasAreaUpgrade, hasRange } from "./weaponArea";

const globalBuffs = ["allDamage", "allRate", "allRange", "allArea"] as const;
const utilities = ["luck", "gold", "armor", "magnet", "scholar", "cruise", "hull", "reservoir", "nanoflow", "repairYield", "recharge", "salvage", "safety", "ultpower"] as const;
type Boost = typeof globalBuffs[number] | typeof utilities[number] | "medicTwin";
const effects: Record<Boost, { name: string; icon: string; values: readonly number[]; cap?: number; text: (v: number) => string }> = {
  allDamage: { name: "火力联动", icon: "thunder", values: [6,10,15,22], text: n => `全体伤害 +${n}%` },
  allRate: { name: "同步齐射", icon: "rapid", values: DRAFT.attackRate, text: n => `全体攻速 +${n}%` },
  allRange: { name: "远距瞄准", icon: "eagle", values: [4,6,10,14], text: n => `全体射程 +${n}%` },
  allArea: { name: "广域覆盖", icon: "blast", values: [6,10,15,22], text: n => `全体攻击范围 +${n}%` },
  luck: { name: "幸运校准", icon: "midas", values: [1,2,3,4], cap: DRAFT.luckCap, text: n => `幸运 +${n}` },
  gold: { name: "战地赏金", icon: "greedy", values: [8,12,18,26], text: n => `立即获得 ${n} 金币` },
  armor: { name: "复合装甲", icon: "armor", values: [1,2,3,4], cap: 5, text: n => `蛇头与全身护甲 +${n}` },
  magnet: { name: "磁力回收", icon: "magnet", values: [1,2,3,4], cap: 4, text: n => `拾取半径 +${36*n} 像素` },
  scholar: { name: "经验分析", icon: "scholar", values: [1,2,3,4], cap: SCHOLAR_CAP, text: n => `零件经验 +${scholarPercent(n)}%` },
  cruise: { name:"巡航调校", icon:"agile", values:DRAFT.speedBonus, cap:CRUISE_CAP, text:n=>`巡航移速 +${n}%` },
  hull: { name:"核心加固", icon:"tough", values:[4,6,9,13], cap:36, text:n=>`蛇头生命与上限 +${n}` },
  reservoir: { name:"护盾扩容", icon:"reservoir", values:[3,5,8,12], cap:30, text:n=>`蛇头护盾与上限 +${n}` },
  nanoflow: { name:"纳米再生", icon:"regen", values:[10,16,24,35], cap:80, text:n=>`战斗中蛇头每秒回复 ${n/100} 生命` },
  ultpower: { name:"超载核心", icon:"ultpower", values:[1,1,1,1], cap:OVERCHARGE.max, text:ultPowerText },
  medicTwin: { name:"双机扩编", icon:"medicTwin", values:[1,1,1,1], text:()=>"增加 1 架修复无人机。同时修复两处，不占新蛇节。" },
  repairYield: { name:"精密修复", icon:"repairYield", values:[10,15,25,35], cap:60, text:n=>`苹果、修复无人机与纳米芯片回复量 +${n}%` },
  recharge: { name:"快速回充", icon:"recharge", values:[8,12,18,26], cap:60, text:n=>`全身分段护盾回充速度 +${n}%` },
  salvage: { name:"残骸取能", icon:"salvage", values:[1,2,3,5], cap:8, text:n=>`每击毁 8 敌，蛇头回复 ${n} 护盾` },
  safety: { name:"战后抢救", icon:"safety", values:[8,12,18,25], cap:30, text:n=>`主线清场后生命保底 ${n}%` },
};

export type BonusCard = {
  k: "global" | "utility"; stat: Boost; tier: Tier; name: string; desc: string; icon: string; key: string; amount: number;
};
export type RewardCard = LevelDraftCard | BonusCard;
type Perks = Record<string, number>;

type Choice = { k:"wup"; gun:DraftSeg; stat:Upgrade } | { k:BonusCard["k"]; stat:Boost };

/** 主线全体伤害和攻速共享一个随波次增长的参考值，按各自累计值独立降权。
 * 不降低已领取或新抽到的卡面数值，满级编组仍有完整的候选池。 */
export function globalCardWeight(stat: string, points: number, wave: number): number {
  if (wave >= CAMPAIGN || (stat !== "allDamage" && stat !== "allRate")) return 1;
  const budget = (8 + Math.max(0, wave)) * (stat === "allDamage" ? 2 : 1);
  const excess = Math.max(0, points - budget) / (stat === "allDamage" ? 10 : 6);
  return 1 / (1 + 5 * excess ** 2);
}

// 每件武器的每个有效词条与全体、补给词条一起抽。同一轮无放回，不按类别或位置分配名额。
export function rollRewards(segs: readonly (DraftSeg & RepairMount)[], perks: Perks, luck: number, n: number, waveReward: boolean, rng: () => number, wave=0, campaignCurve=true): RewardCard[] {
  const pool: Choice[] = [];
  const current=(stat:Boost)=>stat==="cruise"?cruiseBonus(perks):(perks[stat]||0);
  // 清怪越快，残骸取能触发越频繁。主线仅调整抽卡上限，已有护盾与转入无尽的成长保留。
  const cap=(stat: Boost) => campaignCurve && wave < CAMPAIGN && stat === "salvage" ? 5 : effects[stat].cap ?? Infinity;
  let guns=0;
  for (const gun of segs) {
    if (!gun.weaponId || !canLevelGun(gun)) continue;
    guns++;
    const stats = statsFor(gun.weaponId).filter(stat => !cappedUpgrade(stat,gun.mods));
    if ((gun.mods?.special ?? 0) < specialCap(gun.grade)) stats.push("special");
    if (variantName(gun.weaponId) && (gun.mods?.variant ?? 0) < 4) stats.push("variant");
    for (const stat of stats) pool.push({ k:"wup", gun, stat });
  }
  for (const stat of globalBuffs) {
    // 只要有正式装备能受益就保留全体词条，包括满级和终极武器。
    const applies = stat==="allRange" ? hasRange : stat==="allArea" ? hasAreaUpgrade : undefined;
    if (applies && !segs.some(s => s.weaponId && !s.trial && applies(s.weaponId))) continue;
    pool.push({ k:"global", stat });
  }
  for (const stat of utilities) {
    if (current(stat) < cap(stat)) pool.push({ k:"utility", stat });
  }
  if (segs.some(canExpandMedic)) pool.push({ k:"utility", stat:"medicTwin" });
  const cards: RewardCard[] = [];
  const odds = cardOdds(luck, waveReward, perks.luck || 0,wave);
  // 仍然混抽，枪数增加时单件总权重按平方根增长。距离与面积分开生效，降低二者刷屏的概率。
  const perGun=1.75/Math.sqrt(Math.max(1,guns));
  function weight(c:Choice) {
    if (campaignCurve && c.k === "global" && (c.stat === "allDamage" || c.stat === "allRate")) {
      return globalCardWeight(c.stat, current(c.stat), wave);
    }
    const size=["range","area","allRange","allArea"].includes(c.stat);
    return (c.k==="wup" ? perGun : 1)*(size ? .6 : 1);
  }
  while (cards.length < (n > 3 ? 4 : 3)) {
    const pick = rng();
    const tier = tierOf(rng(), odds);
    const eligible = pool.filter(c => c.k !== "wup" || c.stat !== "variant" ||
      (tier >= 2 && (c.gun.mods?.variant ?? 0) < tier + 1));
    if (!eligible.length) break;
    let at=pick*eligible.reduce((n,c)=>n+weight(c),0);
    const choice=eligible.find(c=>(at-=weight(c))<0) ?? eligible.at(-1)!;
    pool.splice(pool.indexOf(choice), 1);
    if (choice.k === "wup") {
      cards.push(makeCard(choice.gun, choice.stat, tier));
      continue;
    }
    const { k, stat } = choice;
    const rule = effects[stat];
    const amount = Math.min(rule.values[tier], cap(stat) - current(stat));
    const desc=stat==="luck"?`幸运 +${amount} · 本章史诗及以上 +${runLuckStep(wave)*amount} 个百分点`
      :stat==="cruise" && amount<rule.values[tier] ? rule.text(amount)+" · 已达上限"
      :stat==="safety"?`主线清场生命保底 ${current(stat)}% → ${current(stat)+amount}%`:rule.text(amount);
    cards.push({ k, stat, key: k + ":" + stat, tier, name: rule.name, amount, icon: rule.icon, desc });
  }
  return cards;
}

export function applyReward(r: { segs: (DraftSeg & RepairMount & { hp: number; maxHp: number; shield?:number; shieldMax?:number; hpLag?:number })[]; perks: Perks; gold: number; goldEarned: number }, card: RewardCard) {
  if (card.k === "wup") {
    const gun = r.segs.find(s => String(s.id) === card.id);
    return !!gun && applyUpgrade(gun, card);
  }
  if (card.stat === "ultpower" && (card.amount !== 1 || (r.perks.ultpower || 0) >= OVERCHARGE.max)) return false;
  if (card.stat === "scholar" && (r.perks.scholar || 0) + card.amount > SCHOLAR_CAP) return false;
  if (card.stat === "medicTwin") {
    const unit = r.segs.find(canExpandMedic);
    if (!unit) return false;
    unit.medicTwin = true;
    return true;
  }
  if (card.stat === "gold") {
    r.gold += card.amount;
    r.goldEarned += card.amount;
  } else {
    const head=r.segs[0];
    if(card.stat==="hull"){
      head.maxHp+=card.amount;
      head.hp+=card.amount;
      if(head.hpLag!==undefined)head.hpLag+=card.amount;
    } else if(card.stat==="reservoir"){
      head.shieldMax=(head.shieldMax||0)+card.amount;
      head.shield=(head.shield||0)+card.amount;
    }
    const total = (r.perks[card.stat] || 0) + card.amount;
    r.perks[card.stat] = card.stat === "allRate" ? ratePoints(total) : total;
  }
  return true;
}

export function rewardItems(perks: Perks) {
  return [...globalBuffs, ...utilities].filter(id => perks[id] > 0).map(id => {
    const { name, icon, text } = effects[id];
    const value = perks[id];
    const badge = id === "ultpower" ? "+" + value * OVERCHARGE.damage + "%"
      : id === "nanoflow" ? "+" + value/100 + "/s"
      : id === "magnet" ? "+" + value*36 : id === "scholar" ? "+" + scholarPercent(value) + "%"
      : "+" + value + (["allDamage", "allRange", "allArea", "allRate", "cruise", "repairYield", "recharge", "safety"].includes(id) ? "%" : "");
    return { id, name, icon, badge, description: text(value) };
  });
}
export function rewardSummary(perks: Perks): string {
  return rewardItems(perks).map(item => item.description).join(" · ");
}

export function drawTraits(id: WeaponId, rng: () => number, learned: readonly string[] = []): SuperTrait[] {
  const pool = superTraits(id).filter(t => !learned.includes(t.id));
  const choices: SuperTrait[] = [];
  while (pool.length && choices.length < 3) choices.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return choices;
}
