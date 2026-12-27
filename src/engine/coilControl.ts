/** 盘踞护盾与蓄力出击接入引擎：输入、位移、承伤和命中。规则数值在 config/coil.ts。 */

import { COIL, STRIKE } from "../config/coil";
import { ARENA } from "../config/movement";
import { FOE, threatDmg } from "../config/threat";
import { absorb, buildSpiral, cancelCoil, chargeLevel, createCoil, gatherPose, lengthMul, shieldUp, stopStrike, strikeDamage, strikeDistance, strikeReady, strikeStep, tickCoil, unwindPose, type CoilState, type Pose, type Unwind } from "../gameplay/coil";
import { angDiff, clamp, dist, segDist } from "../gameplay/math";
import { followOffsets, sampleBody, type PathTrail } from "../gameplay/path";
import { protocolDmgMul } from "../gameplay/r12";
import { contactDue } from "../gameplay/r15";
import { heatMods } from "../gameplay/r4";
import { scaleDmgR5 } from "../gameplay/r5";
import { pushOutOfWalls, rockNear } from "../gameplay/terrain";
import type { Enemy, Game } from "./Game";
import { attackTargets } from "./bossTargets";

export interface CoilRig {
  s: CoilState;
  /** 护盾当前半径 */
  r: number;
  spiral: PathTrail | null;
  laid: boolean;
  unwind?: Unwind;
  at: { x: number; y: number };
  aim: number;
  /** 出击中已命中的目标 */
  hits: Set<number>;
  kills: number;
  sources: Map<string, number>;
  pings: { a: number; t: number }[];
  warnT: number;
  /** 蛇头实际速度，敌人预判落点用 */
  speed: number;
  lesson: "idle" | "active" | "done";
}

export function createRig(): CoilRig {
  return { s: createCoil(), r: COIL.minRadius, spiral: null, laid: false, at: { x: 0, y: 0 }, aim: 0, hits: new Set(), kills: 0, sources: new Map(), pings: [], warnT: 0, speed: 0, lesson: "idle" };
}

export function shieldCapacity(g: Game): number {
  const R = g.run!;
  return COIL.capacity * lengthMul(R.segs.length - 1) * scaleDmgR5(R.wave) * threatDmg(R.wave) * heatMods(R.heat).enemyDmg;
}

export function striking(g: Game): boolean {
  return g.coil.s.phase === "strike";
}

/** 世界坐标是否在护盾保护范围内。 */
export function underShield(g: Game, x: number, y: number, pad = 6): boolean {
  if (!shieldUp(g.coil.s)) return false;
  const h = g.run!.segs[0];
  return dist(x, y, h.x, h.y) < g.coil.r + pad;
}

/** 收身和撑盾期间锁住定向火力、准星与大招。破盾后的破绽期额外停止自主武器。 */
export function aimLocked(g: Game): boolean {
  const p = g.coil.s.phase;
  return p === "gather" || p === "hold" || p === "broken";
}

function coilAim(g: Game, want: number | null): number {
  const h = g.run!.segs[0];
  if (g.input.coilBy === "touch") return g.input.touchCoilAngle ?? g.coil.aim;
  if (g.input.coilBy === "pointer") {
    const x = (g.input.mouseX - g.viewW / 2) / g.zoom + g.cam.x - h.x;
    const y = (g.input.mouseY - g.viewH / 2) / g.zoom + g.cam.y - h.y;
    return Math.hypot(x, y) > 14 ? Math.atan2(y, x) : g.coil.aim;
  }
  return want ?? g.coil.aim;
}

function bodyLength(g: Game): number {
  const offs = followOffsets(g.run!.segs.map((s) => s.kind));
  return offs[offs.length - 1];
}

function startCoil(g: Game): void {
  const R = g.run!;
  const c = g.coil;
  const h = R.segs[0];
  const near = R.segs[Math.min(4, R.segs.length - 1)];
  const side = Math.sin(Math.atan2(near.y - h.y, near.x - h.x) - (R.heading + Math.PI)) >= 0 ? 1 : -1;
  if (c.unwind) {
    // 未展开完又按了一次时，上一帧的真实姿态就是新的收拢起点。
    const offsets = followOffsets(R.segs.map(s => s.kind));
    const length = offsets[offsets.length - 1];
    g.trail.points = R.segs.map(({ x, y }, i) => ({ x, y, s: length - offsets[i] })).reverse();
    c.unwind = undefined;
  }
  // 留出余量，盘踞中升级长出新节也有位置
  c.spiral = buildSpiral(bodyLength(g) + 240, R.heading + Math.PI, side);
  c.laid = false;
  c.aim = R.heading;
  c.r = COIL.minRadius;
  c.sources.clear();
  c.warnT = 0;
  g.audio.coilUp();
  g.fxs.ring(h.x, h.y, 0x7dffe8, 170, 60, 0.26, 0.8);
  g.noteFirstToast("coil");
}

