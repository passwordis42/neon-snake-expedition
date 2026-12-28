import { hasTrait } from "../gameplay/superTraits";
import { dist2, TAU } from "../gameplay/math";
import type { Game, Seg } from "./Game";
import { airPose, ESCORT_OFFSET, ESCORT_ROUND } from "./airWing";

const GUARD_PERIOD = 0.5;
const SENTRIES = 3;
const SENTINEL_ORBIT = 49;
const TURQUOISE = 0x52ffda;
const sideGun = parseInt(ESCORT_ROUND.slice(1), 16);

function sentryAngle(g: Game, i: number): number {
  return (g.settings.reduceMotion ? 0 : g.run!.runT * 1.9) + i * TAU / SENTRIES - Math.PI / 2;
}

/** 三架近防机以蛇头为扫描中心。只按战斗时钟结算，空扫不储存射击次数。 */
export function tickCarrierGuard(g: Game, s: Seg, dt: number): void {
  if (!g.run || s.weaponId !== "carrier" || !hasTrait(s.superTrait, "carrier_guard") || s.paralyzed || s.hp <= 0) return;
  const elapsed = (s.guardT ?? 0) + dt;
  const pulses = Math.floor((elapsed + 1e-8) / GUARD_PERIOD);
  s.guardT = Math.max(0, elapsed - pulses * GUARD_PERIOD);
  if (!pulses || !g.bullets.length) return;
  const h = g.run.segs[0];
  const limit = (240 * g.globalRange()) ** 2;
  const distance = (b: Game["bullets"][number]) => dist2(h.x, h.y, b.x, b.y);
  const incoming = g.bullets.filter(b => b.enemy && b.life > 0 && distance(b) <= limit);
  if (!incoming.length) return;
  const targets = incoming.sort((a,b) => distance(a) - distance(b)).slice(0, SENTRIES * pulses);
  for (const [i, b] of targets.entries()) {
    const a = sentryAngle(g, i);
    const x = h.x + Math.cos(a) * SENTINEL_ORBIT, y = h.y + Math.sin(a) * SENTINEL_ORBIT;
    const angle = Math.atan2(b.y - y, b.x - x);
    const length = Math.hypot(b.x - x, b.y - y);
    g.fxs.emit("beam", "over", x, y, { rot: angle, ax: 0, w0: length, h0: 11, h1: 2, color: TURQUOISE, life: 0.18 });
    g.fxs.emit("wbLock", "over", b.x, b.y, { w0: 50, w1: 12, color: TURQUOISE, life: 0.24 });
    g.fxs.emit("star", "over", b.x, b.y, { w0: 30, w1: 9, color: 0xeefffd, life: 0.22 });
  }
  g.bullets = g.bullets.filter(b => !targets.includes(b));
}

function drawSentries(g: Game, s: Seg): void {
  const h = g.run!.segs[0];
  const charge = g.settings.reduceMotion ? 0.7 : (s.guardT ?? 0) / GUARD_PERIOD;
  for (let i = 0; i < SENTRIES; i++) {
    const a = sentryAngle(g, i);
    const x = h.x + Math.cos(a) * SENTINEL_ORBIT, y = h.y + Math.sin(a) * SENTINEL_ORBIT;
    g.fxs.draw("wbPod", "body", x, y, a, 19, 21, 0xaffff2);
    g.fxs.draw("glow", "over", x, y, a, 27, 27, TURQUOISE, 0.25 + charge * 0.48);
    g.fx.moveTo(x,y).arc(h.x,h.y,SENTINEL_ORBIT,a,a+0.14+charge*0.45)
      .stroke({ width: 2.4, color: TURQUOISE, alpha: 0.6 });
  }
}

// 火控挂架朝向与发射时使用的机身投影和瞄准角相同。
function drawEscort(g: Game, s: Seg) {
  const { x, y, aim } = airPose(g, s);
  const dx = Math.cos(aim), dy = Math.sin(aim);
  for (const side of [-1, 1]) {
    const px = x - dy * side * ESCORT_OFFSET, py = y + dx * side * ESCORT_OFFSET;
    g.fxs.draw("wbPod", "body", px, py, aim, 32, 22, 0x84fff6);
    g.fxs.draw("streak", "over", px-dx*10, py-dy*10, aim, 20, 9, sideGun, 0.84, 0.9);
  }
}

