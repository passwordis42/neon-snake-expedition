import type { Enemy, Game, Seg } from "./Game";
import { CHIP_RULES, hasChip } from "../config/chips";
import { chipPower } from "../gameplay/chipKit";
import { protocolDmgMul } from "../gameplay/r12";
import { segDist } from "../gameplay/math";
import { tailPower } from "../gameplay/support";
import { striking } from "./coilControl";

// 尾刃独立于可交换的装甲节，末节瘫痪或脱落时仍接在剩余链条的末端。
const LENGTH = 52;
const CUT_PERIOD = 0.34;
const readyAt = new WeakMap<Enemy, number>();
const hitAt = new WeakMap<Seg, number>();

export function bladeTip(segs: readonly Seg[]): { x: number; y: number } {
  const s = segs[segs.length - 1];
  return { x: s.x - Math.cos(s.ang) * LENGTH, y: s.y - Math.sin(s.ang) * LENGTH };
}

export function tickTail(g: Game): void {
  const r = g.run!;
  const s = r.segs[r.segs.length - 1];
  const tip = bladeTip(r.segs);
  const plasma = hasChip(r.chips, "tail_blade");
  const radius = plasma ? CHIP_RULES.tailBladeRadius : 10;
  const boost = g.dashHeld || striking(g);
  const rate = r.overclockT > 0 ? 0.66 : 1;
  const startX = s.x - Math.cos(s.ang) * 14;
  const startY = s.y - Math.sin(s.ang) * 14;
  for (const e of g.enemies) {
    if (e.dead || (readyAt.get(e) ?? 0) > r.runT) continue;
    if (segDist(e.x, e.y, startX, startY, tip.x, tip.y) > e.r + radius) continue;
    readyAt.set(e, r.runT + CUT_PERIOD * rate);
    const ram = boost ? (hasChip(r.chips, "ram_breaker") ? 2.25 : 1.5) : 1;
    const base = 14 + (plasma ? CHIP_RULES.tailBladeDps * CUT_PERIOD : 0);
    const dmg = base * ram * tailPower(r.segs) * protocolDmgMul(g.dmgMul(), g.protocolMods());
    g.hurtEnemy(e, dmg, { src: "tail_blade", fromX: s.x, fromY: s.y });
    if (chipPower(r, "arc_core")) g.chain(e, 0, dmg * 0.44, "tail_blade");
    hitAt.set(s, r.runT);
    g.fxs.sparks((tip.x + e.x) * 0.5, (tip.y + e.y) * 0.5, plasma ? 0xff8dff : 0x77ffef, 6, 128);
  }
}

export function drawTail(g: Game, hue: number): void {
  const r = g.run!;
  const s = r.segs[r.segs.length - 1];
  const hit = r.runT - (hitAt.get(s) ?? -1) < 0.13;
  const plasma = hasChip(r.chips, "tail_blade");
  const color = hit ? 0xffffff : plasma ? 0xf475ff : r.overclockT > 0 ? 0xffdd74 : hue;
  const { x, y } = bladeTip(r.segs);
  const dx = Math.cos(s.ang), dy = Math.sin(s.ang);
  // 反向双月刃和中心装甲，局部坐标以刃尖为原点。
  const plate = (points: number[], fill: number, stroke = 0x09152a, width = 1.6) => {
    for (let i = 0; i < points.length; i += 2) {
      const a = points[i], b = points[i + 1];
      points[i] = x + a * dx - b * dy;
      points[i + 1] = y + a * dy + b * dx;
    }
    g.fx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.fx.lineTo(points[i], points[i + 1]);
    g.fx.closePath().fill({ color: fill }).stroke({ width, color: stroke });
  };
  g.fxs.draw("glow", "under", x + dx * 16, y + dy * 16, s.ang, 64, plasma ? 56 : 35, color, hit ? 1 : 0.56);
  plate([11, 0, 23, -8, 37, -4, 41, 0, 37, 4, 23, 8], 0x374964);
  for (const side of [-1, 1]) {
    const h = (plasma ? 15 : 11) * side;
    plate([0, 0, 14, -side * 3, 29, h, 18, h, 7, h * 0.63], color);
    plate([2, 0, 8, h * 0.5, 25, h * 0.9, 15, h * 0.52], 0xe9ffff, color, 0.6);
  }
  plate([10, 0, 21, -6, 31, 0, 21, 6], 0x0b2231);
  plate([15, 0, 21, -3, 27, 0, 21, 3], 0xffffff, color, 2);
}