function layCoil(g: Game): void {
  const c = g.coil;
  if (!c.spiral) return;
  const h = g.run!.segs[0];
  g.trail.points = c.spiral.points.map((p) => ({ x: p.x + h.x, y: p.y + h.y, s: p.s }));
  c.at = { x: h.x, y: h.y };
  c.spiral = null;
  c.laid = true;
}

/** 靠墙或靠边时把整团身体挪到放得下的位置，不穿进墙里。 */
function settleCoil(g: Game, dt: number): void {
  const h = g.run!.segs[0];
  const r = g.coil.r - COIL.pad;
  const free = pushOutOfWalls(g.terrain, h.x, h.y, r);
  const tx = clamp(free.x, ARENA.margin + r - 20, ARENA.width - ARENA.margin - r + 20);
  const ty = clamp(free.y, ARENA.margin + r - 20, ARENA.height - ARENA.margin - r + 20);
  const d = dist(h.x, h.y, tx, ty);
  if (d < 0.5) return;
  const k = Math.min(1, (COIL.settle * dt) / d);
  h.x += (tx - h.x) * k;
  h.y += (ty - h.y) * k;
}

function shieldRadius(g: Game): number {
  const R = g.run!;
  const c = g.coil;
  if (c.spiral) {
    const kinds = R.segs.map((s) => s.kind);
    let far = 0;
    followOffsets(kinds).forEach((d, i) => {
      const p = c.spiral!.sampleBehind(d);
      far = Math.max(far, Math.hypot(p.x, p.y) + R.segs[i].radius);
    });
    return Math.max(COIL.minRadius, far + COIL.pad) * (0.5 + 0.5 * c.s.amt);
  }
  const h = R.segs[0];
  return Math.max(COIL.minRadius, ...R.segs.map((s) => dist(s.x, s.y, h.x, h.y) + s.radius + COIL.pad));
}

function strikeStats(g: Game): number {
  return strikeDamage(g.run!.wave, g.coil.s.power, protocolDmgMul(g.dmgMul(), g.protocolMods())) * (1 + g.talent("coilStrike") / 100);
}

function launch(g: Game): void {
  const R = g.run!;
  const c = g.coil;
  const h = R.segs[0];
  const power = c.s.power;
  const level = chargeLevel(power);
  R.heading = c.aim;
  g.aimSmooth = c.aim;
  c.hits.clear();
  c.kills = 0;
  const nova = c.r + STRIKE.nova + STRIKE.novaCharge * power;
  g.bullets = g.bullets.filter((b) => !b.enemy || dist(b.x, b.y, h.x, h.y) > nova);
  for (const e of [...g.enemies]) {
    if (e.dead || e.boss || dist(e.x, e.y, h.x, h.y) > nova + e.r) continue;
    const latched = e.mind?.phase === "latched";
    if (latched) {
      e.mind!.phase = "chase";
      e.mind!.seg = undefined;
      e.stunT = Math.max(e.stunT || 0, 1.1);
    }
    const a = Math.atan2(e.y - h.y, e.x - h.x);
    g.hurtEnemy(e, latched ? e.maxHp * FOE.leech.dmg : strikeStats(g) * STRIKE.novaDamage, { src: "strike", ang: a });
    g.knockEnemy(e, a, STRIKE.knock * 0.7);
  }
  g.audio.strike(level);
  g.kickCamera(c.aim, 8 + level * 4);
  g.addShake(3 + level * 2);
  g.fxs.ring(h.x, h.y, level === 3 ? 0xf5ff3d : 0x7dffe8, c.r * 0.6, nova * 1.5, 0.34, 1, true);
  g.fxs.sparks(h.x, h.y, 0xf5ff3d, 8 + level * 6, 620, c.aim, 0.5);
  if (level >= 2) g.triggerHitstop(0.04);
}

