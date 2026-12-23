/** R15：评审落地的纯函数。流程、盘绕、报价、首领计划和结算都从这里读同一份规则。 */

import { branchesFor, type BranchSlot } from "../config/branches";
import { CAMPAIGN, type PocketId } from "../config/campaign";
import { COIL } from "../config/movement";
import { eliteChance } from "../config/r3";
import { ROUTES, type RouteId } from "../config/r4";
import {
  BLADE_HIT,
  BOSS_PLAN,
  BUILD,
  CHARGER,
  CONTACT,
  DAILY_STREAM,
  DARK_ENEMY_OUTLINE,
  DARK_OUTLINE_ALPHA,
  HEAD_MARK,
  SMALL_COIL,
  SPAWN_SAFE,
  SUMMONER,
  VISUAL,
} from "../config/r15";
import { WEAPONS, type WeaponId } from "../config/weapons";
import { detectCoilFromBody, detectSmallCoil, diagnoseCoil, projectTrail, type CoilHit } from "./coil";
import { dist } from "./math";
import { mulberry32, shopRerollCost } from "./r8";
import { hashDateSeed } from "./r10";
import { shopRerollWithProtocol, type ProtocolMods } from "./r12";
import { shopPriceOf } from "./r4";

export interface BranchJob {
  segId: number;
  slot: BranchSlot;
}

export interface BranchSeg {
  id: number;
  weaponId: WeaponId | null;
  kind: string;
}

export function prunePendingBranches(segs: BranchSeg[], pending: BranchJob[]): BranchJob[] {
  return pending.filter((job) => {
    const seg = segs.find((s) => s.id === job.segId);
    if (!seg || !seg.weaponId) return false;
    if (WEAPONS[seg.weaponId]?.evo) return false;
    return branchesFor(seg.weaponId, job.slot).length > 0;
  });
}

export function branchOptionsOrSkip(weaponId: WeaponId | null | undefined, slot: BranchSlot) {
  if (!weaponId || WEAPONS[weaponId]?.evo) return [];
  return branchesFor(weaponId, slot);
}

export type PocketSource = "wave" | "combat";

export interface PocketSession {
  type: PocketId;
  t: number;
  won: boolean;
  source: PocketSource;
  wave: number;
  waveT: number;
  phase: "fight" | "rest";
}

export function pocketExitPlan(session: PocketSession): { phase: "fight" | "rest"; restoreWave: boolean; startWave: boolean } {
  if (session.source === "wave") return { phase: "rest", restoreWave: false, startWave: false };
  return { phase: "fight", restoreWave: true, startWave: false };
}

export function shopRerollQuote(opts: {
  heat: number;
  paidCount: number;
  free: number;
  protocol: ProtocolMods;
}): { cost: number; free: boolean; label: string } {
  if (opts.free > 0) return { cost: 0, free: true, label: `免费刷新 (${opts.free})` };
  const cost = shopRerollWithProtocol(shopRerollCost(opts.heat, opts.paidCount), opts.protocol);
  return { cost, free: false, label: `刷新商店 ${cost}` };
}

export function applyShopReroll(opts: {
  gold: number;
  free: number;
  paidCount: number;
  quote: { cost: number; free: boolean };
}): { gold: number; free: number; paidCount: number; ok: boolean } {
  if (opts.quote.free) {
    if (opts.free <= 0) return { ...opts, ok: false };
    return { gold: opts.gold, free: opts.free - 1, paidCount: opts.paidCount, ok: true };
  }
  if (opts.gold < opts.quote.cost) return { ...opts, ok: false };
  return { gold: opts.gold - opts.quote.cost, free: opts.free, paidCount: opts.paidCount + 1, ok: true };
}

export function shopWeaponPrice(wave: number, heat: number, shopDiscount: boolean): number {
  return shopPriceOf(wave, heat, shopDiscount);
}

export interface RouteFlags {
  eliteZone: boolean;
  repairZone: boolean;
  shopDiscount: boolean;
  nextWaveBlackMarket: boolean;
  shopFreeRefresh: number;
}

export function applyRouteFlags(id: RouteId, free: number): RouteFlags {
  return {
    eliteZone: id === "elite_zone",
    repairZone: id === "repair_zone",
    shopDiscount: id === "black_market_zone",
    nextWaveBlackMarket: id === "black_market_zone",
    shopFreeRefresh: id === "black_market_zone" ? Math.max(free, 1) : free,
  };
}

export function clearWaveRouteFlags(flags: RouteFlags): RouteFlags {
  return { ...flags, eliteZone: false, repairZone: false, nextWaveBlackMarket: false };
}

