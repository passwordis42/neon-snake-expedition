import { ARENA } from "../config/movement";
import { ELITE_AFFIXES, type EliteAffix } from "../config/r3";
import {
  ELEMENT_WEAPONS,
  EVENT_IDS,
  EVENT_RULES,
  HEAT_LEVELS,
  MELEE_WEAPONS,
  PRESET_IDS,
  REAR_WEAPONS,
  RIFT_POCKETS,
  ROUTE_IDS,
  type EventId,
  type HeatLevel,
  type PresetId,
  type RouteId,
} from "../config/r4";
import type { PocketId } from "../config/campaign";
import { WEAPONS, computeSynergy, weaponSchool, type WeaponId } from "../config/weapons";
import { HEALTHY_ROUTE_POOL } from "../config/r9";
import type { SegKind } from "../config/segments";

export interface HeatMods {
  level: number;
  shotSpd: number;
  bossHp: number;
  bossPartHp: number;
  appleHeal: number;
  appleInterval: number;
  eliteRateAdd: number;
  eliteStartWave: number;
  enemyHp: number;
  hazardFreq: number;
  doubleAffix: boolean;
  shopCost: number;
  bossP2Ratio: number;
  headInvuln: number;
  enemyDmg: number;
  soulMul: number;
}

export function clampHeat(n: number): HeatLevel {
  const v = Math.max(0, Math.min(10, Math.floor(n)));
  return v as HeatLevel;
}

export function heatMods(level: number): HeatMods {
  const lv = clampHeat(level);
  const soul = HEAT_LEVELS[lv]?.soul ?? 0;
  return {
    level: lv,
    shotSpd: lv >= 1 ? 1.2 : 1,
    bossHp: lv >= 2 ? 1.25 : 1,
    bossPartHp: lv >= 2 ? 1.2 : 1,
    appleHeal: lv >= 3 ? 0.85 : 1,
    appleInterval: lv >= 3 ? 1.15 : 1,
    eliteRateAdd: lv >= 4 ? 0.1 : 0,
    eliteStartWave: lv >= 4 ? 2 : 3,
    enemyHp: lv >= 5 ? 1.3 : 1,
    hazardFreq: lv >= 6 ? 1.35 : 1,
    doubleAffix: lv >= 7,
    shopCost: lv >= 8 ? 1.35 : 1,
    bossP2Ratio: lv >= 9 ? 0.65 : 0.5,
    headInvuln: lv >= 10 ? 0.34 : 0.45,
    enemyDmg: lv >= 10 ? 1.2 : 1,
    soulMul: 1 + soul / 100,
  };
}

export function unlockedHeat(wins: number, heatMax: number, heatTest: boolean): number {
  if (heatTest) return 10;
  return Math.max(0, Math.min(10, Math.max(heatMax, wins > 0 ? Math.min(10, wins) : 0)));
}

export interface FormSeg {
  kind: SegKind;
  weaponId: WeaponId | null;
}

function isHeavy(s: FormSeg): boolean {
  return s.kind === "heavy";
}

function isWeapon(s: FormSeg): boolean {
  return (s.kind === "weapon" || s.kind === "ultimate") && !!s.weaponId;
}

function meleeScore(s: FormSeg): number {
  if (!s.weaponId) return 0;
  if (MELEE_WEAPONS.includes(s.weaponId) || WEAPONS[s.weaponId].melee) return 3;
  return 0;
}

function rearScore(s: FormSeg): number {
  if (!s.weaponId) return 0;
  if (REAR_WEAPONS.includes(s.weaponId) || WEAPONS[s.weaponId].rear) return 3;
  return 0;
}

export function pairKey(a: WeaponId, b: WeaponId): string {
  const ice = (id: WeaponId) => WEAPONS[id].fx === "frost" || id === "zero";
  const bolt = (id: WeaponId) => WEAPONS[id].fx === "lightning" || id === "stormgun";
  const fire = (id: WeaponId) => WEAPONS[id].fx === "fire" || id === "dragon";
  const tox = (id: WeaponId) => WEAPONS[id].fx === "poison" || id === "plague";
  if ((ice(a) && bolt(b)) || (bolt(a) && ice(b))) return "superconduct";
  if ((fire(a) && tox(b)) || (tox(a) && fire(b))) return "detonate";
  if (weaponSchool(a) === weaponSchool(b)) return "school";
  return "";
}