function strikeHit(g: Game, e: Enemy, core?: Enemy): void {
  const c = g.coil;
  const h = g.run!.segs[0];
  c.hits.add(e.id);
  g.hurtEnemy(e, strikeStats(g), { core, src: "strike", ram: true, ignoreShield: true, fromX: h.x, fromY: h.y });
  const side = Math.atan2(e.y - h.y, e.x - h.x);
  g.knockEnemy(e, c.aim + clamp(angDiff(c.aim, side), -1.1, 1.1), STRIKE.knock + STRIKE.knockCharge * c.s.power);
  if (e.dead) c.kills++;
  g.audio.ram();
  if (e.boss || e.elite || e.part) g.impact("strike", 0.055, 8);
}

function land(g: Game): void {
  const c = g.coil;
  const h = g.run!.segs[0];
  if (chargeLevel(c.s.power) === 3) {
    g.explode(h.x, h.y, STRIKE.burst, strikeStats(g) * STRIKE.burstDamage, "strike");
    g.fxs.ring(h.x, h.y, 0xf5ff3d, 30, STRIKE.burst * 1.5, 0.4, 1, true);
  }
  if (c.hits.size >= 3) {
    g.triggerHighlight("ram");
    g.showBanner(c.kills ? `出击命中 ${c.hits.size} 个 · 击破 ${c.kills}` : `出击命中 ${c.hits.size} 个`);
  }
}

function beginUnwind(g: Game): void {
  layCoil(g);
  const kinds = g.run!.segs.map(s => s.kind);
  g.coil.unwind = { start: g.trail.length, anchors: sampleBody(g.trail, kinds) };
}

function broken(g: Game): void {
  beginUnwind(g);
  const c = g.coil;
  const h = g.run!.segs[0];
  g.audio.coilBreak();
  g.report("coilBreak");
  g.addShake(12);
  g.triggerHitstop(0.07);
  g.fxs.shards(h.x, h.y, 0x9ff6ff, 26, 460, 13);
  g.fxs.ring(h.x, h.y, 0xff5d3c, c.r * 0.8, c.r * 2, 0.45, 1, true);
  g.fxs.flash(h.x, h.y, 0xffb0a0, c.r * 3, 0.16);
  g.showBanner("护盾破裂");
  g.noteFirstToast("coilBreak");
}

/** 护盾吃下一次攻击。dmg 是敌方原始伤害，charge 是换得的蓄力。 */
export function shieldTake(g: Game, dmg: number, x: number, y: number, charge = 0): void {
  const c = g.coil;
  const h = g.run!.segs[0];
  const before = chargeLevel(c.s.charge);
  const a = Math.atan2(y - h.y, x - h.x);
  const ex = h.x + Math.cos(a) * c.r;
  const ey = h.y + Math.sin(a) * c.r;
  c.pings.push({ a, t: 0.28 });
  if (c.pings.length > 8) c.pings.shift();
  g.fxs.sparks(ex, ey, 0xbafcff, 5, 260, a, 1);
  if (absorb(c.s, dmg / shieldCapacity(g), charge)) {
    broken(g);
    return;
  }
  const level = chargeLevel(c.s.charge);
  g.audio.coilBlock(c.s.charge);
  if (level > before && strikeReady(c.s)) {
    g.audio.coilCharge(level);
    g.fxs.ring(h.x, h.y, 0xf5ff3d, 70, 26, 0.24, 0.9);
  }
}

export function shieldBullet(g: Game, b: { x: number; y: number; dmg: number }): void {
  g.coil.s.blocked++;
  shieldTake(g, b.dmg, b.x, b.y, COIL.chargeBullet);
}

/** 兜底：任何打到护盾内蛇节的伤害都由护盾结算，同一来源短时间只算一次。 */
export function shieldCovers(g: Game, x: number, y: number, dmg: number, from: string): boolean {
  if (!underShield(g, x, y)) return false;
  const last = g.coil.sources.get(from) ?? -Infinity;
  if (g.time - last >= COIL.sourceGap) {
    g.coil.sources.set(from, g.time);
    shieldTake(g, dmg * COIL.groundMul, x, y, 0);
  }
  return true;
}

/** 近身敌人被护盾挡在外面并弹开；水蛭能钻进来，首领推不动。返回 true 表示已处理接触。 */
export function shieldContact(g: Game, e: Enemy): boolean {
  if (!underShield(g, e.x, e.y, e.r)) return false;
  if (e.type === "leech") return true;
  const h = g.run!.segs[0];
  const a = Math.atan2(e.y - h.y, e.x - h.x);
  if (!e.boss) {
    e.x = h.x + Math.cos(a) * (g.coil.r + e.r + 1);
    e.y = h.y + Math.sin(a) * (g.coil.r + e.r + 1);
  }
  if (e.type === "bomber" || e.dmg <= 0) return true;
  const key = `${e.id}:coil`;
  if (!contactDue(g.contactClock.get(key) || -Infinity, g.time)) return true;
  g.contactClock.set(key, g.time);
  g.knockEnemy(e, a, COIL.contactKnock);
  if (g.run!.perks.thorns) g.hurtEnemy(e, 25 * g.dmgMul());
  shieldTake(g, e.dmg * COIL.contactMul, e.x, e.y, COIL.chargeContact);
  return true;
}

