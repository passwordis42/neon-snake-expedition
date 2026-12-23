/** R7：补给购买预览、首局微引导状态机与快捷键状态机 */

import { SCHOOL_NAME } from "../config/r4";
import { GUIDE_COPY, GUIDE_DURATION, GUIDE_LARGE_COIL_SEGS } from "../config/r7";
import {
  WEAPONS,
  computeSynergy,
  countSchool,
  schoolBond,
  type WeaponId,
  type WeaponSchool,
} from "../config/weapons";

export interface ShopSegLite {
  kind: string;
  weaponId: WeaponId | null;
  weaponLv: number;
}

export interface ShopPreviewBadge {
  kind: "bond" | "synergy";
  label: string;
}

export interface GuideSaveLike {
  coilEver?: boolean;
  guideDone?: boolean;
  stats?: { runs?: number };
}

export type GuidePhase = "idle" | "in" | "hold" | "out" | "done";

export interface GuideState {
  phase: GuidePhase;
  elapsed: number;
  fade: number;
}

export type HotkeyContext =
  | "play"
  | "pause"
  | "shop"
  | "choice"
  | "modal"
  | "settings"
  | "menu"
  | "settle"
  | "wave";

export type HotkeyAction =
  | { type: "none" }
  | { type: "choice"; index: number }
  | { type: "shopReroll" }
  | { type: "shopNext" }
  | { type: "settleRetry" }
  | { type: "closeModal" }
  | { type: "togglePause" }
  | { type: "resume" };

export function cloneShopSegs(segs: ShopSegLite[]): ShopSegLite[] {
  return segs.map((s) => ({ kind: s.kind, weaponId: s.weaponId, weaponLv: s.weaponLv }));
}

export function simulateBuyWeapon(segs: ShopSegLite[], id: WeaponId): { segs: ShopSegLite[]; placedIndex: number; upgraded: boolean } {
  const next = cloneShopSegs(segs);
  const same = next.find((s) => s.weaponId === id && s.weaponLv < 5);
  if (same) {
    same.weaponLv = Math.min(5, same.weaponLv + 1);
    return { segs: next, placedIndex: next.indexOf(same), upgraded: true };
  }
  const idx = next.findIndex((s, i) => i > 0 && s.kind === "normal");
  if (idx >= 0) {
    next[idx] = { kind: "weapon", weaponId: id, weaponLv: 1 };
    return { segs: next, placedIndex: idx, upgraded: false };
  }
  next.push({ kind: "weapon", weaponId: id, weaponLv: 1 });
  return { segs: next, placedIndex: next.length - 1, upgraded: false };
}

export function previewShopPurchase(segs: ShopSegLite[], id: WeaponId): ShopPreviewBadge[] {
  const beforeIds = segs.map((s) => s.weaponId);
  const sim = simulateBuyWeapon(segs, id);
  const afterIds = sim.segs.map((s) => s.weaponId);
  const school: WeaponSchool = WEAPONS[id].school;
  const beforeTier = schoolBond(countSchool(beforeIds, school)).tier;
  const afterTier = schoolBond(countSchool(afterIds, school)).tier;
  const badges: ShopPreviewBadge[] = [];
  if (afterTier > beforeTier && (afterTier === 2 || afterTier === 4 || afterTier === 6)) {
    badges.push({ kind: "bond", label: `触发 ${afterTier}件${SCHOOL_NAME[school]}羁绊` });
  }
  const placed = sim.segs[sim.placedIndex];
  if (placed?.weaponId) {
    const left = sim.segs[sim.placedIndex - 1]?.weaponId || null;
    const right = sim.segs[sim.placedIndex + 1]?.weaponId || null;
    const mods = computeSynergy(sim.placedIndex, placed.weaponId, left, right);
    if (mods.superconduct || mods.detonate || mods.overload > 0) {
      badges.push({ kind: "synergy", label: "+邻接元素共鸣" });
    }
  }
  return badges;
}

export function shopPreviewHtml(badges: ShopPreviewBadge[]): string {
  if (!badges.length) return "";
  return `<div class="shop-preview">${badges.map((b) => `<span class="gold-badge ${b.kind}">${b.label}</span>`).join("")}</div>`;
}

export function shouldShowMicroGuide(save: GuideSaveLike): boolean {
  if (save.coilEver) return false;
  if (save.guideDone) return false;
  return true;
}

export function createGuideState(): GuideState {
  return { phase: "idle", elapsed: 0, fade: 0 };
}

export function startGuide(state: GuideState, save: GuideSaveLike): GuideState {
  if (!shouldShowMicroGuide(save)) return { phase: "done", elapsed: 0, fade: 0 };
  return { phase: "in", elapsed: 0, fade: 0 };
}

export function tickGuide(state: GuideState, dt: number, coiled: boolean): GuideState {
  if (state.phase === "idle" || state.phase === "done") return state;
  const elapsed = state.elapsed + dt;
  if (state.phase === "out" || coiled || elapsed >= GUIDE_DURATION) {
    const fade = Math.max(0, (state.phase === "out" ? state.fade : 1) - dt / 0.35);
    return { phase: fade <= 0 ? "done" : "out", elapsed, fade };
  }
  if (state.phase === "in") {
    const fade = Math.min(1, state.fade + dt / 0.28);
    return { phase: fade >= 1 ? "hold" : "in", elapsed, fade };
  }
  return { ...state, elapsed, fade: 1 };
}

export function guideCopy(coarse: boolean, segCount = 0): string {
  const large = segCount >= GUIDE_LARGE_COIL_SEGS;
  if (coarse) return large ? GUIDE_COPY.mobileLarge : GUIDE_COPY.mobileSmall;
  return large ? GUIDE_COPY.desktopLarge : GUIDE_COPY.desktopSmall;
}

export function resolveHotkey(ctx: HotkeyContext, code: string): HotkeyAction {
  if (code === "Escape") {
    if (ctx === "play") return { type: "togglePause" };
    if (ctx === "pause") return { type: "resume" };
    if (ctx === "settings" || ctx === "modal" || ctx === "settle" || ctx === "choice" || ctx === "shop" || ctx === "wave") {
      return { type: "closeModal" };
    }
    if (ctx === "menu") return { type: "closeModal" };
  }
  if (ctx === "choice" && /^Digit[1-3]$/.test(code)) {
    return { type: "choice", index: Number(code.slice(5)) };
  }
  if (ctx === "shop") {
    if (code === "KeyR") return { type: "shopReroll" };
    if (code === "Enter" || code === "Space") return { type: "shopNext" };
  }
  if (ctx === "settle" && code === "Enter") return { type: "settleRetry" };
  return { type: "none" };
}

export function volumeTier(volume: number): 40 | 85 | 100 {
  if (volume <= 0.55) return 40;
  if (volume <= 0.92) return 85;
  return 100;
}
