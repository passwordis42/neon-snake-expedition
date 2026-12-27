import { circlesHit, dist, TAU } from "../gameplay/math";
import { wallAt } from "../gameplay/terrain";
import { controlImmune } from "../gameplay/chill";
import type { Enemy, Game, Seg } from "./Game";

type Shot = Game["bullets"][number];

/** 共用蛇节上的截弹冷却，多片、双挂与逆转刃环都不增加截弹次数。 */
export function bladeIntercept(g: Game, s: Seg, radius: number) {
  const key = "intercept:" + s.id;
  const cd = 0.6 / (s.mods?.special || 1);
  if (g.time - (g.bladeClock.get(key) ?? -Infinity) + 1e-6 < cd) return;
  for (let i = g.bullets.length - 1; i >= 0; i--) {
    const b = g.bullets[i];
    if (!b.enemy || !s.bladePose?.some(blade => circlesHit(blade.x, blade.y, radius, b.x, b.y, b.r))) continue;
    g.bullets.splice(i, 1);
    g.bladeClock.set(key, g.time);
    g.audio.intercept();
    g.fxs.ring(b.x, b.y, 0xdc9bff, 5, 30, 0.2);
    g.fxs.sparks(b.x, b.y, 0xeac2ff, 5, 240, Math.atan2(-b.vy, -b.vx), 1.2);
    return;
  }
}

/** 允许在仅有来弹时触发，未挡下子弹也没有近敌时不消耗震荡波。 */
export function clearPulse(g: Game, s: Seg, radius: number): boolean {
  const rank = s.mods?.special ?? 0;
  const reach = radius * (rank >= 3 ? 2 : rank === 2 ? 1.6 : 1);
  let n = 0;
  for (let i = g.bullets.length - 1; i >= 0; i--) {
    const b = g.bullets[i];
    if (!b.enemy || dist(b.x, b.y, s.x, s.y) > reach) continue;
    g.bullets.splice(i, 1);
    if (n++ < 6) g.fxs.ring(b.x, b.y, 0x86fff1, b.r + 1, 21, 0.2);
  }
  if (n) g.fxs.ring(s.x, s.y, 0x86fff1, 18, reach, 0.34);
  return n > 0;
}

export function mineFragments(g: Game, z: Game["zones"][number], dmg: number) {
  const count = 6 * (z.special ?? 0);
  for (let i = 0; i < count; i++) {
    g.spawnBullet(z.x, z.y, i * TAU / count, {
      src: "mine", credit: z.credit, spd: 430, dmg: dmg * 0.35, r: 4, color: "#ffbd64", alpha: 0.95, life: 0.42,
    });
  }
}

/** 只增强已经走过阈值的主弹直击。破片仍然取主弹原本的伤害。 */
export function calibrateRound(g: Game, b: Shot, dt: number) {
  const prev = b.trav ?? 0;
  b.trav = prev + Math.hypot(b.vx, b.vy) * dt;
  if (b.trav + 1e-6 < 240) return b.dmg;
  if (prev + 1e-6 < 240) {
    b.color = "#76ffff";
    g.fxs.ring(b.x, b.y, 0x76ffff, 4, 22, 0.2);
  }
  return b.dmg * (1 + (b.special ?? 0) * 0.5);
}

/** 避免牵引把敌人拽到蛇节内部、跨过薄墙，或拖走测试场的固定靶。 */
export function hookEnemy(g: Game, b: Shot, e: Enemy) {
  if (e.dead || controlImmune(e) || e.boss || e.part || e.rangeDummy || g.range?.stationary || e.mind?.phase === "latched") return;
  const s = g.run?.segs.find(seg => seg.id === b.returnSegId);
  if (!s) return;
  const d = dist(e.x, e.y, s.x, s.y);
  const length = Math.min((b.special ?? 0) * 55, d - s.radius - e.r - 2);
  if (length <= 0) return;
  const x = e.x, y = e.y;
  const steps = Math.ceil(length / 6);
  for (let i = 1; i <= steps; i++) {
    const t = i * length / (steps * d);
    const nx = x + (s.x - x) * t, ny = y + (s.y - y) * t;
    if (wallAt(g.terrain, nx, ny, e.r)) break;
    e.x = nx;
    e.y = ny;
  }
  e.kx = e.ky = 0;
  g.fxs.bolt(x, y, e.x, e.y, 0xffb66a, 2);
}
