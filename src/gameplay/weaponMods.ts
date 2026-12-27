import { ratePoints } from "../config/attackSpeed";
import { fusionScale } from "./fusionPower";
import { cardOdds } from "./rewardOdds";
export { cardOdds } from "./rewardOdds";
import { isAirborne, MAX_WEAPON_LEVEL, weaponLevel, WEAPONS, type WeaponId } from "../config/weapons";
import { flightEstimate } from "../config/flight";
import { BOMBER } from "../config/bomber";
import { DRAFT } from "../config/threat";
import { weaponMaxHp } from "../config/segments";
import { applyBranches } from "./branches";
import { signature } from "./signature";
import { areaLabel, hasAreaUpgrade, hasRange, ORBIT_CAP } from "./weaponArea";

export type Tier = 0 | 1 | 2 | 3;
type Variant = 3 | 4;
export type Upgrade = "orbit" | "bombLoad" | "flightSpeed" | "chillRate" | "damage" | "range" | "area" | "rate" | "focus" | "variant" | "special";

/** 属性是相对武器基础数值的累加百分点，跟随蛇节换位；变种沿用旧存档 3 / 4 表示一阶和二阶，不叠加实例。 */
export interface WeaponMods {
  damage: number;
  rate: number;
  range: number;
  area?: number;
  orbit?: number;
  flightSpeed?: number;
  bombLoad?: number;
  chillRate?: number;
  special?: number;
  variant?: Variant;
}

export interface DraftSeg {
  bodyDefense?: { hp: number };
  id: number;
  weaponId: WeaponId | null;
  weaponLv: number;
  grade?: Tier;
  trial?: boolean;
  mods?: WeaponMods;
}

export interface LevelDraftCard {
  k: "wup";
  id: string;
  weaponId: WeaponId;
  lv: number;
  tier: Tier;
  stat: Upgrade;
  name: string;
  desc: string;
  key: string;
}

// 每个词条和实战中的两档参数一一对应。超级武器不进单件改装池。
const variants: Partial<Record<WeaponId, [string, string, string]>> = {
  blaster: ["跳弹回路", "命中后弹向另 1 个敌人", "命中后连续弹向另 2 个敌人"],
  shotgun: ["贯穿弹芯", "每颗弹丸可多穿透 1 个目标", "每颗弹丸可多穿透 2 个目标"],
  laser: ["棱镜分光", "两侧各投射 1 道半伤光束", "两侧各投射 2 道半伤光束"],
  missile: ["蜂群弹舱", "追加 1 枚半伤追踪弹", "追加 2 枚半伤追踪弹"],
  tesla: ["回流电弧", "连锁后回击首个目标，伤害 60%", "连锁后回击首个目标，伤害 120%"],
  flamer: ["双翼喷口", "两侧各增 1 道半伤火舌", "两侧各增 2 道半伤火舌"],
  frost: ["深冻冰锥", "冰锥叠满后冻结 1 秒", "冰锥叠满后冻结 1.5 秒"],
  blade: ["逆转刃环", "内圈增设 2 枚反转飞刃", "保留内圈，最外侧新增 2 枚飞刃，形成内中外三环"],
  mine: ["侧翼布雷", "两侧各布 1 颗半伤雷", "两侧各布 1 颗全伤雷"],
  sniper: ["碎甲弹头", "首次命中扇射 2 枚破片", "首次命中扇射 4 枚破片"],
  boomerang: ["回旋阵列", "两侧各追加 1 枚半伤镖", "两侧各追加 1 枚全伤镖"],
  poison: ["腐蚀蔓延", "沿弹道多留 1 片半伤毒区", "沿弹道多留 2 片半伤毒区"],
  plasma: ["双星伴轨", "两侧各放出 1 颗半伤小球", "两侧各放出 1 颗全伤小球"],
  swift: ["燕返", "折返追斩 1 次，追加 35% 伤害", "连续折返追斩 2 次，每次追加 35% 伤害"],
  sawwing: ["锯齿牵引", "切割减速 0.6 秒", "切割减速 1.2 秒"],
  maul: ["裂地震击", "锤击外圈追加 35% 伤害", "锤击外圈追加 70% 伤害"],
  kestrel: ["钨芯穿甲", "双炮可贯穿 1 个目标", "双炮可贯穿 2 个目标"],
  harrier: ["增压航弹", "爆炸半径提高 25%", "爆炸半径提高 50%"],
  kite: ["电磁禁锢", "首个目标减速 0.8 秒", "首个目标减速 1.6 秒"],
  shockwave: ["余震回响", "外圈追加一震，造成 50% 伤害", "外圈追加一震，造成 100% 伤害"],
};