export function clearShopDiscount(flags: RouteFlags): RouteFlags {
  return { ...flags, shopDiscount: false };
}

export function eliteRouteDeliverable(wave: number, heat: number): boolean {
  return eliteChance(wave, heat) > 0;
}

export function filterRoutePool(pool: RouteId[], wave: number, heat: number): RouteId[] {
  if (eliteRouteDeliverable(wave, heat)) return pool;
  return pool.filter((id) => id !== "elite_zone");
}

export function eliteRouteCopy(wave: number, heat: number): { risk: string; reward: string; guaranteed: boolean } {
  const base = ROUTES.elite_zone;
  if (eliteRouteDeliverable(wave, heat)) return { risk: base.risk, reward: base.reward, guaranteed: false };
  return {
    risk: "本波常规精英率为 0，改为保底 1 支有预告的精英小队",
    reward: base.reward,
    guaranteed: true,
  };
}

export function actualDashActive(energy: number, locked: boolean, want: boolean, canDashFn: (e: number, l: boolean, w: boolean) => boolean): boolean {
  return canDashFn(energy, locked, want);
}

export function contactDue(lastHitAt: number, now: number, interval: number = CONTACT.interval): boolean {
  return now - lastHitAt >= interval - 1e-6;
}

export function simulateContactDamage(hz: number, seconds: number, perHit: number, interval = CONTACT.interval): number {
  const dt = 1 / hz;
  let t = 0;
  let last = -Infinity;
  let dmg = 0;
  while (t < seconds - 1e-9) {
    if (contactDue(last, t, interval)) {
      dmg += perHit;
      last = t;
    }
    t += dt;
  }
  return dmg;
}

export function bladeArray(opts: {
  x: number;
  y: number;
  time: number;
  count: number;
  radius: number;
}): { x: number; y: number; ang: number }[] {
  const n = Math.max(1, opts.count);
  return Array.from({ length: n }, (_, k) => {
    const ang = opts.time * 5 + k * ((Math.PI * 2) / n);
    return { x: opts.x + Math.cos(ang) * opts.radius, y: opts.y + Math.sin(ang) * opts.radius, ang };
  });
}

export function bladeCount(weaponId: string, lv: number, extra = 0): number {
  if (weaponId === "thousand") return 6 + extra;
  return 1 + Math.floor(lv / 2) + extra;
}

export function enemyDisplayWidth(type: string, collisionR: number, boss = false): number {
  if (boss) return VISUAL.beetleWidth;
  if (type === "beetle") return VISUAL.beetleWidth;
  return Math.round(collisionR * 2 * VISUAL.enemyScale);
}

export function pickupDisplayWidth(kind: string): number {
  if (kind === "apple") return VISUAL.appleWidth;
  if (kind === "crate" || kind === "relic") return VISUAL.crateWidth;
  return VISUAL.gemWidth;
}

export function needsDarkOutline(type: string): boolean {
  return (DARK_ENEMY_OUTLINE as readonly string[]).includes(type);
}

export function outlineWidth(phone: boolean): number {
  return phone ? VISUAL.outlinePhone : VISUAL.outlineDesktop;
}

export function darkOutlineAlpha(): number {
  return DARK_OUTLINE_ALPHA;
}

/** 长条敌人用贴合精灵的椭圆，其余暗色敌人用略收的圆，避免空出一大圈白边。 */
export function darkOutlineRadii(type: string, displayWidth: number, collisionR: number): { rx: number; ry: number } {
  if (type === "worm") return { rx: displayWidth * 0.46, ry: displayWidth * 0.15 };
  if (type === "sniperE") return { rx: displayWidth * 0.46, ry: displayWidth * 0.19 };
  const rad = Math.max(collisionR + 3, displayWidth * 0.44);
  return { rx: rad, ry: rad };
}

export function headMarkPoints(x: number, y: number, heading: number): {
  tip: { x: number; y: number };
  left: { x: number; y: number };
  right: { x: number; y: number };
} {
  const fx = Math.cos(heading);
  const fy = Math.sin(heading);
  const px = -fy;
  const py = fx;
  return {
    tip: { x: x + fx * HEAD_MARK.tip, y: y + fy * HEAD_MARK.tip },
    left: { x: x + fx * HEAD_MARK.base + px * HEAD_MARK.half, y: y + fy * HEAD_MARK.base + py * HEAD_MARK.half },
    right: { x: x + fx * HEAD_MARK.base - px * HEAD_MARK.half, y: y + fy * HEAD_MARK.base - py * HEAD_MARK.half },
  };
}

