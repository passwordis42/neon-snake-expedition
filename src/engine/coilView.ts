/** 盘踞的画面：护盾余量、破裂预警、蓄力格、出击方向与破绽倒计时。只用少量描边和现有粒子贴图。 */

import { COIL, STRIKE } from "../config/coil";
import { chargeLevel, shieldUp, strikeReady } from "../gameplay/coil";
import { TAU } from "../gameplay/math";
import { coilReach } from "./coilControl";
import type { Game } from "./Game";

const CYAN = 0x6ff7ff;
const AMBER = 0xffb03c;
const RED = 0xff4460;
const ACID = 0xf5ff3d;

export function drawCoil(g: Game): void {
  if (!g.run) return;
  const c = g.coil;
  const h = g.run.segs[0];
  const d = g.headMark;
  if (c.s.phase === "strike") {
    const k = (1 - Math.cos(Math.PI * c.s.strikeT / c.s.strikeDur)) / 2;
    const full = chargeLevel(c.s.power) === 3;
    const len = 55 + (115 + 150 * c.s.power) * k;
    g.fxs.draw("streak", "over", h.x - Math.cos(c.aim) * len * 0.4, h.y - Math.sin(c.aim) * len * 0.4, c.aim, len, 60 + 40 * c.s.power, full ? ACID : CYAN, 0.95 * k);
    g.fxs.draw("core", "over", h.x + Math.cos(c.aim) * 16, h.y + Math.sin(c.aim) * 16, 0, 40, 40, 0xffffff, 0.8 * k);
    return;
  }
  if (c.s.phase === "broken") {
    const k = c.s.breakT / COIL.breakT;
    const radius=44+(g.settings.reduceMotion?0:(1-k)*16);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      g.strokeArc(d,h.x,h.y,radius,a+.1,a+.88,{width:4,color:AMBER,alpha:k});
    }
    d.circle(h.x,h.y,37).stroke({width:4,color:0x231708,alpha:.8});
    g.strokeArc(d,h.x,h.y,37,-Math.PI/2,-Math.PI/2+TAU*k,{width:4,color:AMBER,alpha:1});
    return;
  }
  if (!shieldUp(c.s)) return;

  const low = c.s.hp < COIL.low;
  const blink = low && Math.sin(g.time * 24) > 0;
  const color = low ? (blink ? 0xffffff : RED) : c.s.hp < 0.6 ? AMBER : CYAN;
  const R = c.r;
  if (g.quality.profile.softGlow) g.fxs.draw("bubble", "over", h.x, h.y, 0, R * 2.3, R * 2.3, low ? RED : CYAN, low ? 0.34 + (blink ? 0.2 : 0) : 0.36);
  d.circle(h.x, h.y, R).stroke({ width: 8, color: 0x05060c, alpha: 0.6 });
  g.strokeArc(d, h.x, h.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, c.s.hp), { width: 6, color, alpha: 1 });
  if (low) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.31 + 0.4;
      const x = (r: number, o: number) => h.x + Math.cos(a + o) * r;
      const y = (r: number, o: number) => h.y + Math.sin(a + o) * r;
      d.moveTo(x(R, 0), y(R, 0)).lineTo(x(R * 0.84, 0.09), y(R * 0.84, 0.09)).lineTo(x(R * 0.74, -0.05), y(R * 0.74, -0.05)).lineTo(x(R * 0.58, 0.07), y(R * 0.58, 0.07));
    }
    d.stroke({ width: 2.6, color: 0xffffff, alpha: 0.9 });
  }
  for (const p of c.pings) {
    const k = Math.max(0, p.t / 0.28);
    g.strokeArc(d, h.x, h.y, R + 5 + (1 - k) * 12, p.a - 0.3, p.a + 0.3, { width: 9 * k + 1, color: 0xffffff, alpha: k });
  }
  if (c.s.phase !== "hold") return;

  const ready = strikeReady(c.s);
  const charge = ready ? c.s.charge : COIL.holdMax * c.s.heldT / COIL.holdTime;
  const level = chargeLevel(charge);
  const flash = level === 3 && Math.sin(g.time * 20) > 0;
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + (i * TAU) / 3 + 0.12;
    const span = TAU / 3 - 0.24;
    const fill = Math.min(1, Math.max(0, charge * 3 - i));
    g.strokeArc(d, h.x, h.y, 35, a0, a0 + span, { width: 8, color: 0x05060c, alpha: 0.78 });
    if (fill > 0.02) g.strokeArc(d, h.x, h.y, 35, a0, a0 + span * fill, { width: 5.5, color: flash ? 0xffffff : ACID, alpha: 1 });
  }

  // 尚未拖出方向时松手只展开，不能让蛇头显示一个会发射的假箭头。
  if (!ready || (g.input.coilBy === "touch" && g.input.touchCoilAngle === null)) return;
  const reach = coilReach(g);
  const cs = Math.cos(c.aim);
  const sn = Math.sin(c.aim);
  const tint = level === 3 ? ACID : level > 0 ? 0xd8ff8a : 0xe8fbff;
  const tip = reach;
  const from = Math.max(0, Math.min(R + 10, tip - 26));
  const w = 9 + level * 3;
  d.moveTo(h.x + cs * from, h.y + sn * from).lineTo(h.x + cs * tip, h.y + sn * tip).stroke({ width: w + 5, color: 0x05060c, alpha: 0.4 });
  // 起点最多退到 tip，保证箭头至少有一个
  for (let r = Math.min(tip, from + ((g.time * 2.4) % 1) * 30); r <= tip; r += 30) {
    const bx = h.x + cs * r;
    const by = h.y + sn * r;
    d.moveTo(bx - cs * w - sn * w, by - sn * w + cs * w).lineTo(bx, by).lineTo(bx - cs * w + sn * w, by - sn * w - cs * w);
  }
  d.stroke({ width: 4, color: tint, alpha: 0.95 });
  const tx = h.x + cs * reach;
  const ty = h.y + sn * reach;
  if (level === 3) d.circle(tx, ty, STRIKE.burst).fill({ color: ACID, alpha: 0.08 }).stroke({ width: 3, color: ACID, alpha: 0.8 });
  else if (reach > R + 30) d.circle(tx, ty, 15).stroke({ width: 3, color: tint, alpha: 0.85 });
}
