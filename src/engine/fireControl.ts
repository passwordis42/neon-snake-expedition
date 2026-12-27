import { clamp } from "../gameplay/math";
import { wallBetween } from "../gameplay/terrain";
import type { Enemy, Game } from "./Game";

type Point = { x: number; y: number };
export type Sight = { angle: number; focus?: Point; manual: boolean };

/** 只取射线前方的第一个目标。横向容差取决于弹宽和锁定扇角，不会把首发转向身后的近敌。 */
export function firstInSight<T extends Point & { r: number; dead?: boolean }>(
  foes: readonly T[], origin: Point, angle: number, range: number, width: number, slope = 0,
): T | null {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  let nearest: T | null = null, depth = range;
  for (const e of foes) {
    if (e.dead) continue;
    const dx = e.x - origin.x, dy = e.y - origin.y;
    const along = dx * ux + dy * uy;
    if (along <= 0 || along > depth || dx * dx + dy * dy > range * range) continue;
    if (Math.abs(dx * uy - dy * ux) > e.r + width + along * slope) continue;
    nearest = e;
    depth = along;
  }
  return nearest;
}

/** 鼠标给出精确落点。摇杆只给角度，取射线上目标的投影作为会聚距离，绝不改动玩家给出的方向。 */
export function sightFor(g: Game): Sight | null {
  if (g.range || !g.run) return null;
  // 空瞄点让各炮台按各自射程索敌。右杆接管时保留手动弹道。
  if (g.autoAttackEnabled() && !g.input.touchAiming) return null;
  const angle = g.manualAim();
  if (angle === null) return { angle: g.run.heading, manual: false };
  const head = g.run.segs[0], ux = Math.cos(angle), uy = Math.sin(angle);
  let distance = g.manualAimDistance();
  if (distance === null) {
    const target = firstInSight(g.enemies, head, angle, 720, 7);
    distance = target ? (target.x - head.x) * ux + (target.y - head.y) * uy : 260;
  }
  return { angle, manual: true, focus: { x: head.x + ux * distance, y: head.y + uy * distance } };
}

export function gunAngle(origin: Point, sight: Sight): number {
  if (!sight.focus) return sight.angle;
  const dx = sight.focus.x - origin.x, dy = sight.focus.y - origin.y;
  // 当蛇身折返、炮台已越过瞄点时，保持向前射击，避免枪管突然反转。
  return dx * Math.cos(sight.angle) + dy * Math.sin(sight.angle) > 1 ? Math.atan2(dy, dx) : sight.angle;
}

export function impactPoint(origin: Point, sight: Sight | null, aim: number, range: number) {
  const p = sight?.focus;
  const length = p ? Math.min(range, Math.hypot(p.x - origin.x, p.y - origin.y)) : range;
  return { x: origin.x + Math.cos(aim) * length, y: origin.y + Math.sin(aim) * length, r: 0 };
}

export function aimedTarget(g: Game, origin: Point, angle: number, range: number, width: number, slope = 0, sight = false): Enemy | null {
  const e = firstInSight(g.enemies, origin, angle, range, width, slope);
  return e && !(sight && wallBetween(g.terrain, origin.x, origin.y, e.x, e.y)) ? e : null;
}

/** 鼠标准星在屏幕层显示。摇杆和自动锁敌沿用世界坐标中的小型四角标。 */
export function drawSight(g: Game): "mouse" | undefined {
  if (!g.run || g.range || g.state !== "play" || g.phase === "return" || g.phase === "rest" || g.flight.active) return;
  const h = g.run.segs[0], pen = g.headMark;
  const lock = g.autoFocus;
  const manual = sightFor(g);
  const sight = manual ?? (lock && !lock.dead && g.enemies.includes(lock) ? {
    angle: Math.atan2(lock.y - h.y, lock.x - h.x), focus: lock,
  } : null);
  if (!sight) return;
  const mouse = manual && g.input.mouseAim && g.input.touchAim === null;
  // 掠过蛇头中心的瞄准死区时仍保留指针，不改动炮口的默认朝向。
  if (mouse && !sight.focus) return "mouse";
  const ux = Math.cos(sight.angle), uy = Math.sin(sight.angle);
  const scale = clamp(1 / g.zoom, 0.7, 1.65);
  const px = g.world.x + h.x*g.zoom, py = g.world.y + h.y*g.zoom;
  const edge = (p: number, d: number, max: number) => (d > 0 ? max - 18 - p : 18 - p) / (d || 1e-8);
  const limit = Math.min(Math.abs(ux) < 1e-6 ? Infinity : edge(px, ux, g.viewW),
    Math.abs(uy) < 1e-6 ? Infinity : edge(py, uy, g.viewH)) / g.zoom;
  const focus = sight.focus;
  const length = Math.min(limit, focus ? Math.hypot(focus.x - h.x, focus.y - h.y) : 106 * scale);
  const start = h.radius + 21 * scale;
  if (!(length > 0)) return;
  const end = Math.min(length - (mouse ? 38 : 16) * scale, start + 108 * scale);
  for (let d = start; d < end; d += 17 * scale) {
    pen.moveTo(h.x + ux*d, h.y + uy*d).lineTo(h.x + ux*(d+8*scale), h.y + uy*(d+8*scale))
      .stroke({ color: 0x55fcff, width: 1.9 * scale, alpha: 0.8 });
  }
  if (!focus) return;
  if (mouse) return "mouse";
  const x = h.x + ux*length, y = h.y + uy*length;
  for (const side of [-1,1]) for (const top of [-1,1]) {
    const dx = scale * side, dy = scale * top;
    for (const outline of [true,false]) {
      pen.moveTo(x + dx*5,y + dy*11).lineTo(x + dx*9,y + dy*11).lineTo(x + dx*11,y + dy*9).lineTo(x + dx*11,y + dy*5)
        .stroke({ width: (outline ? 4 : 2)*scale, color: outline ? 0x031521 : 0x55fcff, alpha: outline ? 0.72 : 1 });
    }
  }
  pen.circle(x,y,2*scale).fill({ color: 0xffed56 });
}
