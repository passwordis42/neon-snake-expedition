/** R8：升级去重、连击状态机、部位破甲易伤与章节首刷经济 */

import { CHAPTER_FIRST_SHOP_WAVES, COMBO, PART_BREAK, SHOP_REROLL } from "../config/r8";
import { heatMods } from "./r4";

export { rollLevelDraft, type DraftSeg, type LevelDraftCard } from "./weaponMods";

export interface ComboState {
  n: number;
  t: number;
  max: number;
}

export type HighlightKind = "ram" | "dodge" | "part" | "clear";

export const HIGHLIGHT_COPY: Record<HighlightKind, string> = {
  ram: "连环冲撞",
  dodge: "完美闪避",
  part: "部位破甲",
  clear: "极速清场",
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function uniqueDraftIds(cards: readonly { key: string }[]): boolean {
  return new Set(cards.map(c => c.key)).size === cards.length;
}

export function createComboState(): ComboState {
  return { n: 0, t: 0, max: 0 };
}

export function tickCombo(state: ComboState, dt: number): ComboState {
  const t = Math.max(0, state.t - dt);
  if (t <= 0) return { n: 0, t: 0, max: state.max };
  return { ...state, t };
}

export function bumpCombo(state: ComboState, add = 1): ComboState {
  const n = state.n + add;
  return { n, t: COMBO.window, max: Math.max(state.max, n) };
}

export function comboMagnetMul(n: number): number {
  return n >= COMBO.magnetAt ? COMBO.magnetMul : 1;
}

export function comboGoldMul(n: number): number {
  if (n >= COMBO.goldAt50) return COMBO.goldMul50;
  if (n >= COMBO.goldAt25) return COMBO.goldMul25;
  if (n >= COMBO.goldAt10) return COMBO.goldMul10;
  return 1;
}

export function comboTier(n: number): "cyan" | "gold" | "rose" {
  if (n >= 16) return "rose";
  if (n >= 8) return "gold";
  return "cyan";
}

export function bossPartVulnMul(broken: boolean): number {
  return broken ? PART_BREAK.vulnMul : 1;
}

export function isChapterFirstShop(wave: number): boolean {
  return (CHAPTER_FIRST_SHOP_WAVES as readonly number[]).includes(wave);
}

export function grantChapterFreeRefresh(wave: number, current: number, grantedWave: number): { free: number; grantedWave: number } {
  if (!isChapterFirstShop(wave) || grantedWave === wave) return { free: current, grantedWave };
  return { free: Math.max(current, 1), grantedWave: wave };
}

export function shopRerollCost(heat: number, paidCount: number): number {
  return Math.round((SHOP_REROLL.base + SHOP_REROLL.step * Math.max(0, paidCount)) * heatMods(heat).shopCost);
}

export function shopRerollLabel(free: number, blackMarket: boolean, cost: number): string {
  if (free > 0) return `免费刷新 (${free})`;
  if (blackMarket) return "免费刷新";
  return `刷新商店 ${cost}`;
}

export function partBrokenLabel(broken: boolean): string {
  return broken ? "已破甲" : "完整";
}

export function highlightPitch(kind: HighlightKind, combo: number): number {
  const base = kind === "part" ? 420 : kind === "ram" ? 520 : kind === "dodge" ? 640 : 480;
  return base + Math.min(12, combo) * 18;
}