export function adjacencyScore(segs: FormSeg[]): number {
  let score = 0;
  for (let i = 1; i < segs.length; i++) {
    const a = segs[i - 1]?.weaponId;
    const b = segs[i]?.weaponId;
    if (!a || !b) continue;
    const syn = computeSynergy(i, b, a, segs[i + 1]?.weaponId || null);
    if (syn.superconduct) score += 5;
    if (syn.detonate) score += 5;
    if (syn.overload) score += 2 + syn.overload * 10;
    const key = pairKey(a, b);
    if (key === "superconduct" || key === "detonate") score += 1;
  }
  return score;
}

function take<T>(arr: T[], pred: (x: T) => boolean): T[] {
  const hit: T[] = [];
  for (let i = arr.length - 1; i >= 0; i--) {
    if (pred(arr[i])) hit.push(arr.splice(i, 1)[0]);
  }
  return hit.reverse();
}

export function applyFormationPreset<T extends FormSeg>(segs: T[], preset: PresetId): T[] {
  if (segs.length <= 1) return segs.slice();
  const head = segs[0];
  const body = segs.slice(1);
  const heavies = take(body, isHeavy);
  const weapons = take(body, isWeapon);
  const rest = body;
  let ordered: T[] = [];
  if (preset === "vanguard") {
    const melee = weapons.filter((s) => meleeScore(s) > 0).sort((a, b) => meleeScore(b) - meleeScore(a));
    const others = weapons.filter((s) => meleeScore(s) <= 0);
    const elems = others.filter((s) => s.weaponId && ELEMENT_WEAPONS.includes(s.weaponId));
    const rear = others.filter((s) => !s.weaponId || !ELEMENT_WEAPONS.includes(s.weaponId));
    const front: T[] = [];
    const pool = [...melee, ...heavies];
    while (front.length < 3 && pool.length) front.push(pool.shift()!);
    ordered = [...front, ...pool, ...elems, ...rest, ...rear];
  } else if (preset === "sniper") {
    const tanks = heavies.slice(0, 2);
    const leftoverHeavy = heavies.slice(2);
    const rear = weapons.filter((s) => rearScore(s) > 0);
    const mid = weapons.filter((s) => rearScore(s) <= 0);
    ordered = [...tanks, ...mid, ...leftoverHeavy, ...rest, ...rear];
  } else {
    const paired: T[] = [];
    const used = new Set<number>();
    const ids = weapons.map((s, i) => ({ s, i }));
    const tryPair = (kind: string) => {
      for (let i = 0; i < ids.length; i++) {
        if (used.has(i) || !ids[i].s.weaponId) continue;
        for (let j = i + 1; j < ids.length; j++) {
          if (used.has(j) || !ids[j].s.weaponId) continue;
          if (pairKey(ids[i].s.weaponId!, ids[j].s.weaponId!) === kind) {
            used.add(i);
            used.add(j);
            paired.push(ids[i].s, ids[j].s);
            break;
          }
        }
      }
    };
    tryPair("superconduct");
    tryPair("detonate");
    tryPair("school");
    for (let i = 0; i < ids.length; i++) if (!used.has(i)) paired.push(ids[i].s);
    const woven: T[] = [];
    let hi = 0;
    for (let i = 0; i < paired.length; i++) {
      woven.push(paired[i]);
      if (hi < heavies.length && i % 2 === 1) woven.push(heavies[hi++]);
    }
    while (hi < heavies.length) woven.push(heavies[hi++]);
    ordered = [...woven, ...rest];
  }
  return [head, ...ordered];
}

export interface RoutePickContext {
  hpRatio?: number;
  hasParalyzed?: boolean;
}

function drawTwo(pool: RouteId[], rng: () => number): [RouteId, RouteId] {
  const next = [...pool];
  const a = next.splice(Math.floor(rng() * next.length), 1)[0];
  const b = next.splice(Math.floor(rng() * next.length), 1)[0];
  return [a, b];
}

export function pickTwoRoutes(rng: () => number = Math.random, ctx: RoutePickContext = {}): [RouteId, RouteId] {
  const hpRatio = ctx.hpRatio ?? 1;
  const hasParalyzed = !!ctx.hasParalyzed;
  if (hpRatio < 0.6 || hasParalyzed) {
    const rest = ROUTE_IDS.filter((id) => id !== "repair_zone");
    const other = rest[Math.floor(rng() * rest.length) % rest.length];
    return rng() < 0.5 ? ["repair_zone", other] : [other, "repair_zone"];
  }
  if (hpRatio >= 0.9 && !hasParalyzed) {
    return drawTwo([...HEALTHY_ROUTE_POOL], rng);
  }
  return drawTwo([...ROUTE_IDS], rng);
}

