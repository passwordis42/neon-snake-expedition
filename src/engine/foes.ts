/** 敌人招式：每种敌人一套可读的前摇和破绽，外加通用落点预警与首领第二技能。 */

import { isAirborne } from "../config/weapons";
import { encounter } from "../config/encounters";
import { BOSS_EXTRA, FOE } from "../config/threat";
import { COIL } from "../config/coil";
import { LANE } from "../config/r15";
import { shieldUp } from "../gameplay/coil";
import { ARENA, MOVE } from "../config/movement";
import { BARREL } from "../config/terrain";
import { caveAt } from "../gameplay/caves";
import { TAU, angDiff, clamp, dist, rnd } from "../gameplay/math";
import { wallAlive, wallAt, wallBetween } from "../gameplay/terrain";
import { enemyShotInterval } from "../gameplay/r5";
import { shieldDrain } from "./coilControl";
import type { Enemy, Game, Seg } from "./Game";

export interface Strike {
  x: number;
  y: number;
  r: number;
  /** 负数延迟阶段不显示预警 */
  delay: number;
  t: number;
  max: number;
  dmg: number;
  color: number;
  src: string;
  burn?: boolean;
  shell?: boolean;
}

export interface FoeMind {
  lessonAim?: number;
  phase: "chase" | "aim" | "leap" | "rest" | "fuse" | "lock" | "latched" | "fade";
  t: number;
  cd: number;
  a: number;
  n: number;
  seg?: number;
}

export interface Spiral {
  owner: number;
  t: number;
  acc: number;
  a: number;
  arms: number;
  /** 螺旋弹幕里缓慢漂移的安全通道 */
  lane: number;
  dir: number;
  dmg: number;
  color: string;
}

export function mindOf(e: Enemy): FoeMind {
  return (e.mind ||= { phase: "chase", t: 0, cd: rnd(0.2, 1.2), a: 0, n: 0 });
}

function targetHead(g: Game, e: Enemy): { s: Seg; d: number } {
  const s = g.run!.segs[0];
  const hidden = s.cover && !caveAt(g.terrain, e.x, e.y);
  return { s, d: hidden ? Infinity : dist(e.x, e.y, s.x, s.y) };
}

function step(e: Enemy, a: number, v: number, dt: number): void {
  e.x += Math.cos(a) * v * dt;
  e.y += Math.sin(a) * v * dt;
}

/** 预判蛇头 t 秒后的位置，误差随距离放大，保证落点可躲。 */
export function leadHead(g: Game, t: number, blur = 0): { x: number; y: number } {
  const h = g.run!.segs[0];
  // 跟踪真实速度，原地盘踞会被直接炸到；上限按步行算，冲刺仍能甩开
  const v = Math.min(MOVE.baseSpeed, g.coil.speed);
  return {
    x: clamp(h.x + Math.cos(g.run!.heading) * v * t + rnd(-blur, blur), 60, ARENA.width - 60),
    y: clamp(h.y + Math.sin(g.run!.heading) * v * t + rnd(-blur, blur), 60, ARENA.height - 60),
  };
}

/** 盘踞太久会招来迫击炮和自爆虫。 */
function hunting(g: Game): boolean {
  return shieldUp(g.coil.s) && g.coil.s.heldT > COIL.huntAfter;
}

