import { WEAPONS, type WeaponId } from "../config/weapons";
import { feelOf } from "../config/juice";
import { dist, TAU } from "../gameplay/math";
import type { Enemy, Game, Seg } from "./Game";

/** 两种毒环共享侵蚀。只有超级武器感染的目标能在死亡时留下毒雾。 */
export function toxicRing(g: Game, s: Seg, radius: number, dmg: number, src: "shockwave" | "plague", knock: number): void {
  const superRing = src === "plague";
  const trait = superRing ? s.superTrait : undefined;
  g.shockwaveFx(s.x, s.y, radius, feelOf("plague"), true);
  for (let i = 0; i < (superRing ? 12 : 6); i++) {
    const a = TAU * i / (superRing ? 12 : 6);
    g.fxs.emit("bubble", "over", s.x, s.y, {
      vx: Math.cos(a) * radius * 2, vy: Math.sin(a) * radius * 2,
      w0: 9, w1: superRing ? 30 : 15, life: 0.48, color: 0xb6ff62,
    });
  }
  let hits = 0;
  for (const e of g.enemies) {
    if (e.dead || dist(e.x, e.y, s.x, s.y) > radius + e.r) continue;
    hits++;
    if (superRing || e.infection?.src !== "plague") {
      const reinfected = trait === "plague_stack" && e.infection && e.infection.t > 0;
      e.infection = { src, t: 3, dps: dmg * (reinfected ? 1 : superRing ? 0.5 : 0.22) };
    }
    g.hurtEnemy(e, dmg, { src, fromX: s.x, fromY: s.y, slow: trait === "plague_slow" ? 2 : 0 });
    g.knockEnemy(e, Math.atan2(e.y - s.y, e.x - s.x), knock);
  }
  if (trait === "plague_cloud") {
    g.zones.push({ kind: "plague", x: s.x, y: s.y, t: 2, r: radius * 0.55, dps: dmg * 0.35, color: "#b6ff62" });
  }
  if (g.run && trait === "plague_charge" && hits >= 3) {
    g.run.ult = Math.min(100, g.run.ult + 6);
    g.fxs.ring(s.x, s.y, 0xffd460, radius, 10, 0.45);
  }
  if (g.run && trait === "plague_shield" && hits) {
    const h = g.run.segs[0];
    const max = h.shieldMax ?? 0;
    h.shield = Math.min(max, (h.shield ?? 0) + max * Math.min(hits, 4) * 0.02);
    g.fxs.ring(h.x, h.y, 0x66eeff, 72, 20, 0.35);
  }
}

/** 所有子弹药都是延时爆点，不会再次生成子弹药。 */
export function scatterCluster(g: Game, x: number, y: number, aim: number, dmg: number, reach = 1, trait?: string): void {
  const scatter = (count: number, distance: number, delay: number, offset = 0) => {
    for (let i = 0; i < count; i++) {
      const a = aim + offset + (i / count) * TAU;
      const dx = Math.cos(a) * distance * reach;
      const dy = Math.sin(a) * distance * reach;
      const t = delay + i * 0.035;
      g.fxs.emit("star", "over", x, y, { vx: dx / t, vy: dy / t, w0: 15, w1: 30, vr: 8, color: 0xffdb52, life: t });
      g.zones.push({ x: x + dx, y: y + dy, r: 64 * reach, t, dps: 0, blast: dmg * 0.42, color: "#ffe14a", kind: "cluster" });
    }
  };
  scatter(trait === "cluster_swarm" ? 8 : 5, 84, 0.19);
  if (trait === "cluster_outer") scatter(5, 165, 0.48, Math.PI / 5);
  if (trait === "cluster_echo") {
    g.zones.push({ x, y, r: 110 * reach, t: 0.45, dps: 0, blast: dmg * 0.8, color: "#ffe14a", kind: "cluster" });
  }
}

function iceBeams(g: Game, s: Seg, target: Enemy, range: number, dmg: number, reach: number) {
  const { x, y, aim, superTrait: trait } = s;
  const sides = trait === "zero_prism" ? 2 : 1;
  for (let side = -sides; side <= sides; side++) {
    const a = aim + side * 0.24;
    g.beam(x, y, a, range, 20 * reach, dmg, trait === "zero_deep" ? 2.4 : 1.5, { src: "zero" });
    for (let r = 65; r < range; r += 96) {
      g.fxs.emit("crystal", "over", x + Math.cos(a) * r, y + Math.sin(a) * r,
        { w0: 30, w1: 4, rot: a, vr: side * 3, life: 0.43, color: 0x79ecff });
    }
  }
  if (trait === "zero_cross") {
    const a = aim + Math.PI / 2;
    g.beam(target.x - Math.cos(a) * range / 2, target.y - Math.sin(a) * range / 2,
      a, range, 16 * reach, dmg * 0.6, 1.5, { src: "zero" });
  } else if (trait === "zero_shards") {
    for (let i = 0; i < 8; i++) {
      const a = aim + TAU * i / 8;
      // 从目标外沿向外发射，避免八枚碎片同时命中爆心。
      g.spawnBullet(target.x + Math.cos(a) * (target.r + 8), target.y + Math.sin(a) * (target.r + 8), a, {
        src: "zero", spd: 510, dmg: dmg * 0.3, r: 6, color: "#84eeff", alpha: 1, life: 0.46 * reach, freeze: 0.6,
      });
    }
  } else if (trait === "zero_guard") {
    const r = 150 * reach;
    g.fxs.ring(x, y, 0x89eeff, 12, r, 0.32);
    g.bullets = g.bullets.filter(b => !b.enemy || dist(b.x, b.y, x, y) > r);
  }
}