/** 变种阶数独立显示，武器和奖励卡仍沿用各自的品质。 */
export function variantRank(variant?: number) {
  return variant === 4 ? "二阶" : variant === 3 ? "一阶" : "基础";
}

export function variantName(id: WeaponId) {
  return variants[id]?.[0] ?? "";
}

export function variantDesc(id: WeaponId, variant: Variant = 3) {
  return variants[id]?.[variant === 4 ? 2 : 1] ?? "";
}

/** 品质属于炮台，卡牌的稀有度不能代替炮台品质解锁第三阶。 */
export function specialCap(grade?:Tier) { return grade === 3 ? 3 : 2; }

export function modSummary({ weaponId, mods, grade }: Pick<DraftSeg, "weaponId" | "mods" | "grade">): string {
  if (!mods || !weaponId) return "";
  return [
    mods.damage && `伤害 +${mods.damage}%`,
    mods.rate && `${weaponId==="harrier"?"装填速度":"攻速"} +${mods.rate}%`,
    mods.range && hasRange(weaponId) && `${weaponId==="harrier"?"出击半径":weaponId==="blade"?"轨道直径":"射程"} +${mods.range}%`,
    mods.orbit && weaponId==="blade" && `外圈直径 +${mods.orbit}%`,
    mods.area && `${areaLabel(weaponId)} +${mods.area}%`,
    mods.bombLoad && weaponId==="harrier" && `每架载弹 +${mods.bombLoad} 枚`,
    mods.flightSpeed && isAirborne(weaponId) && `飞行速度 +${mods.flightSpeed}%`,
    mods.chillRate && weaponId==="frost" && `寒霜积累 +${mods.chillRate}%`,
    mods.special && `${signature(weaponId, mods.special).name} ${mods.special}/${specialCap(grade)}`,
    mods.variant && variantRank(mods.variant) + "·" + variantName(weaponId),
  ].filter(Boolean).join(" · ");
}

export const GAIN = {
  orbit: [15, 25, 35, 50],
  bombLoad: [1, 1, 1, 1],
  flightSpeed: [15, 24, 36, 50],
  chillRate: [35, 50, 75, 100],
  damage: [14, 22, 34, 50],
  rate: [4, 6.4, 9.6, 14.4],
  range: [8, 14, 22, 32],
  area: [15, 25, 40, 60],
};

function bonuses(stat: Upgrade, tier: Tier): WeaponMods {
  if (stat === "special") return { damage: 0, rate: 0, range: 0, special: 1 };
  if (stat === "variant") return { damage: 0, rate: 0, range: 0, variant: tier === 3 ? 4 : 3 };
  if (stat === "focus") return { damage: GAIN.damage[tier] / 2, range: 0, rate: DRAFT.speedBonus[tier] };
  return { damage: 0, range: 0, rate: 0, [stat]: GAIN[stat][tier] };
}

export function makeCard(s: DraftSeg, stat: Upgrade, tier: Tier): LevelDraftCard {
  const weaponId = s.weaponId!;
  const bonus = bonuses(stat, tier);
  if (bonus.orbit) bonus.orbit = Math.min(ORBIT_CAP - (s.mods?.orbit || 0), bonus.orbit);
  if (bonus.bombLoad) bonus.bombLoad = Math.min(BOMBER.extra - (s.mods?.bombLoad || 0), bonus.bombLoad);
  if (bonus.chillRate) bonus.chillRate = Math.min(100 - (s.mods?.chillRate || 0), bonus.chillRate);
  const rank = (s.mods?.special || 0) + 1;
  const spec = stat === "special" ? signature(weaponId, rank) : undefined;
  const name = stat === "variant" ? variantRank(bonus.variant)+"·"+variantName(weaponId) : stat === "special" ? `${spec!.name} ${rank}/${specialCap(s.grade)}` : ({
    orbit: "外环扩径", bombLoad: "扩容弹舱", flightSpeed: "矢量推进", chillRate: "极速凝霜",
    damage: "火力强化", rate: weaponId==="harrier"?"快速装填":"攻击加速", range: weaponId==="harrier"?"扩大出击半径":"射程延伸", area: weaponId==="harrier"?"高爆航弹":"攻击范围", focus: "火力增幅",
  })[stat];
  let desc = spec?.desc ?? (bonus.variant ? variantDesc(weaponId, bonus.variant) : modSummary({ weaponId, mods: bonus }));
  if (bonus.orbit) desc += " · 只扩最外圈，刃宽不变";
  if (bonus.flightSpeed) desc += " · " + flightEstimate(weaponId,s.mods?.flightSpeed??0,bonus.flightSpeed);
  return { k: "wup", id: String(s.id), lv: s.weaponLv, weaponId, stat, tier, name, desc, key: `weapon:${s.id}:${stat}` };
}

