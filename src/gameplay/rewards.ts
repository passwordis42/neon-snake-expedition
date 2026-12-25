import type { WeaponId } from "../config/weapons";
import { applyUpgrade, cardOdds, rollLevelDraft, tierOf, type DraftSeg, type LevelDraftCard, type Tier } from "./weaponMods";
import { superTraits, type SuperTrait } from "./superTraits";
import { hasRange } from "./weaponArea";

const globalBuffs = ["allDamage", "allRate", "allRange", "allArea"] as const;
const utilities = ["luck", "gold", "armor", "magnet", "scholar"] as const;
type Boost = typeof globalBuffs[number] | typeof utilities[number];
const effects: Record<Boost, { name: string; icon: string; values: number[]; cap?: number; text: (v: number) => string }> = {
  allDamage: { name: "火力联动", icon: "thunder", values: [6,10,15,22], text: n => `全体伤害 +${n}%` },
  allRate: { name: "同步齐射", icon: "rapid", values: [4,7,11,16], text: n => `全体攻速 +${n}%` },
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

// 同一轮内先抽一个确切的普通武器目标，再抽全体与补给。
// 只剩超级武器时，用第二张不同的全体强化替代单件改装。
export function rollRewards(segs: readonly DraftSeg[], perks: Perks, luck: number, n: number, waveReward: boolean, rng: () => number): RewardCard[] {
  n = n > 3 ? 4 : 3;
  const runLuck = perks.luck || 0;
  const odds = cardOdds(luck, waveReward, runLuck);
  const cards: RewardCard[] = rollLevelDraft({ segs, n: n > 3 ? 2 : 1, rng, luck, runLuck, waveReward });
  const globals: Boost[] = globalBuffs.filter(id => id !== "allRange" || segs.some(s => s.weaponId && hasRange(s.weaponId)));
  const utilitiesLeft: Boost[] = utilities.filter(id => (perks[id] || 0) < (effects[id].cap ?? Infinity));
  function draw(pool: Boost[], k: BonusCard["k"]) {
    const stat = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const tier = tierOf(rng(), odds);
    const rule = effects[stat];
    const amount = Math.min(rule.values[tier], (rule.cap ?? Infinity) - (perks[stat] || 0));
    cards.push({ k, stat, key: k + ":" + stat, tier, name: rule.name, amount, icon: rule.icon, desc: rule.text(amount) });
  }
  while (cards.length < n - 1) draw(globals, "global");
  draw(utilitiesLeft, "utility");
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