export function pickRift(rng = Math.random): PocketId {
  return RIFT_POCKETS[Math.floor(rng() * RIFT_POCKETS.length) % RIFT_POCKETS.length];
}

export function pickEvent(rng = Math.random, wave = Infinity, room = Infinity): EventId {
  const pool = EVENT_IDS.filter(id => {
    if (id === "medic_convoy") return wave >= 6 && room >= EVENT_RULES.medicCount;
    if (id === "bounty_hunter") return room >= 1;
    return true;
  });
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export function eventTriggerDelay(rng = Math.random): number {
  return EVENT_RULES.triggerMin + rng() * (EVENT_RULES.triggerMax - EVENT_RULES.triggerMin);
}

export function eventWindow(rng = Math.random): number {
  return EVENT_RULES.windowMin + rng() * (EVENT_RULES.windowMax - EVENT_RULES.windowMin);
}

export interface EventState {
  id: EventId;
  t: number;
  max: number;
  hold: number;
  done: boolean;
  failed: boolean;
  x: number;
  y: number;
  safeW: number;
  safeH: number;
  spawned: number;
}

export function createEvent(id: EventId, x: number, y: number, window: number = EVENT_RULES.windowMax): EventState {
  const spec = {
    orbital_drop: window,
    energy_surge: EVENT_RULES.surgeDur,
    bounty_hunter: EVENT_RULES.bountyDur,
    emp_storm: EVENT_RULES.empDur,
    medic_convoy: EVENT_RULES.medicDur,
  }[id];
  return {
    id,
    t: spec,
    max: spec,
    hold: 0,
    done: false,
    failed: false,
    x,
    y,
    safeW: ARENA.width,
    safeH: ARENA.height,
    spawned: 0,
  };
}

export function tickOrbitalDrop(ev: EventState, hx: number, hy: number, dt: number): EventState {
  const next = { ...ev, t: ev.t - dt };
  const inside = Math.hypot(hx - ev.x, hy - ev.y) <= EVENT_RULES.dropRadius;
  next.hold = inside ? ev.hold + dt : ev.hold;
  if (next.hold >= EVENT_RULES.dropHold) next.done = true;
  if (next.t <= 0 && !next.done) next.failed = true;
  return next;
}

export function empSafeRect(progress: number): { w: number; h: number } {
  const k = Math.max(0, Math.min(1, progress));
  return {
    w: ARENA.width + (EVENT_RULES.empSafeW - ARENA.width) * k,
    h: ARENA.height + (EVENT_RULES.empSafeH - ARENA.height) * k,
  };
}

export function insideEmpSafe(x: number, y: number, w: number, h: number): boolean {
  const cx = ARENA.width / 2;
  const cy = ARENA.height / 2;
  return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
}

export function tickEmpStorm(ev: EventState, hx: number, hy: number, dt: number): { ev: EventState; outside: boolean } {
  const next = { ...ev, t: ev.t - dt };
  const progress = 1 - Math.max(0, next.t) / next.max;
  const safe = empSafeRect(progress);
  next.safeW = safe.w;
  next.safeH = safe.h;
  const outside = !insideEmpSafe(hx, hy, safe.w, safe.h);
  if (next.t <= 0) next.done = true;
  return { ev: next, outside };
}

export function pickDoubleAffix(primary: EliteAffix, rng = Math.random): EliteAffix {
  const pool = ELITE_AFFIXES.filter((id) => id !== primary);
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export function routeExpectedGold(route: RouteId, baseGold: number): number {
  if (route === "elite_zone") return baseGold * 2;
  if (route === "black_market_zone") return baseGold + 18;
  if (route === "repair_zone") return baseGold + 8;
  return baseGold + 22;
}

export function shopPriceOf(wave: number, heat: number, blackMarket: boolean): number {
  const base = 28 + wave * 3;
  const heatMul = heatMods(heat).shopCost;
  const market = blackMarket ? 0.8 : 1;
  return Math.max(1, Math.round(base * heatMul * market));
}

export function repairCostOf(missing: number, heat: number): number {
  if (missing <= 0) return 0;
  const mul = heat >= 8 ? Math.min(1.2, heatMods(heat).shopCost) : heatMods(heat).shopCost;
  return Math.max(8, Math.round(missing * 0.35 * mul));
}

export { PRESET_IDS };