export function tierOf(r: number, odds: number[]): Tier {
  let point = r * 100;
  for (const tier of [0, 1, 2] as const) {
    point -= odds[tier];
    if (point < 0) return tier;
  }
  return 3;
}

type DraftInput = { firstTier?:Tier; wave?:number; n: number; segs: readonly DraftSeg[]; luck?: number; runLuck?: number; waveReward?: boolean; rng?: () => number };

export function statsFor(id: WeaponId): Upgrade[] {
  const stats: Upgrade[] = ["damage", "rate"];
  if (id === "blade") stats.push("orbit");
  else if (hasRange(id)) stats.push("range");
  if (hasAreaUpgrade(id)) stats.push("area");
  if (isAirborne(id) && !WEAPONS[id].evo) stats.push("flightSpeed");
  if (id === "frost") stats.push("chillRate");
  if (id === "harrier") stats.push("bombLoad");
  return stats;
}

export function cappedUpgrade(stat: Upgrade|undefined, mods?: WeaponMods) {
  return (stat==="orbit" && (mods?.orbit ?? 0)>=ORBIT_CAP) ||
    (stat==="chillRate" && (mods?.chillRate ?? 0)>=100) ||
    (stat==="bombLoad" && (mods?.bombLoad ?? 0)>=BOMBER.extra);
}

/** 旧档没有逐级记录，超出十级的数值词条按有效升级次数等比折算。 */
export function scaleBonuses(mods: WeaponMods, fraction: number, legacy = false): WeaponMods {
  const out = { ...mods };
  for (const key of ["damage", "rate", "range", "area", "orbit", "flightSpeed", "bombLoad", "chillRate"] as const) {
    const value = mods[key];
    if (value === undefined) continue;
    // 新版攻速精确到 0.1 个百分点。旧档先按原规则折算，再迁移攻速。
    const precision = key === "rate" && !legacy ? 10 : 1;
    out[key] = Math.floor(value * precision * fraction) / precision;
  }
  return out;
}

export function normalizeGunLevel(s: Pick<DraftSeg, "weaponId" | "weaponLv" | "mods">) {
  if (!s.weaponId || WEAPONS[s.weaponId].evo) return;
  if (s.weaponLv > MAX_WEAPON_LEVEL && s.mods) {
    s.mods = scaleBonuses(s.mods, (MAX_WEAPON_LEVEL - 1) / (s.weaponLv - 1), true);
  }
  s.weaponLv = weaponLevel(s.weaponLv);
}

export function canLevelGun(s: DraftSeg) {
  return !!s.weaponId && !s.trial && !WEAPONS[s.weaponId].evo && s.weaponLv < MAX_WEAPON_LEVEL;
}

