import { chipOdds } from "./rewardOdds";
import { availableChips, CHIP_IDS, CHIP_RULES, CHIPS, minChipGrade, type ChipId } from "../config/chips";
import { EVOS, type WeaponId } from "../config/weapons";
import type { Run } from "../engine/Game";
import { grantHeadShield } from "./headChips";
import { syncTraitLoadout } from "./superTraits";

export type Grade = 0 | 1 | 2 | 3;
/** 背包记录跨局已拾取的每种芯片的最高品质。chips 只保存已接通的芯片。 */
export type ChipBag = Partial<Record<ChipId, Grade>>;
export interface ChipDrop { id: ChipId; grade: Grade; boss: boolean }

export const SOCKET_COUNT = 6;
export function socketsAt(upgrades = 0): number {
  return Math.min(SOCKET_COUNT, 1 + Math.max(0, Math.floor(upgrades)));
}
export type Loadout = Pick<Run, "chips" | "chipBag" | "chipFinds" | "socketUpgrades" | "bagUnlocked">;
export function openSockets(r: Loadout): number {
  return r.bagUnlocked === false ? 0 : socketsAt(r.socketUpgrades);
}

type Kit = Pick<Run, "chips" | "chipBag" | "chipInUse">;

// 背包拿到最高品质，已装型号先锁定实战中的品质。只有补给站确认或重新装配才切换。
export function equippedGrade(r: Kit, id: ChipId): Grade {
  return r.chipInUse?.[id] ?? r.chipBag?.[id] ?? minChipGrade(id);
}

// 只增加每把终极武器可同时启用的特性数。升品待确认时，沿用已装配的品质。
export function traitCapacity(r: Kit | null | undefined): 1 | 2 | 3 {
  if (!r?.chips?.includes("trait_core") || r.chipBag?.trait_core === undefined) return 1;
  const grade = equippedGrade(r, "trait_core");
  return grade === 3 || grade === 2 ? grade : 1;
}

export function pendingChips(r: Kit): ChipId[] {
  return r.chips.filter(id => equippedGrade(r,id) < (r.chipBag?.[id] ?? 0));
}

export function confirmChipGrades(r: Kit): void {
  delete r.chipInUse;
}
const validId = (id: string): id is ChipId => CHIP_IDS.includes(id as ChipId);

function resetInactiveEffects(r: Run): void {
  const head = r.segs[0];
  syncTraitLoadout(r, traitCapacity(r));
  if (!r.chips.includes("heavy_shield") && head.coreCapacity !== undefined) {
    head.shieldMax = head.coreCapacity + (r.perks?.reservoir || 0);
    head.shield = Math.min(head.shield ?? 0, head.shieldMax);
  }
  if (!r.chips.includes("auto_attack")) delete r.manualChipAim;
  if (!r.chips.includes("apple_surge")) r.appleSurgeT = 0;
  if (!r.chips.includes("auto_nanobot")) r.nanobotT = CHIP_RULES.nanobotInterval;
  if (!r.chips.includes("last_stand")) head.overloadT = 0;
}

/** 旧存档的芯片默认普通品质，超出槽位的部分完整保留在背包。 */
export function restoreKit(r: Run): void {
  const bag: ChipBag = {};
  for (const id of CHIP_IDS) {
    const grade = r.chipBag?.[id];
    if (grade !== undefined && Number.isInteger(grade) && grade >= minChipGrade(id) && grade <= 3) bag[id] = grade;
  }
  const active = [...new Set(r.chips.filter(validId))].filter(id => !minChipGrade(id) || bag[id] !== undefined);
  for (const id of active) bag[id] ??= 0;
  r.chipBag = bag;
  r.chips = active.slice(0, openSockets(r));
  r.chipFinds = [...new Set((r.chipFinds ?? []).filter(id => validId(id) && bag[id] !== undefined && !r.chips.includes(id)))];
  const locked: ChipBag = {};
  for (const id of r.chips) {
    const grade = r.chipInUse?.[id];
    if (grade !== undefined && Number.isInteger(grade) && grade >= minChipGrade(id) && grade < (bag[id] ?? 0)) locked[id] = grade;
  }
  r.chipInUse = locked;
  resetInactiveEffects(r);
}

export function switchChip(r: Loadout, id: string, replacing: ChipId | null): "invalid" | "choose" | "applied" {
  if (!openSockets(r) || !validId(id)) return "invalid";
  const active = r.chips.indexOf(id);
  if (active < 0 && (r.chipBag?.[id] ?? -1) < minChipGrade(id)) return "invalid";
  if (active >= 0) {
    if (replacing && (!validId(replacing) || (r.chipBag?.[replacing] ?? -1) < minChipGrade(replacing) || r.chips.includes(replacing))) return "invalid";
    (r.chipBag ??= {})[id] ??= minChipGrade(id);
    if (replacing) r.chips[active] = replacing;
    else r.chips.splice(active, 1);
  } else {
    if (r.chips.length >= openSockets(r)) return "choose";
    r.chips.push(id);
  }
  r.chipFinds = r.chipFinds?.filter(i => !r.chips.includes(i));
  return "applied";
}

