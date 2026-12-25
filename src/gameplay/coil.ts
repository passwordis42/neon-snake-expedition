/** 盘踞护盾与蓄力出击的状态机和几何，不依赖引擎。 */

import { COIL, STRIKE } from "../config/coil";
import { TRAIL } from "../config/movement";
import { SEG, type SegKind } from "../config/segments";
import { angDiff, clamp } from "./math";
import { followOffsets, gapFor, PathTrail, sampleBody } from "./path";

export type CoilPhase = "idle" | "gather" | "hold" | "strike" | "broken";
export type CoilEvent = "start" | "denied" | "coiled" | "scatter" | "strike" | "land" | "break" | "recover";

export interface CoilState {
  phase: CoilPhase;
  /** 0 展开，1 完全收拢 */
  amt: number;
  /** 护盾剩余比例 */
  hp: number;
  charge: number;
  heldT: number;
  blocked: number;
  cd: number;
  regenT: number;
  breakT: number;
  /** 本帧末的剩余时间，负值是抵达落点后可用于普通移动的时间。 */
  strikeT: number;
  strikeDur: number;
  strikeLeft: number;
  power: number;
  grace: number;
  wasHeld: boolean;
  /** 这次按键已经作废，要松开重按才能再盘踞 */
  spent: boolean;
}

export function createCoil(): CoilState {
  return { phase: "idle", amt: 0, hp: 1, charge: 0, heldT: 0, blocked: 0, cd: 0, regenT: 0, breakT: 0, strikeT: 0, strikeDur: 0, strikeLeft: 0, power: 0, grace: 0, wasHeld: false, spent: false };
}

export function shieldUp(c: CoilState): boolean {
  return c.phase === "gather" || c.phase === "hold";
}

/** 同一阈值决定瞄准线、按键提示与松开时的行为。 */
export function strikeReady(c: CoilState): boolean {
  return c.phase === "hold" && c.heldT + 1e-6 >= COIL.holdTime;
}

/** 三格蓄力，满格才有落点爆震。 */
export function chargeLevel(charge: number): 0 | 1 | 2 | 3 {
  if (charge >= 1 - 1e-6) return 3;
  if (charge >= 2 / 3) return 2;
  return charge >= 1 / 3 ? 1 : 0;
}

/** 游戏传真实编队，纯数值模拟可用不含蛇头的普通节数。 */
type StrikeBody = number | readonly { kind: SegKind; radius: number }[];

export function strikeSpan(body: StrikeBody): number {
  if (typeof body === "number") {
    return body <= 0 ? SEG.head.radius * 2 :
      SEG.head.radius + TRAIL.firstGap + TRAIL.bodyGap * (body - 1) + SEG.normal.radius;
  }
  let length = body[0].radius + body[body.length - 1].radius;
  for (let i = 1; i < body.length; i++) length += gapFor(body[i].kind, i);
  return length;
}

export function strikeDistance(charge: number, body: StrikeBody = 8): number {
  const span = strikeSpan(body);
  return span + STRIKE.clearance + clamp(charge, 0, 1) * (STRIKE.chargeDistance + STRIKE.chargeLength * span);
}

export function strikeTime(charge: number, body: StrikeBody = 8): number {
  return strikeDistance(charge, body) / STRIKE.meanSpeed;
}

/** 余弦减速到普通移速。积分求本帧占剩余路程的比例，变帧率、跨水面也不漂移落点。 */
export function strikeStep(c: CoilState, dt: number, speed: number): number {
  if (c.strikeT <= 0) return c.strikeLeft;
  const scale = c.strikeDur / Math.PI;
  const remaining = (t: number) => STRIKE.meanSpeed * t - (STRIKE.meanSpeed - speed) * scale * Math.sin(t / scale);
  return c.strikeLeft * (1 - remaining(c.strikeT) / remaining(c.strikeT + dt));
}

export function strikeDamage(wave: number, charge: number, dmgMul: number): number {
  return (STRIKE.damage + STRIKE.damagePerWave * Math.max(0, wave)) * (1 + STRIKE.chargeMul * clamp(charge, 0, 1)) * dmgMul;
}

/** 长身体换来更厚的护盾，segs 不含蛇头。 */
export function lengthMul(segs: number): number {
  return COIL.lengthBase + COIL.lengthAdd * Math.max(0, segs);
}

/** 障碍默认可以撞碎；带 indestructible 的会把冲刺和出击挡停。 */
export function blocksCharge(o: object): boolean {
  return (o as { indestructible?: boolean }).indestructible === true;
}

