/** R9：Combo 经济角标、暂停放弃确认、技能就绪沿与结算构筑速览 */

import { ABANDON_CONFIRM, COMBO_GOLD, SKILL_READY } from "../config/r9";
import { SCHOOL_NAME } from "../config/r4";
import { CHIPS, type ChipId } from "../config/chips";
import { SNAKES, type SnakeId } from "../config/snakes";
import { WEAPON_SCHOOLS, countSchool, schoolBond, type WeaponId } from "../config/weapons";
import { comboGoldMul } from "./r8";

export function comboGoldBonusPct(n: number): number {
  if (n >= COMBO_GOLD.t50) return 15;
  if (n >= COMBO_GOLD.t25) return 10;
  if (n >= COMBO_GOLD.t10) return 5;
  return 0;
}

export function comboGoldLabel(n: number): string {
  const pct = comboGoldBonusPct(n);
  return pct > 0 ? `+${pct}% 金币` : "";
}

export function comboGoldTier(n: number): 0 | 10 | 25 | 50 {
  if (n >= COMBO_GOLD.t50) return 50;
  if (n >= COMBO_GOLD.t25) return 25;
  if (n >= COMBO_GOLD.t10) return 10;
  return 0;
}

export function comboGoldMulR9(n: number): number {
  return comboGoldMul(n);
}

export interface AbandonConfirmState {
  armed: boolean;
  t: number;
}

export function createAbandonConfirm(): AbandonConfirmState {
  return { armed: false, t: 0 };
}

export function armAbandonConfirm(state: AbandonConfirmState): AbandonConfirmState {
  if (state.armed) return { armed: true, t: ABANDON_CONFIRM.resetSec };
  return { armed: true, t: ABANDON_CONFIRM.resetSec };
}

export function clickAbandon(state: AbandonConfirmState): { state: AbandonConfirmState; abandon: boolean } {
  if (state.armed) return { state: createAbandonConfirm(), abandon: true };
  return { state: armAbandonConfirm(state), abandon: false };
}

export function tickAbandonConfirm(state: AbandonConfirmState, dt: number): AbandonConfirmState {
  if (!state.armed) return state;
  const t = state.t - dt;
  if (t <= 0) return createAbandonConfirm();
  return { ...state, t };
}

export function resetAbandonConfirm(): AbandonConfirmState {
  return createAbandonConfirm();
}

export function abandonButtonLabel(armed: boolean): string {
  return armed ? ABANDON_CONFIRM.armedLabel : ABANDON_CONFIRM.idleLabel;
}

export interface SkillReadyFlags {
  q: boolean;
  e: boolean;
  ult: boolean;
  dash: boolean;
}

export function skillReadyFlags(input: { qCd: number; eCd: number; ult: number; energy: number; energyMax: number; dashLocked: boolean }): SkillReadyFlags {
  return {
    q: input.qCd <= 0,
    e: input.eCd <= 0,
    ult: input.ult >= 100,
    dash: input.energy >= input.energyMax - 1e-6 && !input.dashLocked,
  };
}

export function newlyReadySkills(prev: SkillReadyFlags, next: SkillReadyFlags): (keyof SkillReadyFlags)[] {
  return (Object.keys(next) as (keyof SkillReadyFlags)[]).filter((k) => next[k] && !prev[k]);
}

export function skillReadyPulseSec(): number {
  return SKILL_READY.pulseSec;
}

export interface SettleBuildInput {
  char: SnakeId;
  weaponIds: (WeaponId | null)[];
  chips: ChipId[];
  maxCombo: number;
  partsBroken: number;
}

export function settleBondBadges(weaponIds: (WeaponId | null)[]): { school: string; label: string }[] {
  const out: { school: string; label: string }[] = [];
  for (const school of WEAPON_SCHOOLS) {
    const n = countSchool(weaponIds, school);
    const bond = schoolBond(n);
    if (!bond.tier) continue;
    out.push({ school, label: `${SCHOOL_NAME[school]} ${bond.tier}` });
  }
  return out;
}

export function settleBuildSummary(input: SettleBuildInput): {
  snakeName: string;
  bonds: { school: string; label: string }[];
  chipCount: number;
  chipNames: string[];
  maxCombo: number;
  partsBroken: number;
} {
  return {
    snakeName: SNAKES[input.char].name,
    bonds: settleBondBadges(input.weaponIds),
    chipCount: input.chips.length,
    chipNames: input.chips.map((id) => CHIPS[id].name),
    maxCombo: input.maxCombo,
    partsBroken: input.partsBroken,
  };
}

export function applyEmpSurviveHeal<T extends { hp: number; maxHp: number }>(segs: T[], ratio = 0.15): T[] {
  for (const s of segs) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * ratio);
  return segs;
}