/** 前摇、突进、硬直三段式近身攻击；前摇锁定方向，侧移即可躲开。 */
function lunge(g: Game, e: Enemy, dt: number, spec: { range: number; aim: number; leap: number; speed: number; rest: number }, move: () => void): void {
  const m = mindOf(e);
  m.cd -= dt;
  if (m.phase === "aim") {
    m.t -= dt;
    e.ang = m.a;
    if (m.t <= 0) {
      m.phase = "leap";
      m.t = spec.leap;
      delete m.lessonAim;
      g.fxs.sparks(e.x, e.y, parseInt(e.color.slice(1), 16), 4, 200, m.a + Math.PI, 0.6);
    }
    return;
  }
  if (m.phase === "leap") {
    m.t -= dt;
    e.ang = m.a;
    step(e, m.a, spec.speed, dt);
    if (m.t <= 0) {
      m.phase = "rest";
      m.t = spec.rest * 0.5;
    }
    return;
  }
  if (m.phase === "rest") {
    m.t -= dt;
    if (m.t <= 0) {
      m.phase = "chase";
      m.cd = spec.rest;
    }
    return;
  }
  const { s, d } = targetHead(g, e);
  if (m.cd <= 0 && d < (m.lessonAim ? 284 : spec.range) && !g.tactics.waits(e) && !wallBetween(g.terrain, e.x, e.y, s.x, s.y)) {
    g.audio.windup();
    m.phase = "aim";
    m.t = m.lessonAim ?? spec.aim;
    m.a = Math.atan2(s.y - e.y, s.x - e.x);
    return;
  }
  move();
}

function runnerMove(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number): void {
  const R = g.run!;
  if (g.tactics.lost) {
    step(e, Math.atan2(uy, ux), sp * Math.hypot(ux, uy), dt);
    return;
  }
  const head = R.segs[0];
  const side = e.id % 2 ? 1 : -1;
  const d = dist(e.x, e.y, head.x, head.y);
  const a = g.tactics.heading(g, e, head.x, head.y);
  step(e, d < FOE.runner.orbit * 1.6 ? a + side * 0.75 : a, sp, dt);
}

function bomber(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number): void {
  const m = mindOf(e);
  if (m.phase === "fuse") {
    m.t -= dt;
    e.x += ux * sp * FOE.bomber.crawl * dt;
    e.y += uy * sp * FOE.bomber.crawl * dt;
    if (m.t <= 0) {
      m.n = 1;
      detonate(g, e.x, e.y, FOE.bomber.blast, e.dmg, "自爆虫");
      g.killEnemy(e);
    }
    return;
  }
  const v = sp * (hunting(g) ? COIL.huntBomber : 1);
  e.x += ux * v * dt;
  e.y += uy * v * dt;
  if (targetHead(g, e).d < FOE.bomber.range && canStartStrike(g)) {
    m.phase = "fuse";
    m.t = FOE.bomber.fuse;
  }
}

/** 敌方爆炸：伤蛇头与蛇身，也会误伤同伴、炸墙和引燃罐子。 */
export function detonate(g: Game, x: number, y: number, r: number, dmg: number, from: string, color = 0xff7a2c): void {
  g.fxs.explosion(x, y, r, color, 0xffe0c0);
  g.audio.explode(r);
  g.addShake(4 + r * 0.03);
  g.blastSnake(x, y, r, 0.6, dmg, from);
  for (const b of g.terrain.barrels) if (!b.dead && dist(b.x, b.y, x, y) < r + BARREL.r) g.hitBarrel(b, BARREL.hp, false);
  for (const w of g.terrain.walls) if (wallAlive(w) && dist(w.x + w.w / 2, w.y + w.h / 2, x, y) < r + 20) g.damageWall(w, 60, Math.atan2(w.y + w.h / 2 - y, w.x + w.w / 2 - x));
}

