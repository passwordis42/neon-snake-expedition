import { APPLE } from "../config/movement";
import { RESTART, type SegKind } from "../config/segments";

export interface HealSeg {
  kind: SegKind;
  hp: number;
  maxHp: number;
  paralyzed: boolean;
}

export function appleHealAmount(chapter: number, heatApple = false): number {
  const base = APPLE.baseHeal + APPLE.chapterBonus * chapter;
  return heatApple ? base * 0.75 : base;
}

function restartRatio(kind: SegKind): number {
  return kind === "ultimate" ? RESTART.ultimate : RESTART.weapon;
}

function applyTo(seg: HealSeg, amount: number, cap: number): number {
  const room = Math.max(0, cap - seg.hp);
  const used = Math.min(room, amount);
  seg.hp += used;
  if ((seg.kind === "weapon" || seg.kind === "ultimate") && seg.paralyzed && seg.hp >= seg.maxHp * restartRatio(seg.kind) - 1e-6) {
    seg.paralyzed = false;
  }
  return amount - used;
}

export function applyAppleHeal(segments: HealSeg[], amount: number): number {
  let left = amount;
  const head = segments[0];
  if (head) left = applyTo(head, left, head.maxHp);

  const paralyzed = segments
    .map((s, i) => ({ s, i }))
    .filter((o) => o.i > 0 && (o.s.kind === "weapon" || o.s.kind === "ultimate") && o.s.paralyzed)
    .sort((a, b) => a.i - b.i);
  for (const { s } of paralyzed) {
    if (left <= 0) break;
    left = applyTo(s, left, s.maxHp * restartRatio(s.kind));
  }

  const woundedWeapons = segments
    .map((s, i) => ({ s, i }))
    .filter((o) => o.i > 0 && (o.s.kind === "weapon" || o.s.kind === "ultimate") && o.s.hp < o.s.maxHp)
    .sort((a, b) => a.i - b.i);
  for (const { s } of woundedWeapons) {
    if (left <= 0) break;
    left = applyTo(s, left, s.maxHp);
  }

  for (let i = 1; i < segments.length && left > 0; i++) {
    if (segments[i].kind === "heavy") left = applyTo(segments[i], left, segments[i].maxHp);
  }
  for (let i = 1; i < segments.length && left > 0; i++) {
    if (segments[i].kind === "normal") left = applyTo(segments[i], left, segments[i].maxHp);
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