export function equipChip(r: Run, id: string, replacing: ChipId | null) {
  const shield = r.chips.includes("heavy_shield");
  const result = switchChip(r, id, replacing);
  if (result === "applied") {
    if (r.chipInUse) for (const key of CHIP_IDS) if (!r.chips.includes(key)) delete r.chipInUse[key];
    if (!shield && r.chips.includes("heavy_shield")) grantHeadShield(r);
    resetInactiveEffects(r);
  }
  return result;
}

// 武器类型同时供掉落偏好、背包装配预览及命中判定使用。合体后仍可联动。
export const BUILD_LINKS = {
  blast_core: ["acidrain", "harrier", "carrier", "mine", "missile", "cluster", "dragon", "starbreaker"],
  cryo_core: ["frost", "zero"],
  heat_core: ["sunwheel", "flamer", "dragon"],
  arc_core: ["arcrail", "kite", "carrier", "tesla", "stormgun"],
  kinetic_core: ["arcrail", "kestrel", "carrier", "blaster", "shotgun", "sniper", "stormgun", "starbreaker"],
  edge_core: ["sunwheel", "blade", "boomerang", "thousand", "swift", "sawwing", "maul", "valkyrie"],
  trait_core: EVOS.map(ev => ev.to),
} satisfies Partial<Record<ChipId, WeaponId[]>>;

export function linksWeapon(id: ChipId, weapon?: string | null): boolean {
  const links: readonly string[] | undefined = BUILD_LINKS[id as keyof typeof BUILD_LINKS];
  return !!weapon && !!links?.includes(weapon);
}

export function chipPower(r: Kit | null, id: ChipId): number {
  return r?.chips.includes(id) ? 1 + equippedGrade(r,id) : 0;
}

const damageBonus = [0, 3, 6, 10];
// 战斗与芯片说明共用同一规则。自动攻击只改变瞄准方式。
function utilityBonus(id: ChipId, grade: Grade): number {
  return CHIPS[id].group === "build" || id === "auto_attack" ? 0 : damageBonus[grade];
}
export function utilityDamageMul(r: Kit): number {
  let bonus = 0;
  for (const id of r.chips) bonus += utilityBonus(id, equippedGrade(r,id));
  return 1 + bonus / 100;
}

export const BUILD = {
  blastRadius: 8, blastDamage: 12, freeze: 20, frozenDamage: 10, heatDamage: 30,
  jumpDamage: 10, crit: 6, edgeDamage: 15,
} as const;

export function chipEffect(id: ChipId, grade: Grade = minChipGrade(id)): string {
  const n = grade + 1;
  switch (id) {
    case "blast_core": return `爆炸范围 +${n * BUILD.blastRadius}%，伤害 +${n * BUILD.blastDamage}%。也强化热能殉爆。`;
    case "cryo_core": return `满层寒霜冻结时间 +${n * BUILD.freeze}%，对冻结目标伤害 +${n * BUILD.frozenDamage}%。`;
    case "heat_core": return `火焰附加 2 秒灼烧，燃烧目标被击毁时爆炸，基础伤害 ${n * BUILD.heatDamage}。`;
    case "arc_core": return `尾刃命中释放电弧，闪电额外跳跃 ${n} 次，跳跃伤害 +${n * BUILD.jumpDamage}%。`;
    case "kinetic_core": return `动能弹直接命中时，暴击率 +${n * BUILD.crit}%。`;
    case "edge_core": return `尾刃和其他刀刃伤害 +${n * BUILD.edgeDamage}%，命中时减速 0.6 秒。`;
    case "trait_core": return `每把终极武器的特性上限 +${grade - 1}，可同时启用 ${grade} 种特性。每种仍需消耗 1 个特性点。`;
    default: {
      const bonus = utilityBonus(id, grade);
      return CHIPS[id].desc + (bonus ? `，全局伤害 +${bonus}%` : "");
    }
  }
}

export function rollGrade(boss: boolean, roll: number, wave=0): Grade {
  const [,fine,epic,legend] = chipOdds(boss,wave);
  return roll < legend/100 ? 3 : roll < (legend+epic)/100 ? 2 : roll < (legend+epic+fine)/100 ? 1 : 0;
}

/** 优先给新种类，且有一定概率匹配在用的武器。收齐后允许已装低品质型号升品，待拾取的同型号不重复。 */
export function chooseDrop(r: Pick<Run, "chipBag" | "chips" | "segs"> & {wave?:number}, pending: ChipId[], boss: boolean, rng: () => number): ChipDrop {
  // 先按自然掷出的品质筛选芯片。重复型号的保底升品不能改变候选资格。
  const rolled = rollGrade(boss, rng(), r.wave);
  const eligible = (id: ChipId) => rolled >= minChipGrade(id);
  const stash = availableChips(r.chips).filter(eligible);
  const fresh = stash.filter(id => r.chipBag?.[id] === undefined && !pending.includes(id));
  const matches = fresh.filter(id => r.segs.some(s => linksWeapon(id, s.weaponId)));
  const upgrades = CHIP_IDS.filter(id => eligible(id) && r.chipBag?.[id] !== undefined && r.chipBag[id]! < 3 && !pending.includes(id));
  const spares = stash.filter(id => !pending.includes(id));
  const pool = matches.length && rng() < (boss ? 0.65 : 0.40) ? matches : fresh.length ? fresh : upgrades.length ? upgrades : spares.length ? spares : stash;
  const id = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  const grade = Math.max(rolled, Math.min(3, (r.chipBag?.[id] ?? -1) + 1)) as Grade;
  return { id, grade, boss };
}