function starBeam(g: Game, s: Seg, target: Enemy, range: number, dmg: number, reach: number) {
  const { x, y, aim, superTrait: trait } = s;
  g.fxs.ring(target.x, target.y, 0xff82ed, 120 * reach, 12, 0.24);
  for (const sign of [-1, 1]) {
    const dx = x - Math.sin(aim) * sign * 32;
    const dy = y + Math.cos(aim) * sign * 32;
    if (trait === "star_parallel") g.beam(dx, dy, aim, range, 12 * reach, dmg * 0.35, 0, { src: "starbreaker" });
    else g.fxs.beam(dx, dy, aim, range, 5, 0xbf71ff, 0.34);
  }
  g.beam(x, y, aim, range, 27 * reach, dmg, 0, { src: "starbreaker" });
  g.explode(target.x, target.y, 118 * reach, dmg * 0.35, "starbreaker");
  if (trait === "star_remnant") {
    g.zones.push({ kind: "starbreaker", x: target.x, y: target.y, r: 118 * reach, t: 2, dps: dmg * 0.35, color: "#e89dff" });
  } else if (trait === "star_pull") {
    const radius = 260 * reach;
    g.fxs.ring(target.x, target.y, 0xc878ff, radius, 10, 0.45);
    for (const e of g.enemies) {
      const d = dist(e.x, e.y, target.x, target.y);
      if (e.dead || e.boss || d > radius) continue;
      // 坍缩替代光柱和爆炸的向外击退，近处敌人也必须朝爆心运动。
      e.kx = e.ky = 0;
      if (d > 0) g.knockEnemy(e, Math.atan2(target.y - e.y, target.x - e.x), Math.min(900, d * 7));
    }
  } else if (trait === "star_mark" && !target.dead) {
    target.vulnT = Math.max(1.5, target.vulnT);
    g.fxs.ring(target.x, target.y, 0xff5da2, 70, target.r, 0.4);
  } else if (trait === "star_satellite") {
    const exclude = new Set([target.id]);
    for (let i = 0; i < 2; i++) {
      const other = g.nearest(target.x, target.y, 310 * reach, false, exclude);
      if (!other) break;
      exclude.add(other.id);
      g.fxs.bolt(target.x, target.y, other.x, other.y, 0xff82ed, 3);
      g.explode(other.x, other.y, 86 * reach, dmg * 0.4, "starbreaker");
    }
  }
}

/** 合体炮台走独立发射逻辑。伤害倍率、冷却、停火状态仍由 Game 和普通武器统一计算。 */
export function fireSuper(g: Game, s: Seg, id: WeaponId, target: Enemy, range: number, dmg: number): boolean {
  const { x, y, aim, superTrait: trait } = s;
  const reach = g.globalRange();
  const shot = { src: id, dmg, color: WEAPONS[id].color, alpha: 1, superTrait: trait };
  switch (id) {
    case "stormgun":
      for (const side of trait === "storm_triple" ? [-1, 0, 1] : [-1, 1]) {
        const dx = -Math.sin(aim) * side * 7;
        const dy = Math.cos(aim) * side * 7;
        g.spawnBullet(x + dx, y + dy, aim, {
          ...shot, spd: 800, r: 6, life: range / 800, pierce: 1, arc: trait === "storm_chain" ? 4 : 2,
          bounce: trait === "storm_bounce" ? 1 : 0, split: trait === "storm_split" ? 2 : 0,
        });
      }
      return true;
    case "dragon": {
      const fireball = {
        ...shot, spd: 410, life: range / 410, r: 12, flame: true, aoe: 48 * reach,
        homing: trait === "dragon_seek", burn: trait === "dragon_burn" ? 3 : 0,
      };
      const n = trait === "dragon_fan" ? 9 : 6;
      for (let i = 0; i < n; i++) g.spawnBullet(x, y, aim + (i - (n - 1) / 2) * 0.125, fireball);
      if (trait === "dragon_back") {
        for (const side of [-1, 0, 1]) g.spawnBullet(x, y, aim + Math.PI + side * 0.18, fireball);
      }
      return true;
    }
    case "zero":
      iceBeams(g, s, target, range, dmg, reach);
      return true;
    case "cluster": {
      const twin = trait === "cluster_twin";
      for (const angle of twin ? [-0.72, 0.72] : [0]) {
        g.spawnBullet(x, y, aim + angle, {
          ...shot, spd: 375, life: Math.max(2.6, range / 375 + 0.5), r: 12, homing: true, aoe: 110 * reach,
          dmg: twin ? dmg * 0.7 : dmg, burn: trait === "cluster_fire" ? 3 : 0,
        });
      }
      return true;
    }
    case "thousand": {
      const n = trait === "blade_extra" ? 8 : 6;
      g.fxs.ring(x, y, 0xd483ff, 24, range, 0.35);
      for (let i = 0; i < n; i++) {
        g.spawnBullet(x, y, aim + (i / n) * TAU, {
          ...shot, spd: 460, r: 16, life: Math.max(2.6, range / 200 + 1), pierce: 99, boomer: true, out: range, trav: 0, returnSegId: s.id,
          freeze: trait === "blade_frost" ? 0.7 : 0, arc: trait === "blade_arc" ? 2 : 0,
        });
      }
      return true;
    }
    case "starbreaker":
      starBeam(g, s, target, range, dmg, reach);
      return true;
    case "plague":
      toxicRing(g, s, range, dmg, id, 180);
      return true;
    default:
      return false;
  }
}