function drawOuterRing(g: Game, s: Seg) {
  const blades = s.bladePose;
  if (!blades?.length) return;
  const radius = Math.hypot(blades[0].x - s.x, blades[0].y - s.y);
  for (const blade of blades) {
    const a = blade.ang, heading = a + Math.PI / 2;
    // 环刃偏金白，沿实时碰撞点绘制切线方向的刀锋，和外放的紫色折返刃区分。
    g.fxs.draw("wbSaber", "over", blade.x, blade.y, heading, 44, 47, 0xffed9c, 0.94);
    g.fxs.draw("streak", "under", blade.x, blade.y, heading, 54, 15, 0xffaa2d, 0.8, 0.9);
    if (!g.settings.reduceMotion) {
      const tail = a - 0.43;
      g.fx.moveTo(s.x+Math.cos(tail)*radius, s.y+Math.sin(tail)*radius)
        .arc(s.x, s.y, radius, tail, a).stroke({width: 2.4, color: 0xffca59, alpha: 0.57});
    }
  }
}

export function drawWingBlade(g: Game): void {
  if (!g.run) return;
  for (const s of g.run.segs) {
    if (s.paralyzed || !s.superTrait || s.hp <= 0) continue;
    if (s.weaponId === "carrier") {
      if (hasTrait(s.superTrait, "carrier_guard")) drawSentries(g, s);
      if (hasTrait(s.superTrait, "carrier_escort")) drawEscort(g, s);
    } else if (s.weaponId === "thousand" && hasTrait(s.superTrait, "blade_extra")) drawOuterRing(g, s);
  }
  for (const z of g.zones) {
    if (z.kind !== "thousand") continue;
    const spin = g.settings.reduceMotion ? 0 : (1 - z.t) * 6;
    const fade = Math.min(1, z.t * 4);
    g.fxs.draw("wbRotor", "under", z.x, z.y, spin, z.r*2.1, z.r*2.1, 0xe199ff, fade * 0.85);
    g.fxs.draw("wbRotor", "over", z.x, z.y, -spin, z.r, z.r, 0xffdbff, fade * 0.66);
  }
}

/** 外放刃沿用金属刀片本体，按特性套用不同的刃光、刃尾和折返状态。 */
export function drawWingBladeShot(g: Game, b: Game["bullets"][number]): boolean {
  const { x, y, superTrait: trait } = b;
  const angle = Math.atan2(b.vy,b.vx);
  const fx = g.fxs;
  const time = g.settings.reduceMotion ? 0 : g.run!.runT;
  if (b.src === "carrier") {
    const escort = hasTrait(trait, "carrier_escort") && b.color === ESCORT_ROUND;
    const color = escort ? sideGun : hasTrait(trait, "carrier_chain") ? 0xcb8cff : hasTrait(trait, "carrier_cage") ? 0x74e8ff : 0xffd24f;
    fx.draw("streak", "over", x, y, angle, escort ? 81 : 58, escort ? 15 : 23, color, 0.94, 0.86);
    fx.draw("streak", "over", x, y, angle, 32, 9, 0xffffff, 1, 0.86);
    if (hasTrait(trait, "carrier_chain")) fx.draw("wbVolt", "over", x, y, angle, 52, 25, color, 0.92, 0.82);
    return true;
  }
  if (b.src !== "thousand") return false;
  switch (typeof hasTrait(trait, "string") ? trait : trait?.[0]) {
    case "blade_extra":
      fx.draw("streak", "over", x, y, angle, 67, 20, 0xcd88fc, 0.75, 0.9);
      fx.draw("wbSaber", "over", x, y, angle, 48, 55, 0xf1b9ff, 0.9);
      break;
    case "blade_return":
      fx.draw("wbSaber", "over", x, y, angle, b.ret ? 62 : 43, b.ret ? 72 : 51, b.ret ? 0xffd25f : 0xcc8aff);
      if (b.ret) {
        fx.draw("wbSaber", "over", x-16*Math.cos(angle), y-16*Math.sin(angle), angle, 47, 53, 0xff9144, 0.8);
        fx.draw("streak", "under", x, y, angle, 95, 31, 0xffb54e, 0.83, 0.95);
      }
      break;
    case "blade_frost":
      fx.draw("crystal", "over", x, y, angle, 58, 58, 0x90f8ff, 0.9);
      for (const side of [-1, 1]) {
        const a = angle + side * 0.38;
        fx.draw("shard", "over", x-22*Math.cos(a), y-22*Math.sin(a), a, 30, 12, 0x68ddff, 0.92);
      }
      break;
    case "blade_arc":
      fx.draw("wbVolt", "over", x, y, angle, 79, 55, b.arc ? 0xaecfff : 0xae7dff, b.arc ? 1 : 0.58, 0.74);
      if (b.arc) fx.draw("star", "over", x, y, time * 5, 35, 35, 0xe2f7ff);
      break;
    case "blade_vortex":
      fx.draw("wbRotor", "over", x, y, time * 7, 61, 61, 0xe89fff, 0.88);
      break;
    default: return false;
  }
  return true;
}
