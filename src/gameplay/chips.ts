import { COIL } from "../config/movement";
import { CHIP_RULES, hasChip, type ChipId } from "../config/chips";
import { FUSION, RESTART, type SegKind } from "../config/segments";
import type { SynergyMods } from "../config/weapons";

export function coilCooldownOf(owned: readonly ChipId[]): number {
  return COIL.cooldown * (hasChip(owned, "coil_cd") ? CHIP_RULES.coilCdMul : 1);
}

export function coilMinAreaOf(owned: readonly ChipId[]): number {
  return COIL.minArea * (hasChip(owned, "coil_cd") ? CHIP_RULES.coilAreaMul : 1);
}

export function fusionThresholdOf(owned: readonly ChipId[]): number {
  return hasChip(owned, "early_fuse") ? CHIP_RULES.fuseEarly : FUSION.normalThreshold;
}

export function restartRatioOf(kind: SegKind, owned: readonly ChipId[]): number {
  const quick = hasChip(owned, "quick_reboot");
  if (kind === "ultimate") return quick ? CHIP_RULES.rebootUltimate : RESTART.ultimate;
  return quick ? CHIP_RULES.rebootWeapon : RESTART.weapon;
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

export function lastStandRateOf(overloadT: number): number {
  return overloadT > 0 ? CHIP_RULES.lastStandRate : 1;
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
  return shockT > 0 ? 1 + CHIP_RULES.coilShockVuln : 1;
}

export interface ShieldSeg {
  kind: SegKind;
  hp: number;
  shield?: number;
}

export function grantHeavyShields(segs: ShieldSeg[], owned: readonly ChipId[]): void {
  if (!hasChip(owned, "heavy_shield")) return;
  for (const s of segs) {
    if (s.kind === "heavy") s.shield = CHIP_RULES.heavyShield;
  }
}

export function absorbShield(seg: ShieldSeg, dmg: number): number {
  const sh = seg.shield || 0;
  if (sh <= 0) return dmg;
  const used = Math.min(sh, dmg);
  seg.shield = sh - used;
  return dmg - used;
}

export interface NanoSeg {
  kind: SegKind;
  hp: number;
  maxHp: number;
  paralyzed: boolean;
}

export function pickNanobotTarget(segs: NanoSeg[]): NanoSeg | null {
  const list = segs.filter((s) => (s.kind === "weapon" || s.kind === "ultimate") && s.hp < s.maxHp);
  if (!list.length) return null;
  list.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  return list[0];
}

export interface StandSeg {
  kind: SegKind;
  hp: number;
  paralyzed: boolean;
  lastStandUsed?: boolean;
  overloadT?: number;
}

export function tryLastStand(seg: StandSeg, owned: readonly ChipId[]): boolean {
  if (!hasChip(owned, "last_stand")) return false;
  if (seg.kind !== "weapon" && seg.kind !== "ultimate") return false;
  if (seg.lastStandUsed) return false;
  if (seg.hp > 0) return false;
  seg.hp = 1;
  seg.paralyzed = false;
  seg.lastStandUsed = true;
  seg.overloadT = CHIP_RULES.lastStandDur;
  return true;
}

export function tickLastStand(seg: StandSeg, dt: number): boolean {
  if ((seg.overloadT || 0) <= 0) return false;
  seg.overloadT = Math.max(0, (seg.overloadT || 0) - dt);
  if ((seg.overloadT || 0) > 0) return false;
  seg.hp = 0;
  seg.paralyzed = true;
  return true;
}

export function resetLastStandWave(segs: StandSeg[]): void {
  for (const s of segs) s.lastStandUsed = false;
}