function shooter(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number, d: number): void {
  const m = mindOf(e);
  const sees = g.canSee(e, d);
  g.tactics.lob(g, e, dt, sees);
  const dir = !sees ? 1 : d < 180 ? -1 : d > 280 ? 1 : 0;
  const strafe = e.id % 2 ? 1 : -1;
  e.x += (ux * dir - (dir === 0 ? uy * strafe * 0.6 : 0)) * sp * dt;
  e.y += (uy * dir + (dir === 0 ? ux * strafe * 0.6 : 0)) * sp * dt;
  if (m.n > 0) {
    m.t -= dt;
    if (m.t <= 0) {
      m.t = FOE.shooter.gap;
      m.n--;
      g.spawnEnemyShot(e, m.a + rnd(-0.06, 0.06), 270, e.dmg);
    }
    return;
  }
  if (sees || e.atk > 0.4) e.atk -= dt;
  if (e.atk > 0 || d > 440 || !sees) return;
  e.atk = enemyShotInterval(e.type, g.run!.wave, e.fireMul || 1);
  const bare = g.tactics.mark!;
  const p = bare.kind === "head" ? leadHead(g, (d / 270) * FOE.shooter.lead) : bare;
  m.a = Math.atan2(p.y - e.y, p.x - e.x);
  m.n = g.run!.wave >= FOE.shooter.burstFrom ? FOE.shooter.burst : 1;
  m.t = 0;
}

function sniper(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number, d: number): void {
  const m = mindOf(e);
  const sees = g.canSee(e, d);
  const bare = g.tactics.mark!;
  const aim = Math.atan2(bare.y - e.y, bare.x - e.x);
  if (m.phase === "lock") {
    if (!sees) {
      m.phase = "chase";
      e.atk = 0.6;
      return;
    }
    m.t -= dt;
    if (m.t > FOE.sniper.freeze) m.a = aim;
    if (m.t > 0 && m.t <= FOE.sniper.freeze && m.t + dt > FOE.sniper.freeze) g.report("snipers");
    e.ang = m.a;
    if (m.t <= 0) {
      m.phase = "chase";
      e.atk = enemyShotInterval(e.type, g.run!.wave, e.fireMul || 1);
      g.spawnEnemyShot(e, m.a, FOE.sniper.speed, e.dmg * FOE.sniper.dmg);
      g.fxs.muzzle(e.x + Math.cos(m.a) * 20, e.y + Math.sin(m.a) * 20, m.a, { color: 0xff3d8a, hot: 0xffffff, impact: "pierce", muzzle: "rail", knock: 0, hitstop: 0, shake: 0, kick: 0, recoil: 0 });
    }
    return;
  }
  const dir = !sees || d > 520 ? 1 : d < 300 ? -1 : 0;
  e.x += ux * dir * sp * dt;
  e.y += uy * dir * sp * dt;
  if (sees) e.atk -= dt;
  if (e.atk <= 0 && d < 640 && sees) {
    m.phase = "lock";
    m.t = FOE.sniper.lock;
    m.a = aim;
  }
}

function tank(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number): void {
  const m = mindOf(e);
  m.cd -= dt;
  if (m.phase === "aim") {
    m.t -= dt;
    if (m.t <= 0) {
      m.phase = "chase";
      m.cd = FOE.tank.rest;
    }
    return;
  }
  e.x += ux * sp * dt;
  e.y += uy * sp * dt;
  const wall = wallAt(g.terrain, e.x + ux * (e.r + 6), e.y + uy * (e.r + 6), 2);
  if (wall) g.breakWall(wall, Math.atan2(uy, ux));
  if (m.cd <= 0 && targetHead(g, e).d < FOE.tank.range && !g.tactics.waits(e) && canStartStrike(g)) {
    g.audio.windup();
    m.phase = "aim";
    m.t = FOE.tank.warn + 0.25;
    strike(g, e.x, e.y, FOE.tank.r, FOE.tank.warn, e.dmg * 1.15, 0xb57bff, "重甲践踏");
  }
}

/** 幽灵只在近身交战时短跳。起手和落地都按真实蛇头位置检查，避免追踪到冲刺后的远端。 */
function ghostLanding(g: Game, e: Enemy) {
  const h = g.run!.segs[0];
  const cfg = FOE.ghost;
  if (g.phase !== "fight" || g.tactics.lost || h.cover) return;
  const range = dist(e.x, e.y, h.x, h.y);
  if (range <= cfg.minRange || range > cfg.maxRange) return;
  const a = g.run!.heading + (e.id % 2 ? 1 : -1) * cfg.side;
  const x = clamp(h.x + Math.cos(a) * cfg.ahead, 40, ARENA.width - 40);
  const y = clamp(h.y + Math.sin(a) * cfg.ahead, 40, ARENA.height - 40);
  if (dist(e.x,e.y,x,y) > cfg.maxStep || dist(h.x,h.y,x,y) <= cfg.minRange) return;
  return {x,y};
}