/** 水蛭附体时持续吸走护盾。 */
export function shieldDrain(g: Game, dt: number): void {
  if (!shieldUp(g.coil.s)) return;
  if (absorb(g.coil.s, COIL.leechDrain * dt)) broken(g);
}

export type CoilMode = "free" | "coil" | "strike";

/** 每帧最先执行：推进状态，决定本帧蛇头怎么动。 */
export function stepCoil(g: Game, want: number | null, dt: number): CoilMode {
  const R = g.run!;
  const c = g.coil;
  const h = R.segs[0];
  // 折跃门之类的瞬移：放弃盘踞，身体沿轨迹跟过去
  if (c.laid && dist(h.x, h.y, c.at.x, c.at.y) > 60) resetCoil(g, false);
  const wasLow = c.s.hp < COIL.low;
  const wasReady = strikeReady(c.s);
  const pushed = g.input.takeStickStrike();
  const release = g.input.coilBy !== "touch" || g.input.coiling ? "normal" : pushed === null ? "cancel" : "push";
  const ev = tickCoil(c.s, g.input.coiling, dt, R.segs, g.input.coilPressed, 1 + g.protocolMods().coilRegenAdd, release);
  g.input.coilPressed = false;
  if (ev === "denied" || c.s.phase === "broken") g.input.endTouchCoil(true);
  if (c.lesson === "active" && (ev === "scatter" || ev === "strike")) {
    c.lesson = "done";
    g.tutorialHint = "";
  }
  if (ev === "start") startCoil(g);
  else if (ev === "denied") {
    g.showBanner("护盾未恢复");
    g.audio.coilDenied();
  } else if (ev === "coiled") layCoil(g);
  else if (ev === "scatter") beginUnwind(g);
  else if (ev === "strike") {
    c.laid = false;
    if (release === "push" && pushed !== null) c.aim = pushed;
    launch(g);
  } else if (ev === "break") broken(g);
  for (const p of c.pings) p.t -= dt;
  if (c.pings.length && c.pings[0].t <= 0) c.pings.shift();
  if (c.s.phase !== "hold") c.laid = false;
  if (c.s.amt <= 0 && !shieldUp(c.s)) c.spiral = null;
  // 最后一帧仍需扫过剩余路程，爆震在真正抵达落点之后结算。
  if (striking(g) || ev === "land") return "strike";
  if (!shieldUp(c.s)) return "free";
  if (!wasReady && strikeReady(c.s)) {
    g.audio.coilCharge(chargeLevel(c.s.charge));
    g.fxs.ring(h.x, h.y, 0xf5ff3d, 70, 26, 0.24, 0.9);
  }
  c.aim = coilAim(g, want);
  R.heading += angDiff(R.heading, c.aim) * Math.min(1, dt * 16);
  g.aimSmooth = R.heading;
  if (c.s.hp < COIL.low) {
    c.warnT -= dt;
    if (!wasLow || c.warnT <= 0) {
      c.warnT = 0.32;
      g.audio.coilLow();
    }
  }
  return "coil";
}

/** 盘踞位移：收拢时滑停，成形后整团一起移动，身体不会沿轨迹窜动。 */
export function moveCoil(g: Game, spd: number, dt: number): void {
  const c = g.coil;
  const h = g.run!.segs[0];
  if (c.s.phase === "gather") {
    const v = spd * (1 - c.s.amt) ** 2 * dt;
    h.x = clamp(h.x + Math.cos(g.run!.heading) * v, ARENA.margin, ARENA.width - ARENA.margin);
    h.y = clamp(h.y + Math.sin(g.run!.heading) * v, ARENA.margin, ARENA.height - ARENA.margin);
  }
  if (c.s.heldT < 0.7) settleCoil(g, dt);
  g.collideHeadWalls(false);
  if (c.laid) g.trail.shift(h.x - c.at.x, h.y - c.at.y);
  else g.trail.push(h.x, h.y);
}