function breakShield(c: CoilState): void {
  c.hp = 0;
  c.phase = "broken";
  c.breakT = COIL.breakT;
  c.charge = 0;
  c.heldT = 0;
}

/** 护盾承伤，amount 是占总容量的比例。返回 true 表示这一下打爆了护盾。 */
export function absorb(c: CoilState, amount: number, charge = 0): boolean {
  if (!shieldUp(c) || amount <= 0) return false;
  c.hp -= amount;
  if (c.hp <= 1e-6) {
    breakShield(c);
    return true;
  }
  c.charge = Math.min(1, c.charge + charge);
  return false;
}

export function stopStrike(c: CoilState): void {
  c.phase = "idle";
  c.cd = COIL.cooldown;
  c.regenT = COIL.regenDelay;
}

export function tickCoil(
  c: CoilState, pressed: boolean, dt: number, body: StrikeBody = 8, pressedAgain = false, regenMul = 1,
  release: "normal" | "push" | "cancel" = "normal",
): CoilEvent | null {
  // 触屏轻点的按下、抬起可能都发生在相邻两帧之间。
  const fresh = pressedAgain || (pressed && !c.wasHeld);
  c.wasHeld = pressed;
  if (!pressed || fresh) c.spent = false;
  c.cd = Math.max(0, c.cd - dt);
  // 右侧盘踞键松开时已经确定发射或取消，取消时不能在暂停宽限期结束后自动发射。
  if (pressed || release !== "normal") c.grace = 0;
  else if (c.grace > 0) c.grace = Math.max(0, c.grace - dt);
  const held = pressed || c.grace > 0;

  if (c.phase === "strike") {
    c.strikeT -= dt;
    if (c.strikeT > 1e-9) return null;
    c.strikeT = Math.min(0, c.strikeT);
    stopStrike(c);
    return "land";
  }
  if (c.phase === "broken") {
    c.amt = 0;
    if (pressed) c.spent = true;
    c.breakT -= dt;
    if (c.breakT > 0) return null;
    c.breakT = 0;
    c.phase = "idle";
    return "recover";
  }
  if (c.phase === "idle") {
    c.amt = 0;
    c.regenT = Math.max(0, c.regenT - dt);
    if (c.regenT <= 0) c.hp = Math.min(1, c.hp + COIL.regen * dt * regenMul);
    if (!(pressed || fresh) || c.spent || c.cd > 0) return null;
    if (c.hp < COIL.startMin) {
      c.spent = true;
      return fresh ? "denied" : null;
    }
    c.phase = "gather";
    c.hp -= COIL.startCost;
    c.heldT = pressed ? dt : 0;
    c.amt = Math.min(1, dt / COIL.gather);
    c.charge = COIL.holdMax * Math.min(1, c.heldT / COIL.holdTime);
    c.blocked = 0;
    return "start";
  }

  c.hp -= COIL.drain * dt;
  if (c.hp <= 0) {
    breakShield(c);
    return "break";
  }
  if (pressed) {
    const prev = Math.min(c.heldT, COIL.holdTime);
    c.heldT += dt;
    const elapsed = Math.min(c.heldT, COIL.holdTime) - prev;
    c.charge = Math.min(1, c.charge + COIL.holdMax * elapsed / COIL.holdTime);
    if (c.heldT + 1e-6 >= COIL.holdTime) c.charge = Math.max(c.charge, COIL.holdMax);
  }
  if (c.phase === "gather") {
    // 松开不会逆放收拢动画。先把整条蛇放进盘踞轨迹，再由蛇头牵出。
    c.amt = Math.min(1, c.amt + dt / COIL.gather);
    if (c.amt < 1 - 1e-6) return null;
    c.amt = 1;
    c.phase = "hold";
    if (held) return "coiled";
  }
  if (held) return null;
  if (release === "cancel" || !strikeReady(c)) {
    c.phase = "idle";
    c.amt = 0;
    c.charge = 0;
    c.heldT = 0;
    c.cd = COIL.dodgeCooldown;
    c.regenT = COIL.regenDelay;
    return "scatter";
  }
  c.phase = "strike";
  c.amt = 0;
  c.power = c.charge;
  c.strikeLeft = strikeDistance(c.charge, body);
  c.strikeDur = c.strikeLeft / STRIKE.meanSpeed;
  c.strikeT = c.strikeDur - dt;
  c.charge = 0;
  return "strike";
}

/** 传送、换场等位置突变时放弃当前盘踞，护盾余量保留。 */
export function cancelCoil(c: CoilState): void {
  if (c.phase !== "broken") c.phase = "idle";
  c.amt = 0;
  c.charge = 0;
  c.heldT = 0;
  c.grace = 0;
  c.strikeT = 0;
  c.strikeLeft = 0;
}

