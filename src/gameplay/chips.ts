import { CHIP_RULES, hasChip, type ChipId } from "../config/chips";
import { FUSION } from "../config/segments";
import type { SynergyMods } from "../config/weapons";

export function fusionThresholdOf(owned: readonly ChipId[]): number {
  return hasChip(owned, "early_fuse") ? CHIP_RULES.fuseEarly : FUSION.normalThreshold;
}

export function ultRefundOf(owned: readonly ChipId[]): number {
  return hasChip(owned, "ult_refund") ? CHIP_RULES.ultRefund * 100 : 0;
}

export function magnetRadiusOf(base: number, owned: readonly ChipId[]): number {
  return base * (hasChip(owned, "bounty_magnet") ? CHIP_RULES.magnetMul : 1);
}

export function goldMulOf(owned: readonly ChipId[]): number {
  return hasChip(owned, "bounty_magnet") ? CHIP_RULES.goldMul : 1;
}

export function subgunPierceOf(owned: readonly ChipId[]): number {
  return hasChip(owned, "subgun_pierce") ? 1 : 0;
}

export function overclockRateMul(overclockLayers: number, owned: readonly ChipId[]): number {
  if (!hasChip(owned, "overclock_amp")) return 1;
  return 1 + Math.max(0, overclockLayers) * CHIP_RULES.overclockRate;
}

export function appleSurgeRateOf(owned: readonly ChipId[], surgeT: number): number {
  return hasChip(owned, "apple_surge") && surgeT > 0 ? CHIP_RULES.appleSurgeRate : 1;
}

export function applySynergyBoost(mods: SynergyMods, owned: readonly ChipId[]): SynergyMods {
  if (!hasChip(owned, "synergy_boost")) return mods;
  const k = CHIP_RULES.synergyBoost;
  const overload = Math.min(0.36, mods.overload * k);
  const baseCd = mods.overload > 0 ? mods.cdMul * (1 + mods.overload) : mods.cdMul;
  return {
    ...mods,
    dmgMul: 1 + (mods.dmgMul - 1) * k,
    rangeMul: 1 + (mods.rangeMul - 1) * k,
    armor: Math.round(mods.armor * k),
    overload,
    cdMul: baseCd / (1 + overload),
  };
}

export function superconductMul(owned: readonly ChipId[]): number {
  return hasChip(owned, "synergy_boost") ? 1 + 0.25 * CHIP_RULES.synergyBoost : 1.25;
}

export function detonateBonus(owned: readonly ChipId[]): number {
  return hasChip(owned, "synergy_boost") ? 35 * CHIP_RULES.synergyBoost : 35;
}

export function shockVulnMul(shockT: number): number {
  return shockT > 0 ? 1 + CHIP_RULES.shockVuln : 1;
}