function ghost(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number): void {
  const m = mindOf(e);
  m.cd -= dt;
  if (m.phase === "fade") {
    m.t -= dt;
    const landing = ghostLanding(g,e);
    if (landing && m.t > 0) return;
    m.phase = "chase";
    m.cd = FOE.ghost.every;
    if (landing) {
      e.x = landing.x;
      e.y = landing.y;
      e.armT = 0.35;
      g.fxs.ring(e.x, e.y, 0xd8d8ff, 60, 14, 0.3, 0.9);
      g.fxs.smoke(e.x, e.y, 0xb8b8ff, 5, 26, 0.4, 0.5);
      return;
    }
  }
  e.x += ux * sp * dt;
  e.y += uy * sp * dt;
  if (m.cd <= 0 && ghostLanding(g,e)) {
    m.phase = "fade";
    m.t = FOE.ghost.fade;
    g.fxs.smoke(e.x, e.y, 0xb8b8ff, 6, 28, 0.4, 0.5);
  }
}

function leech(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number): void {
  const m = mindOf(e);
  const R = g.run!;
  if (m.phase === "latched") {
    const s = R.segs.find(part => part.id === m.seg);
    if (!s || s.paralyzed || isAirborne(s.weaponId)) {
      m.phase = "chase";
      m.seg = undefined;
      return;
    }
    const a = s.ang + (e.id % 2 ? 1.5 : -1.5);
    e.x = s.x + Math.cos(a) * 15;
    e.y = s.y + Math.sin(a) * 15;
    e.ang = a + Math.PI;
    if (shieldUp(g.coil.s)) shieldDrain(g, dt);
    else if ((m.cd -= dt) <= 0) {
      m.cd = 1;
      g.hurtSeg(s, FOE.leech.drain * (1 + R.wave * 0.06), "电子水蛭");
    }
    m.t = g.dashHeld ? m.t + dt : 0;
    if (m.t < FOE.leech.shake) return;
    m.phase = "chase";
    m.seg = undefined;
    e.stunT = 1.1;
    g.knockEnemy(e, a, 620);
    g.hurtEnemy(e, e.maxHp * FOE.leech.dmg, { src: "ram", ang: a });
    return;
  }
  step(e, Math.atan2(uy, ux), sp, dt);
  const target = R.segs.find(s => !s.cover && !s.paralyzed && !isAirborne(s.weaponId) && dist(e.x, e.y, s.x, s.y) < s.radius + e.r);
  if (target && !g.dashHeld && !g.enemies.some(o => !o.dead && o.mind?.seg === target.id)) {
    m.cd = 0.75;
    m.phase = "latched";
    m.seg = target.id;
    m.t = 0;
    g.showBanner("水蛭附体：冲刺或出击甩掉它");
  }
}

function mortar(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number, d: number): void {
  const m = mindOf(e);
  const dir = d < FOE.mortar.near ? -1 : d > FOE.mortar.far ? 1 : 0;
  e.x += ux * dir * sp * dt;
  e.y += uy * dir * sp * dt;
  m.cd -= dt * (hunting(g) ? COIL.huntMortar : 1);
  if (m.cd > 0 || d > 760 || !canStartStrike(g)) return;
  m.cd = FOE.mortar.every / (e.fireMul || 1);
  const n = g.run!.wave >= 15 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const p = leadHead(g, FOE.mortar.warn * (0.35 + i * 0.45), 34);
    strike(g, p.x, p.y, FOE.mortar.r, FOE.mortar.warn, e.dmg, 0xff9a3c, "迫击炮", { delay: i * FOE.mortar.gap, shell: true });
  }
  g.fxs.flash(e.x, e.y, 0xffb060, 70, 0.16);
  g.fxs.smoke(e.x, e.y, 0x8a7060, 4, 26, 0.4, 0.6);
}

