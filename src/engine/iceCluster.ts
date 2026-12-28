import { hasTrait, type TraitSelection } from "../gameplay/superTraits";
import { CLUSTER } from "../config/ultimate";
import { gunCredit } from "../gameplay/damageLedger";
import type { Enemy, Game, Seg } from "./Game";
import { TAU, dist } from "../gameplay/math";

type Zone = Game["zones"][number];
type Shot = Game["bullets"][number];

const ice = 0x71f3ff;
const gold = 0xffdc54;

/** 绝对零度的三束主炮。光束判定仍交给 beam，保证枪口和命中位置一致。 */
export function iceBeams(g: Game, s: Seg, target: Pick<Enemy,"x"|"y"|"r">, range: number, dmg: number, reach: number) {
  const { x, y, aim, superTrait: trait } = s;
  const calm = g.settings.reduceMotion;
  const credit = gunCredit(s);
  const sides = hasTrait(trait, "zero_prism") ? 2 : 1;
  const chillOnce = new Set<number>();
  const mark = hasTrait(trait, "zero_deep") ? dmg * 0.6 : undefined;
  for (let side = -sides; side <= sides; side++) {
    const a = aim + side * 0.24;
    const dx = Math.cos(a), dy = Math.sin(a);
    g.beam(x, y, a, range, 20 * reach, dmg, 1.5, { src: "zero", credit, iceBurst: mark, chillOnce });
    if (hasTrait(trait, "zero_prism")) {
      // 五枚有切面的冰棱排成扇面，外侧两路保留蓝紫色的折射轨迹。
      const outer = Math.abs(side) === 2;
      g.fxs.emit("frostSpear", "body", x + dx * 112, y + dy * 112, {
        w0: 65, w1: 31, h0: 47, h1: 27, life: 0.44, rot: a,
        color: outer ? 0xe5a4ff : 0xffffff, vx: calm ? 0 : dx * 170, vy: calm ? 0 : dy * 170,
      });
      if (outer) g.fxs.emit("beam", "over", x, y, {
        w0: range, h0: 38, h1: 6, ax: 0, rot: a, color: 0x9d71ff, life: 0.44, alpha: 0.76,
      });
    }
    const step = calm || !g.quality.profile.softGlow ? 185 : 96;
    for (let r = 65; r < range; r += step) {
      g.fxs.emit(mark ? "frostFuse" : "crystal", "over", x + dx * r, y + dy * r,
        { w0: mark ? 42 : 30, w1: 4, rot: a, vr: calm ? 0 : side * 3, life: 0.43, color: ice });
    }
  }
  if (hasTrait(trait, "zero_cross")) {
    const a = aim + Math.PI / 2;
    g.beam(target.x - Math.cos(a) * range / 2, target.y - Math.sin(a) * range / 2,
      a, range, 16 * reach, dmg * 0.6, 1.5, { src: "zero", credit, chillOnce });
    g.fxs.emit("star", "over", target.x, target.y, { w0: 146, w1: 70, h0: 218, h1: 102, rot: aim, life: 0.45, color: 0xe7ffff });
    for (let i = 0; i < 4; i++) {
      const axis = aim + i * Math.PI / 2, dx = Math.cos(axis), dy = Math.sin(axis);
      g.fxs.emit("frostPlate", "body", target.x + dx * 47, target.y + dy * 47, {
        w0: 31, h0: 26, w1: 48, h1: 40, rot: axis, life: 0.4, vx: calm ? 0 : dx * 200, vy: calm ? 0 : dy * 200,
      });
    }
  }
  if (hasTrait(trait, "zero_shards")) {
    g.fxs.emit("iceCrack", "body", target.x, target.y, { w0: 54, w1: 140, life: 0.3 });
    for (let i = 0; i < 8; i++) {
      const a = aim + TAU * i / 8;
      // 从目标外沿向外发射，避免八枚碎片同时命中爆心。
      g.spawnBullet(target.x + Math.cos(a) * (target.r + 8), target.y + Math.sin(a) * (target.r + 8), a, {
        src: "zero", credit, superTrait: trait, spd: 510, dmg: dmg * 0.3, r: 6 * reach, color: "#84eeff", alpha: 1, life: 0.46 * g.globalRange(), freeze: 0.6, chill: 1, chillOnce,
      });
    }
  }
  if (hasTrait(trait, "zero_guard")) {
    const r = 150 * reach;
    // 锁定本轮炮口朝向。五块冰甲与判定共用前方半圆，不再画整圈护盾。
    const forwardX = Math.cos(aim), forwardY = Math.sin(aim);
    for (let i = -2; i <= 2; i++) {
      const a = aim + Math.PI * i / 5, dx = Math.cos(a), dy = Math.sin(a);
      g.fxs.emit("frostPlate", "body", x + dx * r * 0.8, y + dy * r * 0.8, {
        w0: r * 0.54, rot: a, life: 0.4, vx: calm ? 0 : dx * 36, vy: calm ? 0 : dy * 36, alpha: 0.78,
      });
    }
    let glints = 0;
    g.bullets = g.bullets.filter(b => {
      if (!b.enemy || dist(b.x, b.y, x, y) > r) return true;
      if ((b.x - x) * forwardX + (b.y - y) * forwardY < -1e-6) return true;
      if (!calm && glints++ < 6) g.fxs.emit("star", "over", b.x, b.y, { w0: 45, w1: 12, color: 0xc6ffff, life: 0.25 });
      return false;
    });
  }
}

