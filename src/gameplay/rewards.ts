import type { WeaponId } from "../config/weapons";
import { applyUpgrade, canLevelGun, cappedUpgrade, cardOdds, makeCard, specialCap, statsFor, tierOf, variantName, type Upgrade, type DraftSeg, type LevelDraftCard, type Tier } from "./weaponMods";
import { superTraits, type SuperTrait } from "./superTraits";
import { hasRange } from "./weaponArea";

const globalBuffs = ["allDamage", "allRate", "allRange", "allArea"] as const;
const utilities = ["luck", "gold", "armor", "magnet", "scholar"] as const;
type Boost = typeof globalBuffs[number] | typeof utilities[number];
const effects: Record<Boost, { name: string; icon: string; values: number[]; cap?: number; text: (v: number) => string }> = {
  allDamage: { name: "火力联动", icon: "thunder", values: [6,10,15,22], text: n => `全体伤害 +${n}%` },
  allRate: { name: "同步齐射", icon: "rapid", values: [2,3.5,5.5,8], text: n => `全体攻速 +${n}%` },
  allRange: { name: "远距瞄准", icon: "eagle", values: [4,6,10,14], text: n => `全体射程 +${n}%` },
  allArea: { name: "广域覆盖", icon: "blast", values: [6,10,15,22], text: n => `全体攻击范围 +${n}%` },
  luck: { name: "幸运校准", icon: "midas", values: [1,2,3,4], cap: 5, text: n => `史诗及以上概率 +${2*n} 个百分点` },
  gold: { name: "战地赏金", icon: "greedy", values: [8,12,18,26], text: n => `立即获得 ${n} 金币` },
  armor: { name: "复合装甲", icon: "armor", values: [1,2,3,4], cap: 5, text: n => `蛇头与全身护甲 +${n}` },
  magnet: { name: "磁力回收", icon: "magnet", values: [1,2,3,4], cap: 4, text: n => `拾取半径 +${36*n} 像素` },
  scholar: { name: "经验分析", icon: "scholar", values: [1,2,3,4], cap: 5, text: n => `经验块收益 +${15*n}%` },
};

export type BonusCard = {
  k: "global" | "utility"; stat: Boost; tier: Tier; name: string; desc: string; icon: string; key: string; amount: number;
};
export type RewardCard = LevelDraftCard | BonusCard;
type Perks = Record<string, number>;

type Choice = { k:"wup"; gun:DraftSeg; stat:Upgrade } | { k:BonusCard["k"]; stat:Boost };

// 每件武器的每个有效词条与全体、补给词条一起抽。同一轮无放回，不按类别或位置分配名额。
export function rollRewards(segs: readonly DraftSeg[], perks: Perks, luck: number, n: number, waveReward: boolean, rng: () => number): RewardCard[] {
  const pool: Choice[] = [];
  for (const gun of segs) {
    if (!gun.weaponId || !canLevelGun(gun)) continue;
    const stats = statsFor(gun.weaponId).filter(stat => !cappedUpgrade(stat,gun.mods));
    if ((gun.mods?.special ?? 0) < specialCap(gun.grade)) stats.push("special");
    if (variantName(gun.weaponId) && (gun.mods?.variant ?? 0) < 4) stats.push("variant");
    for (const stat of stats) pool.push({ k:"wup", gun, stat });
  }
  for (const stat of globalBuffs) {
    if (stat !== "allRange" || segs.some(s => s.weaponId && hasRange(s.weaponId))) pool.push({ k:"global", stat });
  }
  for (const stat of utilities) {
    if ((perks[stat] || 0) < (effects[stat].cap ?? Infinity)) pool.push({ k:"utility", stat });
  }
  const cards: RewardCard[] = [];
  const odds = cardOdds(luck, waveReward, perks.luck || 0);
  while (cards.length < (n > 3 ? 4 : 3)) {
    const pick = rng();
    const tier = tierOf(rng(), odds);
    const eligible = pool.filter(c => c.k !== "wup" || c.stat !== "variant" ||
      (tier >= 2 && (c.gun.mods?.variant ?? 0) < tier + 1));
    // 全体伤害、攻速、范围与金币始终可抽，至少四个有效选项。
    const choice = eligible[Math.floor(pick * eligible.length)];
    pool.splice(pool.indexOf(choice), 1);
    if (choice.k === "wup") {
      cards.push(makeCard(choice.gun, choice.stat, tier));
      continue;
    }
    const { k, stat } = choice;
    const rule = effects[stat];
    const amount = Math.min(rule.values[tier], (rule.cap ?? Infinity) - (perks[stat] || 0));
    cards.push({ k, stat, key: k + ":" + stat, tier, name: rule.name, amount, icon: rule.icon, desc: rule.text(amount) });
  }
  return cards;
}

export function applyReward(r: { segs: (DraftSeg & { hp: number; maxHp: number })[]; perks: Perks; gold: number; goldEarned: number }, card: RewardCard) {
  if (card.k === "wup") {
    const gun = r.segs.find(s => String(s.id) === card.id);
    return !!gun && applyUpgrade(gun, card);
  }
  if (card.stat === "gold") {
    r.gold += card.amount;
    r.goldEarned += card.amount;
  } else {
    r.perks[card.stat] = (r.perks[card.stat] || 0) + card.amount;
  }
  return true;
}

export function rewardSummary(perks: Perks): string {
  return [...globalBuffs, ...utilities].filter(id => perks[id] > 0).map(id => effects[id].text(perks[id])).join(" · ");
}

export function drawTraits(id: WeaponId, rng: () => number): SuperTrait[] {
  const pool = [...superTraits(id)];
  const choices: SuperTrait[] = [];
  while (pool.length && choices.length < 3) choices.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return choices;
}