/** 斜着冲到场边时沿瞄准线停住，不顺着边界滑向预览以外的位置。 */
function toEdge(x: number, y: number, dx: number, dy: number): number {
  const axis = (p: number, v: number, size: number) =>
    Math.abs(v) < 1e-9 ? Infinity : ((v > 0 ? size - ARENA.margin : ARENA.margin) - p) / v;
  return Math.max(0, Math.min(axis(x, dx, ARENA.width), axis(y, dy, ARENA.height)));
}

/** 出击位移：分段扫掠，打得坏的障碍撞碎，打不坏的停下。返回落地后的普通移动时间。 */
export function moveStrike(g: Game, dt: number, speed: number): number {
  const c = g.coil;
  const h = g.run!.segs[0];
  const dx = Math.cos(c.aim);
  const dy = Math.sin(c.aim);
  const edge = toEdge(h.x, h.y, dx, dy);
  const go = Math.min(edge, strikeStep(c.s, dt, speed));
  c.s.strikeLeft -= go;
  const steps = Math.max(1, Math.ceil(go / 12));
  for (let i = 0; i < steps; i++) {
    const x0 = h.x;
    const y0 = h.y;
    h.x += (dx * go) / steps;
    h.y += (dy * go) / steps;
    const stopped = g.collideHeadWalls(false, true);
    g.trail.push(h.x, h.y);
    const hit = (e: Enemy) => segDist(e.x, e.y, x0, y0, h.x, h.y) < h.radius + STRIKE.reach + e.r;
    for (const {target, core} of attackTargets(g.enemies, g.bossParts, hit)) {
      if ((target.armT || 0) > 0 || c.hits.has(target.id)) continue;
      strikeHit(g, target, core);
    }
    if (stopped || (go === edge && i === steps - 1)) {
      c.s.strikeT = 0;
      c.s.strikeLeft = 0;
      stopStrike(c.s);
      break;
    }
  }
  if (c.s.strikeT > 0) return 0;
  land(g);
  return -c.s.strikeT;
}

/** 计算收拢与逐节牵出的姿态。展开完毕后交回常规跟随。 */
export function coilPose(g: Game): Pose[] | null {
  const c = g.coil;
  if (c.unwind) {
    const posed = unwindPose(g.trail, g.run!.segs.map(s => s.kind), c.unwind);
    if (!posed) c.unwind = undefined;
    return posed;
  }
  if (!c.spiral || c.s.amt <= 0) return null;
  const R = g.run!;
  return gatherPose(g.trail, c.spiral, R.segs.map((s) => s.kind), R.segs[0], c.s.amt, Math.max(COIL.minRadius, c.r));
}

/** 位移和身体都更新后收尾：护盾半径、固定锚点、蛇头速度。 */
export function finishCoil(g: Game, x0: number, y0: number, dt: number): void {
  const c = g.coil;
  const h = g.run!.segs[0];
  if (shieldUp(c.s)) c.r += (shieldRadius(g) - c.r) * Math.min(1, dt * 20);
  c.at = { x: h.x, y: h.y };
  c.speed += (Math.min(420, dist(h.x, h.y, x0, y0) / Math.max(dt, 1e-3)) - c.speed) * Math.min(1, dt * 10);
}

export function resetCoil(g: Game, refill: boolean): void {
  const c = g.coil;
  cancelCoil(c.s);
  c.unwind = undefined;
  c.spiral = null;
  c.laid = false;
  c.pings.length = 0;
  if (!refill) return;
  c.s.hp = 1;
  if (c.s.phase === "broken") c.s.phase = "idle";
  c.s.breakT = 0;
}

export function coilReach(g: Game): number {
  const R = g.run!;
  const h = R.segs[0];
  const dx = Math.cos(g.coil.aim);
  const dy = Math.sin(g.coil.aim);
  const reach = Math.min(strikeDistance(g.coil.s.charge, R.segs), toEdge(h.x, h.y, dx, dy));
  // 护墙能撞碎，不截断预览；岩体按蛇头半径截断。
  const blocked = (d: number) => rockNear(g.terrain, h.x + dx * d, h.y + dy * d, h.radius);
  for (let d = 0; d < reach; d += 12) {
    let hi = Math.min(d + 12, reach);
    if (!blocked(hi)) continue;
    let lo = d;
    for (let i = 0; i < 5; i++) {
      const mid = (lo + hi) / 2;
      if (blocked(mid)) hi = mid;
      else lo = mid;
    }
    return lo;
  }
  return reach;
}
