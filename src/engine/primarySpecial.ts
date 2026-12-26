import { gunCredit } from "../gameplay/damageLedger";
import type { Enemy, Game, Seg } from "./Game";
import { dist } from "../gameplay/math";

type Bullet = Game["bullets"][number];
type Shot = Parameters<Game["spawnBullet"]>[3];
type Burst = { mount: Seg; dx: number; dy: number; aim: number; shot: Shot; wait: number };

/** 跟随武器节移动，保留首发时的射向和改装。计时只随战斗推进。 */
export class PulseBurst {
  private pending: Burst[] = [];

  clear(): void { this.pending.length = 0; }

  queue(mount: Seg, barrel: Seg, aim: number, shot: Shot, rank: number): void {
    for (let i = 1; i <= rank; i++) {
      this.pending.push({
        mount, dx: barrel.x - mount.x, dy: barrel.y - mount.y, aim, wait: i * 0.08,
        shot: { ...shot, credit: shot.credit ?? gunCredit(mount), dmg: shot.dmg * 0.5, color: "#bcfff4", alpha: 1 },
      });
    }
  }

  update(g: Game, dt: number): void {
    for (let i = 0; i < this.pending.length;) {
      const p = this.pending[i];
      const s = p.mount;
      if (s.paralyzed || s.weaponId !== "blaster" || !g.run?.segs.includes(s)) {
        this.pending.splice(i, 1);
        continue;
      }
      p.wait -= dt;
      if (p.wait > 1e-6) { i++; continue; }
      const x = s.x + p.dx, y = s.y + p.dy;
      g.spawnBullet(x, y, p.aim, p.shot);
      g.audio.followUp();
      g.fxs.flash(x + Math.cos(p.aim) * 20, y + Math.sin(p.aim) * 20, 0x87ffdf, 26, 0.08);
      this.pending.splice(i, 1);
    }
  }
}

/** 折射和分导从命中点重新选敌，不会再锁定原目标及其装甲。 */
function secondaryTargets(g: Game, from: { x: number; y: number }, excluded: number, range: number, count: number) {
  const used = new Set([excluded]);
  const targets: Enemy[] = [];
  for (let i = 0; i < count; i++) {
    const next = g.nearest(from.x, from.y, range, false, used);
    if (!next) break;
    used.add(next.id);
    targets.push(next);
  }
  return targets;
}

export function refractLaser(g: Game, first: Enemy, rank: number, area: number, dmg: number, freeze: number, chillOnce?: Set<number>, credit?: string): void {
  for (const e of secondaryTargets(g, first, first.parentId ?? first.id, 180 * area, rank)) {
    const angle = Math.atan2(e.y - first.y, e.x - first.x);
    g.fxs.beam(first.x, first.y, angle, dist(first.x, first.y, e.x, e.y), 5 * area, freeze ? 0x60efff : 0xff9bdb, 0.24);
    g.hurtEnemy(e, dmg * 0.45, { src: "laser", credit, ang: angle, freeze, chillOnce });
  }
}

export function splitWarhead(g: Game, b: Bullet, hitId: number): void {
  const radius = b.specialRange ?? 220;
  const targets = secondaryTargets(g, b, hitId, radius, b.special!);
  for (const e of targets) {
    const angle = Math.atan2(e.y - b.y, e.x - b.x);
    g.spawnBullet(b.x, b.y, angle, {
      src: "missile", credit: b.credit, spd: 405, dmg: b.dmg * 0.45, r: 4, color: "#ffd37b", alpha: 1,
      life: radius / 405 + 0.5, homing: true, guidedId: e.id,
    });
    const child = g.bullets[g.bullets.length - 1];
    child.hit.add(hitId);
    // 目标排成直线时，分给远端的子弹也要能越过近端目标。
    for (const sibling of targets) if (sibling !== e) child.hit.add(sibling.id);
    for (const part of g.bossParts) if (part.parentId !== undefined && child.hit.has(part.parentId)) child.hit.add(part.id);
  }
}

export function reignite(g: Game, e: Enemy, rank: number): number {
  if (!(e.fireTouchT || g.isBurningTarget(e))) return 1;
  g.fxs.sparks(e.x, e.y, 0xffae45, 3 + rank, 95);
  return 1 + 0.3 * rank;
}

export function frostRing(g: Game, b: Bullet, first: Enemy): void {
  if (!b.special || b.hit.size) return;
  const r = b.specialRange ?? (b.special === 1 ? 90 : 135);
  const dmg = b.dmg * (b.special === 1 ? 0.3 : 0.5);
  const excluded = first.parentId ?? first.id;
  g.fxs.ring(first.x, first.y, 0x88edff, 8, r, 0.32, 1, true);
  for (const e of g.enemies) {
    if (e.dead || e.id === excluded || dist(e.x, e.y, first.x, first.y) > r) continue;
    g.hurtEnemy(e, dmg, { src: "frost", credit: b.credit, chill: b.chill, chillOnce: b.chillOnce, freeze: b.freeze, fromX: first.x, fromY: first.y });
  }
}