function jammer(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number, d: number): void {
  const dir = d < FOE.jammer.near ? -1 : d > FOE.jammer.far ? 1 : 0;
  const s = e.id % 2 ? 0.5 : -0.5;
  e.x += (ux * dir - uy * s) * sp * dt;
  e.y += (uy * dir + ux * s) * sp * dt;
  for (const seg of g.run!.segs) {
    if (!seg.cover && !seg.paralyzed && !isAirborne(seg.weaponId) && dist(seg.x, seg.y, e.x, e.y) < FOE.jammer.r) {
      if (!seg.slowFireT) g.report("jamnet");
      seg.slowFireT = 0.12;
    }
  }
}

function commander(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number, d: number): void {
  const m = mindOf(e);
  const dir = d < 200 ? -0.6 : 1;
  e.x += ux * dir * sp * dt;
  e.y += uy * dir * sp * dt;
  m.cd -= dt;
  if (m.cd > 0) return;
  m.cd = FOE.commander.every;
  g.fxs.ring(e.x, e.y, 0xffb03c, 20, FOE.commander.r, 0.5, 1, true);
  for (const o of g.enemies) if (o !== e && !o.dead && !o.boss && dist(o.x, o.y, e.x, e.y) < FOE.commander.r) o.rushT = FOE.commander.dur;
}

/** 返回 false 表示该类型没有专属招式，走默认追击。 */
export function updateFoe(g: Game, e: Enemy, dt: number, sp: number, ux: number, uy: number, d: number): boolean {
  const chase = () => {
    e.x += ux * sp * dt;
    e.y += uy * sp * dt;
  };
  switch (e.type) {
    case "headhunter": {
      const m = mindOf(e);
      // 黄线跟踪，红线锁定后留出横移时间。蛇头入洞或绕到墙后立即取消蓄力。
      if (m.phase === "aim") {
        const { s, d: distance } = targetHead(g, e);
        if (!Number.isFinite(distance) || wallBetween(g.terrain, e.x, e.y, s.x, s.y)) {
          m.phase = "chase";
          m.cd = .45;
        } else if (m.t > FOE.headhunter.lock) {
          m.a = Math.atan2(s.y-e.y, s.x-e.x);
        }
      }
      lunge(g, e, dt, FOE.headhunter, chase);
      return true;
    }
    case "grunt":
      lunge(g, e, dt, FOE.grunt, chase);
      return true;
    case "runner":
      lunge(g, e, dt, FOE.runner, () => runnerMove(g, e, dt, sp, ux, uy));
      return true;
    case "bomber":
      bomber(g, e, dt, sp, ux, uy);
      return true;
    case "shooter":
      shooter(g, e, dt, sp, ux, uy, d);
      return true;
    case "sniperE":
      sniper(g, e, dt, sp, ux, uy, d);
      return true;
    case "tank":
      tank(g, e, dt, sp, ux, uy);
      return true;
    case "ghost":
      ghost(g, e, dt, sp, ux, uy);
      return true;
    case "leech":
      leech(g, e, dt, sp, ux, uy);
      return true;
    case "mortar":
      // 蛇头进洞后曲射没有目标，只往洞口靠
      mortar(g, e, dt, sp, ux, uy, g.tactics.cave ? Math.max(d, 800) : d);
      return true;
    case "jammer":
      jammer(g, e, dt, sp, ux, uy, d);
      return true;
    case "elite_commander":
      commander(g, e, dt, sp, ux, uy, d);
      return true;
    default:
      return false;
  }
}