export function shopRerollButtonParts(quote: { cost: number; free: boolean; label: string }): {
  text: string;
  showGold: boolean;
  cost: number;
} {
  if (quote.free) return { text: quote.label, showGold: false, cost: 0 };
  return { text: "刷新商店", showGold: true, cost: quote.cost };
}

export function settleWeaponRows<T extends { id: string }>(rows: T[], topIds: Iterable<string>): T[] {
  const skip = new Set(topIds);
  return rows.filter((row) => !skip.has(row.id));
}

export interface CoilAttempt {
  large: CoilHit | null;
  small: CoilHit | null;
  waitLarge: boolean;
  projected: { x: number; y: number }[];
}

export function resolveCoilAttempt(opts: {
  body: { x: number; y: number }[];
  trail: { x: number; y: number }[];
  largeCd: number;
  smallCd: number;
  minArea: number;
  turning: boolean;
  hasTarget: boolean;
  largeWaitT: number;
}): CoilAttempt {
  const projected = opts.turning && opts.hasTarget ? projectTrail(opts.trail) : [];
  const large = opts.largeCd <= 0 ? detectCoilFromBody(opts.body, COIL.minSegments, opts.minArea, COIL.closeDist) : null;
  const nearLarge = !!detectCoilFromBody(opts.body, COIL.minSegments, opts.minArea * 0.92, COIL.closeDist + 10);
  const waitLarge = !large && nearLarge && opts.largeWaitT < SMALL_COIL.largeWait;
  const smallBody = projected.length >= SMALL_COIL.samples ? [...opts.body.slice(0, 1), ...projected.slice().reverse()] : projected;
  const small =
    !large && !waitLarge && opts.smallCd <= 0 && smallBody.length >= SMALL_COIL.minIndexGap + 1
      ? detectSmallCoil(smallBody)
      : null;
  return { large, small, waitLarge, projected };
}

export function coilHudLabel(body: { x: number; y: number }[], coilCd: number, minArea: number, smallCd: number, smallReady: boolean): string {
  const d = diagnoseCoil(body, coilCd, minArea);
  if (d.ready) return "盘绕绞杀 就绪";
  if (coilCd > 0) return "盘绕绞杀 " + coilCd.toFixed(1) + "s";
  if (smallReady && smallCd <= 0) return "小环回收 就绪";
  if (smallCd > 0 && body.length < 18) return "小环回收 " + smallCd.toFixed(1) + "s";
  return "盘绕绞杀 " + d.reason;
}

export function coilResultText(hits: number, kills: number): string {
  if (hits <= 0) return "";
  if (kills <= 0) return `命中 ${hits}`;
  return `命中 ${hits} · 击破 ${kills}`;
}

export function emptyCoilCelebrates(): boolean {
  return false;
}

export interface AttackPlan {
  kind: string;
  dirs: number[];
  spd: number;
  radius: number;
  duration: number;
  lockAt: number;
  originX: number;
  originY: number;
  count: number;
}

export function furnacePlan(p2: boolean, originX: number, originY: number, startAng: number): AttackPlan {
  const count = p2 ? 14 : 10;
  const dirs = Array.from({ length: count }, (_, i) => startAng + (i / count) * Math.PI * 2);
  return { kind: "furnace", dirs, spd: 160, radius: 6, duration: 3.2, lockAt: BOSS_PLAN.lockTail, originX, originY, count };
}

export function starPlan(p2: boolean, originX: number, originY: number, startAng: number): AttackPlan {
  const count = p2 ? 6 : 4;
  const dirs = Array.from({ length: count }, (_, i) => startAng + (i / count) * Math.PI * 2);
  return { kind: "star", dirs, spd: 170, radius: 6, duration: 3, lockAt: BOSS_PLAN.lockTail, originX, originY, count };
}

export function laserPlan(p2: boolean, originX: number, originY: number, aim: number, time: number): AttackPlan {
  const count = p2 ? 4 : 3;
  const base = p2 ? time : aim;
  const dirs = Array.from({ length: count }, (_, i) => base + i * ((Math.PI * 2) / count));
  return { kind: "laser", dirs, spd: 260, radius: 7, duration: 2.4, lockAt: BOSS_PLAN.lockTail, originX, originY, count };
}

export function chargePlan(originX: number, originY: number, dir: number, distPx = BOSS_PLAN.beetleCharge): AttackPlan {
  return {
    kind: "charge",
    dirs: [dir],
    spd: distPx / 0.7,
    radius: 18,
    duration: 0.7,
    lockAt: BOSS_PLAN.lockTail,
    originX,
    originY,
    count: 1,
  };
}

