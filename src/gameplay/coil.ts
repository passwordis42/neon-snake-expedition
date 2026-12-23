import { ARENA, COIL } from "../config/movement";
import { SMALL_COIL } from "../config/r15";
import { dist, pointInPoly, polygonArea } from "./math";

export interface CoilHit {
  start: number;
  end: number;
  loop: { x: number; y: number }[];
  area: number;
  segsInLoop: number;
}

export function coilPreview(
  body: { x: number; y: number }[],
  minSegments = COIL.minSegments,
  previewDist = COIL.previewDist,
): { x: number; y: number; dist: number } | null {
  const n = body.length;
  if (n < minSegments + 1) return null;
  let best: { x: number; y: number; dist: number } | null = null;
  for (let i = 0; i < n; i++) {
    for (let j = i + minSegments; j < n; j++) {
      const d = dist(body[i].x, body[i].y, body[j].x, body[j].y);
      if (d > previewDist) continue;
      if (!best || d < best.dist) best = { x: (body[i].x + body[j].x) / 2, y: (body[i].y + body[j].y) / 2, dist: d };
    }
  }
  return best;
}

export function detectCoil(
  body: { x: number; y: number }[],
  minSegments = COIL.minSegments,
  minArea: number = COIL.minArea,
  closeDist: number = COIL.closeDist,
): CoilHit | null {
  const n = body.length;
  if (n < minSegments + 1) return null;
  let best: CoilHit | null = null;
  for (let i = 0; i < n; i++) {
    for (let j = i + minSegments; j < n; j++) {
      if (dist(body[i].x, body[i].y, body[j].x, body[j].y) > closeDist) continue;
      const loop = body.slice(i, j + 1);
      const area = polygonArea(loop);
      if (area < minArea) continue;
      const segsInLoop = j - i;
      if (!best || area > best.area) best = { start: i, end: j, loop, area, segsInLoop };
    }
  }
  return best;
}

export function coilDamage(segsInLoop: number): number {
  return COIL.baseDamage + COIL.damagePerSeg * segsInLoop;
}

export function shouldExecute(hp: number, maxHp: number, isBoss: boolean): boolean {
  if (isBoss) return false;
  return maxHp > 0 && hp / maxHp < COIL.executeHpRatio;
}

export function insideCoil(x: number, y: number, hit: CoilHit): boolean {
  return pointInPoly(x, y, hit.loop);
}

/** 盘绕判定使用蛇身真实采样点，禁止再次按竞技场边界 clamp，避免贴墙闭合被裁切。 */
export function coilBodySnapshot(body: { x: number; y: number }[]): { x: number; y: number }[] {
  return body.map((p) => ({ x: p.x, y: p.y }));
}

export function detectCoilFromBody(
  body: { x: number; y: number }[],
  minSegments = COIL.minSegments,
  minArea: number = COIL.minArea,
  closeDist: number = COIL.closeDist,
): CoilHit | null {
  return detectCoil(coilBodySnapshot(body), minSegments, minArea, closeDist);
}

export function canTriggerCoil(coilCd: number, hit: CoilHit | null): boolean {
  return coilCd <= 0 && hit !== null;
}

export function detectSmallCoil(
  body: { x: number; y: number }[],
  minSegments = SMALL_COIL.minIndexGap,
  minArea: number = SMALL_COIL.minArea,
  closeDist = SMALL_COIL.closeDist,
): CoilHit | null {
  return detectCoil(body, minSegments, minArea, closeDist);
}

export function projectTrail(
  trail: { x: number; y: number }[],
  samples: number = SMALL_COIL.samples,
  maxLen: number = SMALL_COIL.maxTrail,
): { x: number; y: number }[] {
  if (!trail.length) return [];
  const out: { x: number; y: number }[] = [{ x: trail[trail.length - 1].x, y: trail[trail.length - 1].y }];
  let acc = 0;
  for (let i = trail.length - 2; i >= 0 && out.length < samples; i--) {
    const a = trail[i + 1];
    const b = trail[i];
    const d = dist(a.x, a.y, b.x, b.y);
    if (d < 0.01) continue;
    acc += d;
    if (acc > maxLen) break;
    out.push({ x: b.x, y: b.y });
  }
  return out;
}

export interface CoilReadiness {
  ready: boolean;
  kind: "large" | "small" | "none";
  reason: string;
  gap: number;
  area: number;
  segs: number;
}

export function diagnoseCoil(
  body: { x: number; y: number }[],
  coilCd: number,
  minArea: number = COIL.minArea,
): CoilReadiness {
  if (coilCd > 0) {
    return { ready: false, kind: "none", reason: coilCd.toFixed(1) + "s", gap: 0, area: 0, segs: body.length };
  }
  const large = detectCoilFromBody(body, COIL.minSegments, minArea, COIL.closeDist);
  if (large) return { ready: true, kind: "large", reason: "就绪", gap: 0, area: large.area, segs: body.length };
  const preview = coilPreview(body);
  const n = body.length;
  let bestGap = Infinity;
  let bestArea = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + COIL.minSegments; j < n; j++) {
      const d = dist(body[i].x, body[i].y, body[j].x, body[j].y);
      if (d < bestGap) {
        bestGap = d;
        bestArea = polygonArea(body.slice(i, j + 1));
      }
    }
  }
  if (n < COIL.minSegments + 1) {
    return { ready: false, kind: "none", reason: "蛇身不足，先绕小环", gap: bestGap, area: bestArea, segs: n };
  }
  if (bestGap > COIL.closeDist) {
    return { ready: false, kind: "none", reason: "靠近尾迹", gap: bestGap, area: bestArea, segs: n };
  }
  if (bestArea < minArea) {
    return { ready: false, kind: "none", reason: "再绕大一点", gap: bestGap, area: bestArea, segs: n };
  }
  void preview;
  return { ready: false, kind: "none", reason: "再绕大一点", gap: bestGap, area: bestArea, segs: n };
}

export function coilLoopClippedByArena(loop: { x: number; y: number }[], inset = 0): boolean {
  const minX = ARENA.margin + inset;
  const minY = ARENA.margin + inset;
  const maxX = ARENA.width - ARENA.margin - inset;
  const maxY = ARENA.height - ARENA.margin - inset;
  return loop.some((p) => p.x < minX || p.y < minY || p.x > maxX || p.y > maxY);
}