/** 互相推开，避免怪群叠成一个点。 */
export function separateFoes(g: Game): void {
  const list = g.enemies;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.dead || a.boss || a.mind?.phase === "latched" || a.mind?.phase === "leap") continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.dead || b.boss || b.mind?.phase === "latched") continue;
      const need = (a.r + b.r) * FOE.separate;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx) > need || Math.abs(dy) > need) continue;
      const d = Math.hypot(dx, dy);
      if (d >= need) continue;
      const push = (need - d) * 0.25;
      const nx = d > 0.01 ? dx / d : Math.cos(a.id);
      const ny = d > 0.01 ? dy / d : Math.sin(a.id);
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
}

/** 落点连同延迟引爆一起占位，自爆倒计时也计入。没有名额就不发动攻击。 */
export function canStartStrike(g: Game): boolean {
  if (!g.run) return false;
  let reserved = g.strikes.length;
  for (const foe of g.enemies) if (!foe.dead && foe.mind?.phase === "fuse") reserved++;
  return reserved < encounter(g.run.wave).areas;
}

export function strike(g: Game, x: number, y: number, r: number, warn: number, dmg: number, color: number, src: string, opt: { delay?: number; burn?: boolean; shell?: boolean } = {}): void {
  if (!canStartStrike(g)) return;
  g.strikes.push({ x, y, r, delay: opt.delay || 0, t: warn, max: warn, dmg, color, src, burn: opt.burn, shell: opt.shell });
}

export function updateStrikes(g: Game, dt: number): void {
  for (const s of g.strikes) {
    if (s.delay > 0) {
      s.delay -= dt;
      continue;
    }
    s.t -= dt;
    if (s.t > 0) continue;
    detonate(g, s.x, s.y, s.r, s.dmg, s.src, s.color);
    if (s.burn) g.zones.push({ x: s.x, y: s.y, r: s.r * 0.8, t: 2.6, dps: 14, color: "#ff5a22", kind: "vent", side: "enemy" });
  }
  g.strikes = g.strikes.filter((s) => s.t > 0);
  for (const p of g.spirals) {
    const boss = g.enemies.find((e) => e.id === p.owner && !e.dead);
    p.t -= dt;
    if (!boss) {
      p.t = 0;
      continue;
    }
    p.a += p.dir * 1.9 * dt;
    p.acc += dt;
    while (p.acc > BOSS_EXTRA.spiralGap) {
      p.acc -= BOSS_EXTRA.spiralGap;
      p.lane += p.dir * LANE.drift * BOSS_EXTRA.spiralGap;
      for (let i = 0; i < p.arms; i++) if (Math.abs(angDiff(p.a + (i / p.arms) * TAU, p.lane)) > LANE.half) g.spawnBullet(boss.x, boss.y, p.a + (i / p.arms) * TAU, { spd: 190, dmg: p.dmg, r: 6, color: p.color, alpha: 1, life: 3.4, enemy: true });
    }
  }
  g.spirals = g.spirals.filter((p) => p.t > 0);
}