export function advancePlanShots(plan: AttackPlan, dt: number): { x: number; y: number; dir: number }[] {
  return plan.dirs.map((dir) => ({
    x: plan.originX + Math.cos(dir) * plan.spd * dt,
    y: plan.originY + Math.sin(dir) * plan.spd * dt,
    dir,
  }));
}

export function plansMatch(warn: AttackPlan, fire: AttackPlan): boolean {
  if (warn.count !== fire.count || warn.dirs.length !== fire.dirs.length) return false;
  return warn.dirs.every((d, i) => Math.abs(d - fire.dirs[i]) < 1e-6);
}

export function ventCenter(h: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  return { x: h.x + h.w / 2, y: h.y + h.h / 2 };
}

export interface SpawnQuery {
  x: number;
  y: number;
  headX: number;
  headY: number;
  body: { x: number; y: number; radius: number }[];
  enemyR: number;
}

export function spawnTooClose(q: SpawnQuery): boolean {
  if (dist(q.x, q.y, q.headX, q.headY) < q.enemyR + 22 + SPAWN_SAFE.pad) return true;
  return q.body.some((s) => dist(q.x, q.y, s.x, s.y) < q.enemyR + s.radius + 8);
}

export function pickSafeSpawn(
  candidate: { x: number; y: number },
  retry: (i: number) => { x: number; y: number },
  query: Omit<SpawnQuery, "x" | "y">,
): { x: number; y: number; telegraph: boolean } {
  let p = candidate;
  for (let i = 0; i < SPAWN_SAFE.retries; i++) {
    if (!spawnTooClose({ ...query, x: p.x, y: p.y })) return { ...p, telegraph: false };
    p = retry(i);
  }
  return { ...p, telegraph: true };
}

export type ChargerPhase = "chase" | "aim" | "lock" | "dash" | "stun";

export interface ChargerState {
  phase: ChargerPhase;
  t: number;
  dir: number;
  traveled: number;
}

export function tickCharger(state: ChargerState, distToHead: number, aimDir: number, dt: number, hitWall: boolean): ChargerState {
  const next = { ...state };
  if (next.phase === "stun") {
    next.t -= dt;
    if (next.t <= 0) return { phase: "chase", t: 0, dir: aimDir, traveled: 0 };
    return next;
  }
  if (next.phase === "dash") {
    next.traveled += CHARGER.speed * dt;
    if (hitWall) return { phase: "stun", t: CHARGER.stun, dir: next.dir, traveled: next.traveled };
    if (next.traveled >= CHARGER.dash) return { phase: "chase", t: 0, dir: next.dir, traveled: 0 };
    return next;
  }
  if (next.phase === "aim" || next.phase === "lock") {
    next.t -= dt;
    if (next.phase === "aim" && next.t <= CHARGER.lock) {
      next.phase = "lock";
    } else if (next.phase === "aim") {
      next.dir = aimDir;
    }
    if (next.t <= 0) return { phase: "dash", t: 0, dir: next.dir, traveled: 0 };
    return next;
  }
  if (distToHead >= CHARGER.minDist && distToHead <= CHARGER.maxDist) {
    return { phase: "aim", t: CHARGER.aim, dir: aimDir, traveled: 0 };
  }
  return { phase: "chase", t: 0, dir: aimDir, traveled: 0 };
}

export interface SummonerState {
  windup: number;
  live: number;
  marks: { x: number; y: number }[];
}

export function tickSummoner(state: SummonerState, dt: number, interrupted: boolean): { state: SummonerState; spawn: number } {
  if (interrupted) return { state: { ...state, windup: 0, marks: [] }, spawn: 0 };
  if (state.live >= SUMMONER.cap) return { state: { ...state, windup: 0 }, spawn: 0 };
  const windup = state.windup > 0 ? state.windup - dt : SUMMONER.windup;
  if (state.windup > 0 && windup <= 0) {
    const spawn = Math.min(SUMMONER.count, SUMMONER.cap - state.live);
    return { state: { windup: 0, live: state.live + spawn, marks: [] }, spawn };
  }
  return { state: { ...state, windup }, spawn: 0 };
}

export function dailyStreams(date: string): { spawn: () => number; loot: () => number; shop: () => number; seed: number } {
  const seed = hashDateSeed(date) || 1;
  return {
    seed,
    spawn: mulberry32(seed ^ DAILY_STREAM.spawn),
    loot: mulberry32(seed ^ DAILY_STREAM.loot),
    shop: mulberry32(seed ^ DAILY_STREAM.shop),
  };
}