/** 以蛇头为原点的螺旋轨迹，弧长与身体间距一致，写回轨迹后能直接被跟随算法展开。 */
export function buildSpiral(length: number, start: number, dir: 1 | -1): PathTrail {
  const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  let th = 0;
  let acc = 0;
  let px = 0;
  let py = 0;
  while (acc < length && pts.length < 1200) {
    const slope = (COIL.inner / 0.45) * Math.exp(-th / 0.45) + COIL.pitch / (Math.PI * 2);
    const rNow = COIL.inner * (1 - Math.exp(-th / 0.45)) + (COIL.pitch * th) / (Math.PI * 2);
    th += 5 / Math.hypot(slope, rNow);
    const r = COIL.inner * (1 - Math.exp(-th / 0.45)) + (COIL.pitch * th) / (Math.PI * 2);
    const a = start + dir * th;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    acc += Math.hypot(x - px, y - py);
    px = x;
    py = y;
    pts.push({ x, y });
  }
  const trail = new PathTrail();
  for (let i = pts.length - 1; i >= 0; i--) trail.push(pts[i].x, pts[i].y);
  return trail;
}

export interface Pose {
  x: number;
  y: number;
  ang: number;
}

const smooth = (k: number): number => {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
};

/** 收拢过程：各节先沿自己走过的路滑向蛇头，靠近后再落进螺旋位，避免横穿墙体。 */
export function gatherPose(trail: PathTrail, spiral: PathTrail, kinds: SegKind[], head: { x: number; y: number }, amt: number, reach: number): Pose[] {
  const e = smooth(amt);
  const ramp = smooth(amt / 0.35);
  return followOffsets(kinds).map((d) => {
    const rem = d * (1 - e);
    const a = trail.sampleBehind(rem);
    const b = spiral.sampleBehind(d);
    const w = ramp * clamp(1 - rem / (reach * 1.5), 0, 1);
    return {
      x: a.x + (head.x + b.x - a.x) * w,
      y: a.y + (head.y + b.y - a.y) * w,
      ang: a.ang + angDiff(a.ang, b.ang) * w,
    };
  });
}

/** 短按松手后的盘踞原点与各节位置，展开进度只取决于蛇头实际走过的路程。 */
export interface Unwind {
  start: number;
  anchors: Pose[];
}

export function unwindSpeed(trail: PathTrail, unwind?: Unwind): number {
  if (!unwind) return 1;
  return COIL.exitSpeed + (1 - COIL.exitSpeed) * smooth((trail.length - unwind.start) / COIL.exitRamp);
}

/**
 * 到达牵引点的节跟随新轨迹。尚未被牵动的节钉在盘踞原位，余量不足时才滑向圆心。
 * 相邻节之间最多拉开一个正常节距，转弯时也不会有节被甩回盘踞前的旧轨迹。
 */
export function unwindPose(trail: PathTrail, kinds: SegKind[], unwind: Unwind): Pose[] | null {
  const travel = Math.max(0, trail.length - unwind.start);
  const offsets = followOffsets(kinds);
  if (travel >= offsets[offsets.length - 1]) return null;
  const posed = sampleBody(trail, kinds);
  const origin = unwind.anchors[0];
  for (let i = 1; i < posed.length; i++) {
    const left = offsets[i] - travel;
    if (left <= 0) continue;
    const anchor = unwind.anchors[i] ?? trail.sampleBehind(travel + offsets[i]);
    const x = anchor.x - origin.x;
    const y = anchor.y - origin.y;
    const k = Math.min(1, left / Math.max(1, Math.hypot(x, y)));
    const prev = posed[i - 1];
    const p = posed[i];
    p.x = origin.x + x * k;
    p.y = origin.y + y * k;
    const dx = prev.x - p.x;
    const dy = prev.y - p.y;
    const gap = Math.hypot(dx, dy);
    const maxGap = offsets[i] - offsets[i - 1];
    if (gap > maxGap) {
      p.x = prev.x - dx * maxGap / gap;
      p.y = prev.y - dy * maxGap / gap;
    }
    p.ang = anchor.ang + angDiff(anchor.ang, Math.atan2(dy, dx)) * (1 - k);
  }
  return posed;
}

/** 去掉落在安全通道里的弹道，通道随预警一起显示。 */
export function carveLane(dirs: number[], lane: number, half: number): number[] {
  return dirs.filter((a) => Math.abs(angDiff(a, lane)) > half);
}