/** 只消耗本次冰束的引信，冰爆冻结不向后传递引信。其他武器冻住的敌人不会引爆。 */
export function onIceDeath(g: Game, e: Enemy): void {
  const fuse = e.iceBurst;
  if (!fuse || fuse.left <= 0 || e.freezeT <= 0 || e.boss || e.part) return;
  delete e.iceBurst;
  const r = 112 * g.globalArea(), calm = g.settings.reduceMotion;
  g.fxs.emit("crystal", "under", e.x, e.y, { w0: r, w1: r * 2.2, color: ice, life: 0.38 });
  g.fxs.ring(e.x, e.y, 0x61bcff, calm ? r : 16, r, 0.32, 0.85, true);
  if (!calm && g.quality.profile.softGlow) {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      g.fxs.emit("frostSpear", "body", e.x, e.y, {
        w0: 49, w1: 9, h0: 34, h1: 9, life: 0.32, rot: a, vx: Math.cos(a) * r / 0.32, vy: Math.sin(a) * r / 0.32,
      });
    }
  }
  // 只结算引爆瞬间的敌人。分裂体留给下一次攻击，击杀首领换场后立即停止。
  const enemies = g.enemies;
  for (let i = 0, n = enemies.length; i < n && g.enemies === enemies && i < enemies.length; i++) {
    const other = enemies[i];
    if (other === e || other.dead || other.part || dist(e.x, e.y, other.x, other.y) > r + other.r) continue;
    g.hurtEnemy(other, fuse.damage, { src: "zero", credit: fuse.credit, explosive: true, freeze: 0.75, fromX: e.x, fromY: e.y });
  }
}

/** 延时爆点与落点指示共用同一份坐标。追踪目标只在本轮释放时分配一次。 */
export interface ClusterFx {
  x0: number;
  y0: number;
  duration: number;
  target?: Enemy;
  echo?: boolean;
  outer?: boolean;
}

export function guideCluster(z: Zone) {
  const target = z.clusterFx?.target;
  if (target && !target.dead) {
    z.x = target.x;
    z.y = target.y;
  }
}

export function scatterCluster(g: Game, x: number, y: number, aim: number, dmg: number, reach = 1, trait?: TraitSelection, hitId?: number, credit?: string) {
  const locked = hasTrait(trait, "cluster_swarm") ? new Set<number>() : undefined;
  if (hitId !== undefined) locked?.add(hitId);
  const scatter = (distance: number, delay: number, outer: boolean) => {
    for (let i = 0; i < 5; i++) {
      const a = aim + (outer ? Math.PI / 5 : 0) + i * TAU / 5;
      const target = locked ? g.nearest(x, y, CLUSTER.lock * reach, false, locked) ?? undefined : undefined;
      if (target) locked!.add(target.id);
      const dx = Math.cos(a) * distance * reach, dy = Math.sin(a) * distance * reach;
      const t = delay + i * 0.035 + (target ? 0.13 : 0);
      if (!trait) {
        g.fxs.emit("star", "over", x, y, { vx: dx / t, vy: dy / t, w0: 15, w1: 30, vr: 8, color: gold, life: t });
      }
      g.zones.push({
        x: target?.x ?? x + dx, y: target?.y ?? y + dy, r: CLUSTER.subBlast * reach, t, dps: 0,
        blast: dmg * 0.42, color: "#ffe14a", kind: "cluster", credit, superTrait: trait,
        clusterFx: trait ? { x0: x, y0: y, duration: t, target, outer } : undefined,
      });
    }
  };
  scatter(CLUSTER.inner, 0.19, false);
  if (hasTrait(trait, "cluster_outer")) {
    scatter(CLUSTER.outer, 0.48, true);
    g.fxs.ring(x, y, gold, CLUSTER.inner * reach * 0.86, CLUSTER.inner * reach, 0.34, 0.8);
    g.fxs.ring(x, y, 0xffa22f, (g.settings.reduceMotion ? 0.98 : 0.55) * CLUSTER.outer * reach, CLUSTER.outer * reach, 0.66, 0.85);
  }
  if (hasTrait(trait, "cluster_echo")) {
    g.zones.push({ x, y, r: CLUSTER.blast * reach, t: 0.45, dps: 0, blast: dmg * 0.8, color: "#ffe14a", kind: "cluster", credit,
      superTrait: trait, clusterFx: { x0: x, y0: y, duration: 0.45, echo: true } });
  }
  if (hasTrait(trait, "cluster_fire")) {
    // 主弹才点火，子弹药仍是普通破片。
    const n = g.settings.reduceMotion || !g.quality.profile.softGlow ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      g.fxs.emit("flame4", "body", x + Math.cos(a) * CLUSTER.blast * 0.71 * reach, y + Math.sin(a) * CLUSTER.blast * 0.71 * reach, {
        w0: 65, w1: 20, h0: 106, h1: 35, life: 0.56, rot: a + Math.PI / 2, delay: 0.04,
      });
    }
  }
}