export function dailyRank(a: { wave: number; score: number; time: number }, b: { wave: number; score: number; time: number }): number {
  if (a.wave !== b.wave) return b.wave - a.wave;
  if (a.score !== b.score) return b.score - a.score;
  return a.time - b.time;
}

export interface RunRewardState {
  campaignCleared: boolean;
  endless: boolean;
  endlessWaves: number;
  claimedCampaign: boolean;
  claimedEndless: boolean;
}

export function settleWinFlag(state: RunRewardState, dyingWave: number): boolean {
  if (state.campaignCleared) return true;
  if (state.endless && dyingWave >= CAMPAIGN && state.campaignCleared) return true;
  return false;
}

export function campaignClearBonus(state: RunRewardState, win: boolean): number {
  if (!win || state.claimedCampaign || !state.campaignCleared) return 0;
  return 120;
}

export function frontMeleeMul(index: number, weaponId: WeaponId | null): number {
  if (!weaponId || index < 1 || index > 3) return 1;
  if (WEAPONS[weaponId]?.melee || weaponId === "shotgun" || weaponId === "flamer" || weaponId === "blade") return 1 + BUILD.frontMeleeBonus;
  return 1;
}

export function rearWeaponMul(index: number): number {
  return index >= BUILD.rearStart ? 1 + BUILD.rearBonus : 1;
}

export function kineticCount(ids: (WeaponId | null)[]): number {
  return ids.reduce((n, id) => n + (id && WEAPONS[id]?.school === "kinetic" ? (WEAPONS[id].evo ? 2 : 1) : 0), 0);
}

export function previewAppleTarget(
  segs: { kind: string; hp: number; maxHp: number; paralyzed: boolean; weaponId: WeaponId | null }[],
  heal: number,
): string {
  const head = segs[0];
  if (head && head.hp < head.maxHp) return "优先修复蛇头";
  const para = segs.findIndex((s, i) => i > 0 && s.paralyzed && (s.kind === "weapon" || s.kind === "ultimate"));
  if (para >= 0) {
    const s = segs[para];
    const need = s.maxHp * (s.kind === "ultimate" ? 0.35 : 0.3);
    if (s.hp + heal >= need) return `这颗能重启第 ${para} 节`;
  }
  return "优先修复蛇头";
}

export function chapterEncounter(wave: number): { type: string; note: string }[] {
  if (wave === 2) return [{ type: "charger", note: "短冲锋" }];
  if (wave === 3) return [{ type: "runner", note: "双方向夹击" }, { type: "runner", note: "双方向夹击" }];
  if (wave === 5) return [{ type: "runner", note: "疾行者进入电容" }];
  if (wave === 6) return [{ type: "shielder", note: "喷口外侧举盾" }, { type: "shooter", note: "外线射手" }];
  if (wave === 10) return [{ type: "sniperE", note: "入口狙击" }, { type: "splitter", note: "出口分裂" }];
  if (wave === 15) return [{ type: "summoner", note: "盾后召唤" }, { type: "medicDrone", note: "维修机" }, { type: "shielder", note: "盾卫" }];
  return [];
}

export function nextChapterHint(wave: number): string {
  if (wave === 4) return "下一章关键机关：热能喷口。推荐练习：冲刺过喷口，或绕后让追兵站在喷发处。";
  if (wave === 9) return "下一章关键机关：成对折跃门。推荐练习：钻门躲狙击，但会放弃当前围圈。";
  if (wave === 14) return "下一章关键机关：重力奇点锚。推荐练习：先借引力把小队拉到一起再收圈。";
  return "";
}

export function settlementRecap(log: {
  lastHit?: string;
  downSeg?: number;
  downT?: number;
  coilHits: number;
  coilKills: number;
  shieldReady: boolean;
}): string {
  const bits: string[] = [];
  if (log.downSeg && (log.downT || 0) > 0) bits.push(`第 ${log.downSeg} 节停火了 ${Math.round(log.downT || 0)} 秒`);
  if (log.lastHit) bits.push(`最后一击来自${log.lastHit}${log.shieldReady ? "，当时护盾可用" : ""}`);
  if (log.coilHits > 0) bits.push(`合环命中 ${log.coilHits} · 击破 ${log.coilKills}`);
  return bits.join("。") || "本局没有足够的受击记录，无法判断死因。";
}

export function trialCannotSell(trial: boolean): boolean {
  return trial;
}

export { SMALL_COIL, CONTACT, BLADE_HIT, CHARGER, SUMMONER, VISUAL, HEAD_MARK, DARK_OUTLINE_ALPHA };