/** 首领第二技能：与原有技能轮流施放。返回 true 表示本次已出招。 */
export function bossExtra(g: Game, e: Enemy): boolean {
  e.skillN = (e.skillN || 0) + 1;
  if (e.skillN % 2 === 1 || e.clone) return false;
  const h = g.run!.segs[0];
  const aim = Math.atan2(h.y - e.y, h.x - e.x);
  const hard = e.p2 ? 1 : 0;
  g.report((["boss0_quake", "boss1_bomb", "boss2_blink", "boss3_mine", "boss4_gaze"] as const)[e.kind]);
  if (e.kind === 0) {
    strike(g, e.x, e.y, 150, 0.9, e.dmg, 0xff3d8a, "震地冲击");
    // 单列震波依次落下，保留两侧走位空间。
    for (let i = 1; i <= 2 + hard; i++) {
      const dist = 84 + i * 130;
      strike(g, e.x + Math.cos(aim) * dist, e.y + Math.sin(aim) * dist, 58, 0.9, e.dmg * 0.9, 0xff3d8a, "震地冲击", { delay: 0.32 * i });
    }
  } else if (e.kind === 1) {
    for (let i = 0; i < 2 + hard; i++) {
      const p = leadHead(g, 0.2 + i * 0.34, 90);
      strike(g, p.x, p.y, 76, 1.05, e.dmg * 0.8, 0xff7a22, "熔火轰炸", { delay: i * 0.35, burn: true, shell: true });
    }
  } else if (e.kind === 2) {
    g.fxs.ring(e.x, e.y, 0xb79bff, 30, 200, 0.4, 1);
    const a = aim + (e.skillN % 4 ? 1 : -1) * 1.9;
    e.x = clamp(h.x + Math.cos(a) * 330, 120, ARENA.width - 120);
    e.y = clamp(h.y + Math.sin(a) * 330, 120, ARENA.height - 120);
    g.fxs.ring(e.x, e.y, 0xb79bff, 200, 30, 0.4, 1);
    g.spirals.push({ owner: e.id, t: 2 + hard * 0.8, acc: -0.5, a: aim, lane: aim + LANE.offset, arms: 3 + hard, dir: e.skillN % 4 ? 1 : -1, dmg: e.dmg * 0.45, color: "#c9b6ff" });
  } else if (e.kind === 3) {
    for (let i = 0; i < 3 + hard; i++) {
      const s = e.segs?.[i % (e.segs.length || 1)] || e;
      const p = i % 2 ? leadHead(g, 0.3 + i * 0.2, 70) : s;
      strike(g, p.x, p.y, 64, 1, e.dmg * 0.7, 0x2dffd2, "地雷铺设", { delay: i * 0.28 });
    }
    for (let i = 0; i < 2; i++) g.spawnEnemy("runner");
  } else {
    g.spirals.push({ owner: e.id, t: 2.4 + hard, acc: -0.4, a: aim, lane: aim + LANE.offset, arms: 4, dir: e.skillN % 4 ? 1 : -1, dmg: e.dmg * 0.4, color: "#ff4d9a" });
    for (let i = 0; i < 2 + hard; i++) {
      const p = leadHead(g, i * 0.4, 110);
      strike(g, p.x, p.y, 82, 1.1, e.dmg * 0.8, 0xff4d9a, "深渊凝视", { delay: i * 0.2 });
    }
  }
  g.showBanner(BOSS_EXTRA.name[e.kind]);
  return true;
}

