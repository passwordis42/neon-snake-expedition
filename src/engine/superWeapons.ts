import { WEAPONS, type WeaponId } from "../config/weapons";
import { feelOf } from "../config/juice";
import { dist, TAU } from "../gameplay/math";
import type { Enemy, Game, Seg } from "./Game";

/** 两种毒环共享侵蚀。只有超级武器感染的目标能在死亡时留下毒雾。 */
export function toxicRing(g: Game, s: Seg, radius: number, dmg: number, src: "shockwave" | "plague", knock: number): void {
  const superRing = src === "plague";
  g.shockwaveFx(s.x, s.y, radius, feelOf("plague"), true);
  for (let i = 0; i < (superRing ? 12 : 6); i++) {
    const a = TAU * i / (superRing ? 12 : 6);
    g.fxs.emit("bubble", "over", s.x, s.y, {
      vx: Math.cos(a) * radius * 2, vy: Math.sin(a) * radius * 2,
      w0: 9, w1: superRing ? 30 : 15, life: 0.48, color: 0xb6ff62,
    });
  }
  for (const e of g.enemies) {
    if (e.dead || dist(e.x, e.y, s.x, s.y) > radius + e.r) continue;
    if (superRing || e.infection?.src !== "plague") e.infection = { src, t: 3, dps: dmg * (superRing ? 0.5 : 0.22) };
    g.hurtEnemy(e, dmg, { src, fromX: s.x, fromY: s.y });
    g.knockEnemy(e, Math.atan2(e.y - s.y, e.x - s.x), knock);
  }
}

/** 每个弹着点只布置一次。飞散的光点对应五个独立延迟爆点，不递归分裂。 */
export function scatterCluster(g: Game, x: number, y: number, aim: number, dmg: number, reach = 1): void {
  for (let i = 0; i < 5; i++) {
    const a = aim + (i / 5) * TAU;
    const dx = Math.cos(a) * 84 * reach;
    const dy = Math.sin(a) * 84 * reach;
    const t = 0.19 + i * 0.035;
    g.fxs.emit("star", "over", x, y, { vx: dx / t, vy: dy / t, w0: 15, w1: 30, vr: 8, color: 0xffdb52, life: t });
    g.zones.push({ x: x + dx, y: y + dy, r: 64 * reach, t, dps: 0, blast: dmg * 0.42, color: "#ffe14a", kind: "cluster" });
  }
}

/** 合体炮台走独立发射逻辑。伤害倍率、冷却、停火状态仍由 Game 和普通武器统一计算。 */
export function fireSuper(g: Game, s: Seg, id: WeaponId, target: Enemy, range: number, dmg: number): boolean {
  const { x, y, aim } = s;
  const reach = 1 + (s.mods?.range || 0) / 100;
  const shot = { src: id, dmg, color: WEAPONS[id].color, alpha: 1 };
  switch (id) {
    case "stormgun":
      for (const side of [-1, 1]) {
        const dx = -Math.sin(aim) * side * 7;
        const dy = Math.cos(aim) * side * 7;
        g.spawnBullet(x + dx, y + dy, aim, { ...shot, spd: 800, r: 6, life: range / 800, pierce: 1, arc: 2 });
      }
      return true;
    case "dragon":
      for (let i = 0; i < 6; i++) {
        const a = aim + (i - 2.5) * 0.125;
        g.spawnBullet(x, y, a, { ...shot, spd: 410, life: range / 410, r: 12, flame: true, aoe: 48 * reach });
      }
      return true;
    case "zero":
      for (const side of [-1, 0, 1]) {
        const a = aim + side * 0.24;
        g.beam(x, y, a, range, 20 * reach, dmg, 1.5, { src: id });
        for (let r = 65; r < range; r += 96) {
          g.fxs.emit("crystal", "over", x + Math.cos(a) * r, y + Math.sin(a) * r,
            { w0: 30, w1: 4, rot: a, vr: side * 3, life: 0.43, color: 0x79ecff });
        }
      }
      return true;
    case "cluster":
      g.spawnBullet(x, y, aim, { ...shot, spd: 375, life: Math.max(2.6, range / 375 + 0.5), r: 12, homing: true, aoe: 110 * reach });
      return true;
    case "thousand":
      g.fxs.ring(x, y, 0xd483ff, 24, range, 0.35);
      for (let i = 0; i < 6; i++) {
        g.spawnBullet(x, y, aim + (i / 6) * TAU, {
          ...shot, spd: 460, r: 16, life: Math.max(2.6, range / 200 + 1), pierce: 99, boomer: true, out: range, trav: 0, returnSegId: s.id,
        });
      }
      return true;
    case "starbreaker":
      g.fxs.ring(target.x, target.y, 0xff82ed, 120 * reach, 12, 0.24);
      for (const sign of [-1, 1]) {
        g.fxs.beam(x - Math.sin(aim) * sign * 32, y + Math.cos(aim) * sign * 32, aim, range, 5, 0xbf71ff, 0.34);
      }
      g.beam(x, y, aim, range, 27 * reach, dmg, 0, { src: id });
      g.explode(target.x, target.y, 118 * reach, dmg * 0.35, id);
      return true;
    case "plague":
      toxicRing(g, s, range, dmg, id, 180);
      return true;
    default:
      return false;
  }
}