/** 仅供武器箱等限定武器的奖励使用。每轮先给不同武器各抽一张，剩余空位再轮换。同一把枪只会出现互异的升级方向。 */
export function rollLevelDraft({ n, segs, luck, runLuck, waveReward, wave, firstTier, rng = Math.random }: DraftInput): LevelDraftCard[] {
  const odds = cardOdds(luck, waveReward, runLuck, wave);
  const guns = segs.filter(canLevelGun);
  const cards: LevelDraftCard[] = [];
  const take = <T>(a: T[]) => a.splice(Math.floor(rng() * a.length), 1)[0];
  const options = guns.map(s => ({
    s, stats: statsFor(s.weaponId!).filter(stat=>!cappedUpgrade(stat,s.mods)),
    variantTaken: false, specialTaken: (s.mods?.special || 0) >= specialCap(s.grade),
  }));
  let round: typeof options = [];
  while (guns.length && cards.length < Math.min(n, guns.length * 4)) {
    if (!round.length) round = options.slice();
    const slot = take(round);
    const { s, stats } = slot;
    const tier = cards.length === 0 && firstTier !== undefined ? firstTier : tierOf(rng(), odds);
    const mayMutate = tier >= 2 && !slot.variantTaken && !!variants[s.weaponId!] && (s.mods?.variant || 0) < tier + 1;
    const stat = mayMutate && rng() < DRAFT.variantChance ? "variant"
      : !slot.specialTaken && rng() < 0.4 ? "special" : stats.length ? take(stats) : "focus";
    if (stat === "variant") slot.variantTaken = true;
    if (stat === "special") slot.specialTaken = true;
    cards.push(makeCard(s, stat, tier));
  }
  return cards;
}

/** 只有补给站能为满级传奇补齐有限的专属和变种。 */
export function canLearn(s: DraftSeg, stat: Upgrade, station: boolean) {
  if (stat==="area" && s.weaponId && !hasAreaUpgrade(s.weaponId)) return false;
  if (canLevelGun(s)) return true;
  return station && !!s.weaponId && !WEAPONS[s.weaponId].evo && !s.trial &&
    s.weaponLv === MAX_WEAPON_LEVEL && s.grade === 3 && (stat === "special" || stat === "variant");
}

export function applyUpgrade(s: DraftSeg & { hp: number; maxHp: number }, card: LevelDraftCard, station = false): boolean {
  if (String(s.id) !== card.id || s.weaponId !== card.weaponId || s.weaponLv !== card.lv) return false;
  if (!canLearn(s,card.stat,station)) return false;
  if (card.stat === "variant" && card.tier < 2) return false;
  if (card.stat === "special" && (s.mods?.special || 0) >= specialCap(s.grade)) return false;
  if (card.stat === "orbit" && card.weaponId !== "blade") return false;
  if (card.stat === "range" && (card.weaponId === "blade" || !hasRange(card.weaponId))) return false;
  if (card.stat === "flightSpeed" && !isAirborne(card.weaponId)) return false;
  if (cappedUpgrade(card.stat,s.mods)) return false;
  if (card.stat === "bombLoad" && card.weaponId !== "harrier") return false;
  if (card.stat === "chillRate" && card.weaponId !== "frost") return false;
  const add = bonuses(card.stat, card.tier);
  const old = s.mods;
  if (add.variant && (old?.variant || 0) >= add.variant) return false;
  s.mods = {
    damage: (old?.damage || 0) + add.damage,
    rate: ratePoints((old?.rate || 0) + add.rate),
    range: (old?.range || 0) + add.range,
    orbit: Math.min(ORBIT_CAP, (old?.orbit || 0) + (add.orbit || 0)),
    area: (old?.area || 0) + (add.area || 0),
    flightSpeed: (old?.flightSpeed || 0) + (add.flightSpeed || 0),
    bombLoad: Math.min(BOMBER.extra, (old?.bombLoad || 0) + (add.bombLoad || 0)),
    chillRate: Math.min(100, (old?.chillRate || 0) + (add.chillRate || 0)),
    special: (old?.special || 0) + (add.special || 0),
    variant: add.variant ?? old?.variant,
  };
  if (s.weaponLv < MAX_WEAPON_LEVEL) {
    s.weaponLv++;
    const nextHp = Math.max(s.maxHp, weaponMaxHp(s.weaponLv) + (s.bodyDefense?.hp ?? 0));
    if (s.hp > 0) s.hp += nextHp - s.maxHp;
    s.maxHp = nextHp;
  }
  return true;
}

/** 同一套倍率用于实战和详情面板。旧档已有的特化效果仍计入。 */
export function weaponTuning(s: {fusionPoints?:number; mods?: WeaponMods; branch3?: string; branch5?: string}) {
  const out = applyBranches(s.branch3, s.branch5);
  out.dmg *= fusionScale(s.fusionPoints) * (1 + (s.mods?.damage || 0) / 100);
  out.rangeMul *= 1 + (s.mods?.range || 0) / 100;
  out.aoeMul *= 1 + (s.mods?.area || 0) / 100;
  out.cd /= 1 + (s.mods?.rate || 0) / 100;
  return out;
}
