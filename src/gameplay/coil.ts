import { COIL } from "../config/movement";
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
  closeDist = COIL.closeDist,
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
