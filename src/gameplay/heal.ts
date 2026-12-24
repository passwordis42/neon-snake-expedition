import { APPLE } from "../config/movement";
import { RESTART, type SegKind } from "../config/segments";

export interface HealSeg {
  kind: SegKind;
  hp: number;
  maxHp: number;
  paralyzed: boolean;
}

export function appleHealAmount(chapter: number, heatApple: boolean | number = false): number {
  const base = APPLE.baseHeal + APPLE.chapterBonus * chapter;
  const wither = heatApple === true || (typeof heatApple === "number" && heatApple >= 3);
  return wither ? base * 0.85 : base;
}

export interface RestartRatios {
  weapon: number;
  ultimate: number;
}

function restartRatio(kind: SegKind, ratios?: RestartRatios): number {
  if (ratios) return kind === "ultimate" ? ratios.ultimate : ratios.weapon;
  return kind === "ultimate" ? RESTART.ultimate : RESTART.weapon;
}

/** 苹果、场景修复站和事件修理都可以让离线装备重新启动。 */
export function restartIfRepaired(seg: HealSeg, ratios?: RestartRatios) {
  if ((seg.kind === "weapon" || seg.kind === "ultimate" || seg.kind === "support") && seg.paralyzed && seg.hp >= seg.maxHp * restartRatio(seg.kind, ratios) - 1e-6) {
    seg.paralyzed = false;
  }
}

function applyTo(seg: HealSeg, amount: number, cap: number, ratios?: RestartRatios): number {
  const room = Math.max(0, cap - seg.hp);
  const used = Math.min(room, amount);
  seg.hp += used;
  restartIfRepaired(seg, ratios);
  return amount - used;
}

export function applyAppleHeal(segments: HealSeg[], amount: number, ratios?: RestartRatios): number {
  let left = amount;
  const head = segments[0];
  if (head) left = applyTo(head, left, head.maxHp, ratios);

  const paralyzed = segments
    .map((s, i) => ({ s, i }))
    .filter((o) => o.i > 0 && (o.s.kind === "weapon" || o.s.kind === "ultimate" || o.s.kind === "support") && o.s.paralyzed)
    .sort((a, b) => a.i - b.i);
  for (const { s } of paralyzed) {
    if (left <= 0) break;
    left = applyTo(s, left, s.maxHp * restartRatio(s.kind, ratios), ratios);
  }

  const woundedWeapons = segments
    .map((s, i) => ({ s, i }))
    .filter((o) => o.i > 0 && (o.s.kind === "weapon" || o.s.kind === "ultimate" || o.s.kind === "support") && o.s.hp < o.s.maxHp)
    .sort((a, b) => a.i - b.i);
  for (const { s } of woundedWeapons) {
    if (left <= 0) break;
    left = applyTo(s, left, s.maxHp, ratios);
  }

  for (let i = 1; i < segments.length && left > 0; i++) {
    if (segments[i].kind === "heavy") left = applyTo(segments[i], left, segments[i].maxHp, ratios);
  }
  for (let i = 1; i < segments.length && left > 0; i++) {
    if (segments[i].kind === "normal") left = applyTo(segments[i], left, segments[i].maxHp, ratios);
  }
  return left;
}

export function missingHp(segments: HealSeg[]): number {
  return segments.reduce((a, s) => a + Math.max(0, s.maxHp - s.hp), 0);
}

export function repairAll(segments: HealSeg[]): void {
  for (const s of segments) {
    s.hp = s.maxHp;
    s.paralyzed = false;
  }
}
