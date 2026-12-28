import { ARENA } from "../config/movement";
import { BARREL } from "../config/terrain";
import type { Game } from "../engine/Game";
import { caveAt } from "./caves";
import { dist2, TAU } from "./math";
import { wallAt } from "./terrain";

type Scene = Pick<Game, "cam" | "viewW" | "viewH" | "zoom" | "terrain" | "spawnRng"> & {
  run: { segs: readonly { x: number; y: number; radius: number }[] } | null;
  enemies: readonly { x: number; y: number; r: number; dead: boolean }[];
};
type Point = { x: number; y: number };

/** 将入场方向投到实际镜头外。只检查最终落点，找不到安全空地时留待下次补位。 */
export function perimeterSpawn(g: Scene, radius: number, preferred?: Point): (Point & { telegraph: boolean }) | null {
  const segs = g.run?.segs;
  if (!segs?.length || !(g.zoom > 0 && g.viewW > 0 && g.viewH > 0)) return null;
  const head = segs[0];
  const hw = g.viewW / (2 * g.zoom), hh = g.viewH / (2 * g.zoom);
  const inset = Math.max(60, ARENA.margin + radius + 6);
  const maxX = ARENA.width - inset, maxY = ARENA.height - inset;
  const left = g.cam.x - hw, right = g.cam.x + hw, top = g.cam.y - hh, bottom = g.cam.y + hh;
  // 全图可见或剩余屏外窄到放不下完整敌人时，只能从地图远端预警入场。
  const telegraph = Math.max(left - inset, maxX - right, top - inset, maxY - bottom) < radius + 12;
  const angle = preferred ? Math.atan2(preferred.y - head.y, preferred.x - head.x) : g.spawnRng() * TAU;
  const minHead = radius + head.radius + (telegraph ? 640 : 320);
  const bodyGap = radius + (telegraph ? 220 : 110);
  let best: Point | null = null;
  let cost = Infinity;
  // 屏幕外多留一点距离给镜头移动。贴墙或地形封住第一圈时，逐圈向外错开半格重试。
  for (let layer = 0; layer < 5; layer++) {
    const extra = layer * 96;
    const buffer = radius + 36 / g.zoom + extra;
    const x0 = Math.max(inset, left - buffer), x1 = Math.min(maxX, right + buffer);
    const y0 = Math.max(inset, top - buffer), y1 = Math.min(maxY, bottom + buffer);
    // 角落只剩约四分之一圈可用。前两圈都被占满时，加密外圈采样，避免越过仍能容纳一只怪的空隙。
    const directions = layer < 2 ? 24 : 48;
    for (let i = 0; i < directions; i++) {
      // 编队先试原方向，再向左右展开。散兵换边重试，避免贴墙时全挤到同一角。
      const offset = preferred ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : i * 7;
      const a = angle + (offset + layer * .5) * TAU / directions;
      const dx = Math.cos(a), dy = Math.sin(a);
      const tx = Math.abs(dx) < 1e-8 ? Infinity : ((dx > 0 ? x1 : x0) - head.x) / dx;
      const ty = Math.abs(dy) < 1e-8 ? Infinity : ((dy > 0 ? y1 : y0) - head.y) / dy;
      const d = Math.max(minHead + extra, Math.min(tx, ty));
      // 超宽屏优先从短边附近进入，避免远在几千像素外的敌人占住名额。
      const score = Math.max(0, d - 720) + i * (preferred ? 90 : 22);
      if (score >= cost) continue;
      const x = head.x + dx * d, y = head.y + dy * d;
      if (x < inset || x > maxX || y < inset || y > maxY) continue;
      if (!telegraph && Math.max(left - x, x - right, top - y, y - bottom) < radius + 12) continue;
      if (segs.some(s => dist2(x,y,s.x,s.y) < (bodyGap + s.radius) ** 2)) continue;
      if (g.enemies.some(e => !e.dead && dist2(x,y,e.x,e.y) < (radius + e.r + 5) ** 2)) continue;
      if (wallAt(g.terrain, x, y, radius + 6) || caveAt(g.terrain, x, y)) continue;
      if (g.terrain.barrels.some(b => !b.dead && dist2(x,y,b.x,b.y) < (radius + BARREL.r + 6) ** 2)) continue;
      best = { x, y };
      cost = score;
      if (d <= 720) break;
    }
    if (best || telegraph) break;
  }
  return best && { ...best, telegraph };
}