export function drawFoeTells(g: Game): void {
  const d = g.dangerFx;
  for (const s of g.strikes) {
    if (s.delay > 0) continue;
    const k = 1 - s.t / s.max;
    d.circle(s.x, s.y, s.r).fill({ color: s.color, alpha: 0.05 + k * 0.07 }).stroke({ width: 2, color: 0xff4460, alpha: 0.95 });
    d.circle(s.x, s.y, s.r * k).fill({ color: 0xff2e4d, alpha: 0.16 });
    // 落点保持实边，四道刻度从圈外向内收拢，低画质同样保留。
    const radius=s.r*(1-.55*k);
    for(let i=0;i<4;i++){
      const x=Math.cos(i*Math.PI/2),y=Math.sin(i*Math.PI/2);
      d.moveTo(s.x+x*(radius+7)-y*4,s.y+y*(radius+7)+x*4).lineTo(s.x+x*radius,s.y+y*radius)
        .lineTo(s.x+x*(radius+7)+y*4,s.y+y*(radius+7)-x*4).stroke({color:0xff8479,width:2,alpha:.96});
    }
    if (s.shell) {
      const z = (1 - k) * 420;
      g.fxs.draw("streak", "over", s.x, s.y - z, Math.PI / 2, 70, 16, s.color, 0.4 + k * 0.6);
      g.fxs.draw("core", "over", s.x, s.y - z, 0, 14, 14, 0xffffff, 0.9);
    }
  }
  for (const e of g.enemies) {
    const m = e.mind;
    if (e.dead || !m) continue;
    if (e.type === "headhunter" && m.phase === "aim") {
      const spec = FOE.headhunter;
      const locked = m.t <= spec.lock;
      const dx = Math.cos(m.a), dy = Math.sin(m.a), len = spec.speed * spec.leap;
      const color = locked ? 0xff3856 : 0xffc74c;
      d.moveTo(e.x,e.y).lineTo(e.x+dx*len,e.y+dy*len).stroke({color,width:e.r*1.5,alpha: locked ? .24 : .1});
      for (let t = 36; t < len; t += 46) {
        const x=e.x+dx*t,y=e.y+dy*t;
        d.moveTo(x-dx*9-dy*7,y-dy*9+dx*7).lineTo(x,y).lineTo(x-dx*9+dy*7,y-dy*9-dx*7)
          .stroke({color,width: locked ? 3 : 2,alpha:.95});
      }
      g.fxs.draw("wbLock","over",e.x,e.y,m.a,56,56,color,.86);
    } else if (m.phase === "aim" && (e.type === "grunt" || e.type === "runner")) {
      const spec = e.type === "grunt" ? FOE.grunt : FOE.runner;
      const k = 1 - m.t / (m.lessonAim ?? spec.aim);
      const len = spec.speed * spec.leap;
      const x2 = e.x + Math.cos(m.a) * len;
      const y2 = e.y + Math.sin(m.a) * len;
      d.moveTo(e.x, e.y).lineTo(x2, y2).stroke({ width: e.r * 1.3, color: 0xff3355, alpha: 0.12 + k * 0.2, cap: "round" });
      g.fxs.draw("glow", "over", e.x, e.y, 0, e.r * 4.4, e.r * 4.4, 0xff3355, 0.35 + k * 0.5);
    } else if (m.phase === "fuse") {
      const k = 1 - m.t / FOE.bomber.fuse;
      d.circle(e.x, e.y, FOE.bomber.blast).fill({ color: 0xff3355, alpha: 0.08 + k * 0.18 }).stroke({ width: 3, color: 0xff5d3c, alpha: 0.95 });
      if (Math.sin(g.time * (18 + k * 40)) > 0) g.fxs.draw("glow", "over", e.x, e.y, 0, 90, 90, 0xffc070, 0.9);
    } else if (m.phase === "lock") {
      const len = 760;
      let end = len;
      for (let q = 40; q < len; q += 26) if (wallAt(g.terrain, e.x + Math.cos(m.a) * q, e.y + Math.sin(m.a) * q)) {
        end = q;
        break;
      }
      const hot = m.t < FOE.sniper.freeze;
      d.moveTo(e.x, e.y).lineTo(e.x + Math.cos(m.a) * end, e.y + Math.sin(m.a) * end).stroke({ width: hot ? 5 : 1.6, color: hot ? 0xffffff : 0xff3355, alpha: hot ? 0.95 : 0.7 });
    } else if (m.phase === "latched") {
      g.fxs.draw("glow", "over", e.x, e.y, 0, 60, 60, 0xff3df0, 0.5 + 0.3 * Math.sin(g.time * 14));
    }
    if (e.type === "jammer") {
      const R = FOE.jammer.r;
      g.fx.circle(e.x, e.y, R).fill({ color: 0x8a5bff, alpha: 0.07 }).stroke({ width: 2, color: 0xa884ff, alpha: 0.6 });
      const p = (g.time * 0.8) % 1;
      g.fx.circle(e.x, e.y, R * p).stroke({ width: 2, color: 0xa884ff, alpha: 0.5 * (1 - p) });
    }
  }
}