/** 不覆盖原有主弹金属贴图。用不同喷口方向、弹头附件和尾焰分别提示弹种。 */
export function drawClusterShot(g: Game, b: Shot): boolean {
  const trait = b.superTrait;
  if (!trait) return false;
  const a = Math.atan2(b.vy, b.vx);
  const dx = Math.cos(a), dy = Math.sin(a);
  const { x, y } = b;
  const fx = g.fxs;
  const calm = g.settings.reduceMotion;
  if (hasTrait(trait, "zero_shards")) {
    fx.draw("streak", "over", x, y, a, calm ? 32 : 64, 13, ice, 0.9, 1);
    fx.draw("frostSpear", "body", x, y, a, 39, 28, 0xffffff);
    return true;
  }
  const twin = hasTrait(trait, "cluster_twin");
  const tint = hasTrait(trait, "cluster_swarm") ? 0x51ffce : hasTrait(trait, "cluster_fire") ? 0xff8128
    : hasTrait(trait, "cluster_echo") ? 0xd7a9ff : twin && b.color === "#54eefe" ? 0x54eefe : gold;
  const length = calm ? 42 : twin ? 122 : 82;
  const tx = x - dx * 17, ty = y - dy * 17;
  fx.draw("streak", "over", tx, ty, a, length, 26, tint, 0.94, 1);
  fx.draw("streak", "over", tx, ty, a, length * 0.68, 9, 0xfffbdf, 1, 1);
  if (hasTrait(trait, "cluster_fire")) {
    fx.draw("flame5", "body", tx - dx * 24, ty - dy * 24, a - Math.PI / 2, 48, 78, 0xffffff);
  } else if (hasTrait(trait, "cluster_swarm")) {
    for (const side of [-1, 1]) fx.draw("seeker", "body", tx - dy * 14 * side, ty + dx * 14 * side, a, 22, 18, 0xbfffe1);
  }
  if (hasTrait(trait, "cluster_echo")) {
    for (const i of [1, 2]) fx.draw("ring", "over", tx - dx * i * 21, ty - dy * i * 21, a, 15, 26 + i * 10, tint, 0.94);
  } else if (hasTrait(trait, "cluster_outer")) {
    for (const side of [-1, 1]) fx.draw("slash", "over", x, y, a + side * Math.PI / 2, 52, 75, gold, 0.96);
  } else if (twin) {
    for (const side of [-1, 1]) fx.draw("streak", "over", x - dy * side * 9, y + dx * side * 9, a, length * 0.72, 8, tint, 1, 1);
  }
  return true;
}

export function drawIceCluster(g: Game): void {
  const fx = g.fxs;
  const calm = g.settings.reduceMotion;
  for (const e of g.enemies) {
    if (e.dead || !e.iceBurst || e.freezeT <= 0) continue;
    const size = e.r * 3.1 + 22;
    fx.draw("frostFuse", "body", e.x, e.y, calm ? 0 : e.iceBurst.left * 1.9, size, size, 0xffffff);
  }
  for (const z of g.zones) {
    const f = z.clusterFx;
    if (!f) continue;
    const k = Math.max(0, Math.min(1, z.t / f.duration));
    if (f.echo) {
      const r = z.r * (calm ? 1 : 0.22 + 0.78 * k);
      fx.draw("ring", "over", z.x, z.y, 0, 2 * r, 2 * r, 0xcf86ff);
      fx.draw("targetGate", "over", z.x, z.y, Math.PI / 4, 1.65 * z.r, 1.65 * z.r, 0xe6a6ff);
      fx.draw("star", "over", z.x, z.y, 0, 85 - 70 * k, 85 - 70 * k, 0xfffcdf);
      continue;
    }
    const dx = z.x - f.x0, dy = z.y - f.y0;
    const angle = Math.atan2(dy, dx);
    const tint = f.target ? 0x59ffd3 : hasTrait(z.superTrait, "cluster_fire") ? 0xff8d29 : f.outer ? 0xffaf49 : gold;
    const size = f.target ? Math.max(50, f.target.r * 2.7) : z.r * 1.28;
    const marker = f.target ? "targetGate" : "ring";
    fx.draw(marker, "over", z.x, z.y, 0, size, size, tint, f.target ? 1 : 0.55);
    // 锁定弹带有弧形侧向偏移，命中帧的轨迹终点始终等于判定中心。
    const curve = f.target && !calm ? Math.sin(k * Math.PI) * 40 : 0;
    const px = z.x - dx * k - Math.sin(angle) * curve;
    const py = z.y - dy * k + Math.cos(angle) * curve;
    const heading = curve ? Math.atan2(z.y - py, z.x - px) : angle;
    fx.draw("streak", "over", px, py, heading, calm ? 22 : 40, 9, tint, 0.94, 1);
    fx.draw("seeker", "body", px, py, heading, f.target ? 30 : 23, f.target ? 23 : 18, f.target ? 0x77ffcd : 0xffffff);
  }
}
