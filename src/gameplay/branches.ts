import { BRANCH_BY_ID, type BranchMods } from "../config/branches";
import { weaponCooldown, weaponDamage, type WeaponId } from "../config/weapons";

export interface AppliedBranch {
  dmg: number;
  cd: number;
  rangeMul: number;
  pierce: number;
  split: number;
  extraShots: number;
  critRate: number;
  critDmg: number;
  aoeMul: number;
  slow: number;
  burn: number;
  freeze: number;
  chain: number;
  knock: number;
  blades: number;
}

const EMPTY: AppliedBranch = {
  dmg: 1,
  cd: 1,
  rangeMul: 1,
  pierce: 0,
  split: 0,
  extraShots: 0,
  critRate: 0,
  critDmg: 0,
  aoeMul: 1,
  slow: 0,
  burn: 0,
  freeze: 0,
  chain: 0,
  knock: 0,
  blades: 0,
};

function merge(into: AppliedBranch, mods: BranchMods): void {
  if (mods.dmgMul) into.dmg *= mods.dmgMul;
  if (mods.cdMul) into.cd *= mods.cdMul;
  if (mods.rangeMul) into.rangeMul *= mods.rangeMul;
  if (mods.pierce) into.pierce += mods.pierce;
  if (mods.split) into.split += mods.split;
  if (mods.extraShots) into.extraShots += mods.extraShots;
  if (mods.critRate) into.critRate += mods.critRate;
  if (mods.critDmg) into.critDmg += mods.critDmg;
  if (mods.aoeMul) into.aoeMul *= mods.aoeMul;
  if (mods.slow) into.slow = Math.max(into.slow, mods.slow);
  if (mods.burn) into.burn = Math.max(into.burn, mods.burn);
  if (mods.freeze) into.freeze = Math.max(into.freeze, mods.freeze);
  if (mods.chain) into.chain += mods.chain;
  if (mods.knock) into.knock += mods.knock;
  if (mods.blades) into.blades += mods.blades;
}

export function applyBranches(branch3?: string, branch5?: string): AppliedBranch {
  const out = { ...EMPTY };
  if (branch3 && BRANCH_BY_ID[branch3]) merge(out, BRANCH_BY_ID[branch3].mods);
  if (branch5 && BRANCH_BY_ID[branch5]) merge(out, BRANCH_BY_ID[branch5].mods);
  return out;
}

export function branchedDamage(id: WeaponId, lv: number, branch3?: string, branch5?: string): number {
  return weaponDamage(id, lv) * applyBranches(branch3, branch5).dmg;
}

export function branchedCooldown(id: WeaponId, lv: number, branch3?: string, branch5?: string): number {
  return weaponCooldown(id, lv) * applyBranches(branch3, branch5).cd;
}

export function needsBranch(prevLv: number, nextLv: number, slot: 3 | 5, chosen?: string): boolean {
  return !chosen && prevLv < slot && nextLv >= slot;
}
