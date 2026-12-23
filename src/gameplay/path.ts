import { TRAIL } from "../config/movement";
import type { SegKind } from "../config/segments";
import { angDiff, dist } from "./math";

export interface TrailPoint {
  x: number;
  y: number;
  s: number;
}

export class PathTrail {
  points: TrailPoint[] = [];

  reset(x: number, y: number): void {
    this.points = [{ x, y, s: 0 }];
  }

  push(x: number, y: number): void {
    const last = this.points[this.points.length - 1];
    if (!last) {
      this.reset(x, y);
      return;
    }
    const d = dist(last.x, last.y, x, y);
    if (d < 0.4) {
      last.x = x;
      last.y = y;
      return;
    }
    this.points.push({ x, y, s: last.s + d });
    if (this.points.length > TRAIL.maxPoints) this.points.splice(0, this.points.length - TRAIL.maxPoints);
  }

  shift(dx: number, dy: number): void {
    for (const p of this.points) {
      p.x += dx;
      p.y += dy;
    }
  }

  get length(): number {
    return this.points.length ? this.points[this.points.length - 1].s : 0;
  }

  sampleBehind(distance: number): { x: number; y: number; ang: number } {
    const pts = this.points;
    if (!pts.length) return { x: 0, y: 0, ang: 0 };
    const head = pts[pts.length - 1];
    const target = head.s - distance;
    if (target <= pts[0].s) {
      const a = pts[0];
      const b = pts[Math.min(1, pts.length - 1)];
      return { x: a.x, y: a.y, ang: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s < target) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(1, lo);
    const a = pts[i - 1];
    const b = pts[i];
    const span = b.s - a.s || 1;
    const t = (target - a.s) / span;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      ang: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }
}

export function gapFor(kind: SegKind, index: number): number {
  if (index === 1) return TRAIL.firstGap;
  if (kind === "ultimate") return TRAIL.ultimateGap;
  return TRAIL.bodyGap;
}

export function followOffsets(kinds: SegKind[]): number[] {
  const offs = [0];
  let acc = 0;
  for (let i = 1; i < kinds.length; i++) {
    acc += gapFor(kinds[i], i);
    offs.push(acc);
  }
  return offs;
}

export function sampleBody(
  trail: PathTrail,
  kinds: SegKind[],
): { x: number; y: number; ang: number }[] {
  const offs = followOffsets(kinds);
  const posed = offs.map((d) => trail.sampleBehind(d));
  if (posed.length <= 15) return posed;
  for (let i = 1; i < posed.length; i++) {
    const prev = posed[i - 1];
    const cur = posed[i];
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const gap = Math.hypot(dx, dy) || 1;
    const want = offs[i] - offs[i - 1];
    if (gap > want * 1.35) {
      cur.x = prev.x + (dx / gap) * want;
      cur.y = prev.y + (dy / gap) * want;
    }
    const blend = 0.38;
    cur.ang = prev.ang + angDiff(prev.ang, cur.ang) * blend;
  }
  return posed;
}
