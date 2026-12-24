/** R10：每日种子、机关状态机、详情速查与高光反馈 */

import { ARENA } from "../config/movement";
import { branchesFor } from "../config/branches";
import { CHIPS, CHIP_IDS, type ChipId } from "../config/chips";
import { chipIcon } from "../ui/chipIcons";
import { SCHOOL_NAME } from "../config/r4";
import {
  CRIT_FLOAT,
  DAILY_AFFIX_BY_ID,
  DAILY_CHALLENGE,
  DAILY_POSITIVE,
  DAILY_RULES,
  DAILY_SNAKES,
  GIZMO,
  GIZMO_BY_CHAPTER,
  GIZMO_NAME,
  SPEEDLINE,
  type DailyAffixDef,
  type DailyAffixId,
  type GizmoKind,
} from "../config/r10";
import { SNAKES, type SnakeId } from "../config/snakes";
import { EVOS, ingredients, WEAPONS, weaponDps, weaponSchool, type WeaponId } from "../config/weapons";
import { mulberry32 } from "./r8";

export interface DailySave {
  lastDate: string;
  bestWave: number;
  bestScore: number;
  bestTime: number;
  totalDays: number;
  claimedDate: string;
  history: { date: string; wave: number; score: number; time: number }[];
}

export interface DailyBrief {
  date: string;
  seed: number;
  seedLabel: string;
  snake: SnakeId;
  snakeName: string;
  affixes: [DailyAffixDef, DailyAffixDef];
}

export type GizmoPhase = "idle" | "warn" | "active" | "cool";

export interface Gizmo {
  id: number;
  kind: GizmoKind;
  x: number;
  y: number;
  cd: number;
  charge: number;
  t: number;
  phase: GizmoPhase;
  activeT: number;
}

export interface DailyMods {
  ramMul: number;
  startChips: number;
  dashCdMul: number;
  fuseThreshold: number | null;
  eliteMul: number;
  enemySpdMul: number;
  shopBuyLimit: number;
  appleDrop: boolean;
  appleHealMul: number;
}

export function defaultDailySave(): DailySave {
  return {
    lastDate: "",
    bestWave: 0,
    bestScore: 0,
    bestTime: 0,
    totalDays: 0,
    claimedDate: "",
    history: [],
  };
}

export function parseDailySave(raw: unknown): DailySave {
  const s = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const historyRaw = Array.isArray(s.history) ? s.history : [];
  const history = historyRaw
    .map((row) => {
      const r = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
      return {
        date: typeof r.date === "string" ? r.date : "",
        wave: Math.max(0, Math.floor(Number(r.wave) || 0)),
        score: Math.max(0, Math.floor(Number(r.score) || 0)),
        time: Math.max(0, Number(r.time) || 0),
      };
    })
    .filter((row) => row.date)
    .slice(-DAILY_RULES.historyCap);
  return {
    lastDate: typeof s.lastDate === "string" ? s.lastDate : "",
    bestWave: Math.max(0, Math.floor(Number(s.bestWave) || 0)),
    bestScore: Math.max(0, Math.floor(Number(s.bestScore) || 0)),
    bestTime: Math.max(0, Number(s.bestTime) || 0),
    totalDays: Math.max(0, Math.floor(Number(s.totalDays) || 0)),
    claimedDate: typeof s.claimedDate === "string" ? s.claimedDate : "",
    history,
  };
}

export function utc8DateKey(now = Date.now()): string {
  const t = new Date(now + 8 * 3600 * 1000);
  const y = t.getUTCFullYear();
  const m = String(t.getUTCMonth() + 1).padStart(2, "0");
  const d = String(t.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hashDateSeed(date: string): number {
  let h = 2166136261;
  for (let i = 0; i < date.length; i++) {
    h ^= date.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function dailyRng(date: string): () => number {
  return mulberry32(hashDateSeed(date) || 1);
}

function pickIndex(len: number, rng: () => number): number {
  return Math.floor(rng() * len) % len;
}

export function pickDailyAffixes(rng: () => number): [DailyAffixDef, DailyAffixDef] {
  const pos = DAILY_POSITIVE[pickIndex(DAILY_POSITIVE.length, rng)];
  const chal = DAILY_CHALLENGE[pickIndex(DAILY_CHALLENGE.length, rng)];
  return [pos, chal];
}

export function pickDailySnake(rng: () => number): SnakeId {
  return DAILY_SNAKES[pickIndex(DAILY_SNAKES.length, rng)];
}

export function dailyBrief(date = utc8DateKey()): DailyBrief {
  const rng = dailyRng(date);
  const snake = pickDailySnake(rng);
  const affixes = pickDailyAffixes(rng);
  const seed = hashDateSeed(date);
  return {
    date,
    seed,
    seedLabel: seed.toString(16).toUpperCase().padStart(8, "0"),
    snake,
    snakeName: SNAKES[snake].name,
    affixes,
  };
}

export function dailyModsOf(ids: readonly DailyAffixId[]): DailyMods {
  const has = (id: DailyAffixId) => ids.includes(id);
  return {
    ramMul: has("ram_surge") ? DAILY_RULES.ramMul : 1,
    startChips: has("chip_start") ? DAILY_RULES.startChips : 0,
    dashCdMul: has("dash_cool") ? DAILY_RULES.dashCdMul : 1,
    fuseThreshold: has("early_fuse") ? DAILY_RULES.fuseThreshold : null,
    eliteMul: has("elite_double") ? DAILY_RULES.eliteMul : 1,
    enemySpdMul: has("enemy_rush") ? DAILY_RULES.enemySpdMul : 1,
    shopBuyLimit: has("shop_limit") ? DAILY_RULES.shopBuyLimit : 0,
    appleDrop: has("apple_drop"),
    appleHealMul: has("apple_drop") ? DAILY_RULES.appleHealMul : 1,
  };
}

export function affixIdsOf(brief: DailyBrief): DailyAffixId[] {
  return brief.affixes.map((a) => a.id);
}

export function grantDailyStartChips(owned: readonly ChipId[], n: number, rng: () => number): ChipId[] {
  const pool = CHIP_IDS.filter((id) => !owned.includes(id));
  const out: ChipId[] = [];
  const copy = [...pool];
  while (out.length < n && copy.length) {
    const i = pickIndex(copy.length, rng);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}

export function applyDailyRecord(
  save: DailySave,
  date: string,
  wave: number,
  score: number,
  time: number,
): { save: DailySave; refreshed: boolean; firstClear: boolean } {
  const next: DailySave = {
    ...save,
    history: [...save.history],
  };
  const sameDay = next.lastDate === date;
  if (!sameDay) {
    next.bestWave = 0;
    next.bestScore = 0;
    next.bestTime = 0;
    next.totalDays += 1;
  }
  const refreshed = wave > next.bestWave || (wave === next.bestWave && score > next.bestScore);
  if (refreshed) {
    next.bestWave = wave;
    next.bestScore = score;
    next.bestTime = time;
  } else if (wave === next.bestWave && score === next.bestScore && (next.bestTime <= 0 || time < next.bestTime)) {
    next.bestTime = time;
  }
  next.lastDate = date;
  next.history.push({ date, wave, score, time });
  if (next.history.length > DAILY_RULES.historyCap) next.history.splice(0, next.history.length - DAILY_RULES.historyCap);
  const firstClear = next.claimedDate !== date && wave >= 1;
  if (firstClear) next.claimedDate = date;
  return { save: next, refreshed, firstClear };
}

export function gizmoKindOf(chapter: number): GizmoKind {
  return GIZMO_BY_CHAPTER[((chapter % 4) + 4) % 4];
}

export function spawnAnchor(): { x: number; y: number } {
  return { x: ARENA.width / 2, y: ARENA.height / 2 };
}

export function stationAnchor(): { x: number; y: number } {
  return { x: ARENA.width / 2, y: ARENA.height / 2 };
}

export function dist2(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function gizmoClearOfAnchors(x: number, y: number, clearance = GIZMO.clearance): boolean {
  const spawn = spawnAnchor();
  const station = stationAnchor();
  return dist2(x, y, spawn.x, spawn.y) >= clearance && dist2(x, y, station.x, station.y) >= clearance;
}

const GIZMO_SLOTS: { x: number; y: number }[] = [
  { x: 980, y: 620 },
  { x: 2620, y: 620 },
  { x: 1800, y: 1880 },
  { x: 980, y: 1780 },
  { x: 2620, y: 1780 },
];

export function placeChapterGizmos(chapter: number, rng: () => number = () => 0.5): Gizmo[] {
  const kind = gizmoKindOf(chapter);
  const count = GIZMO.countMin + (rng() > 0.45 ? 1 : 0);
  const used = new Set<number>();
  const out: Gizmo[] = [];
  for (let n = 0; n < count; n++) {
    let idx = pickIndex(GIZMO_SLOTS.length, rng);
    let guard = 0;
    while (used.has(idx) && guard++ < 8) idx = (idx + 1) % GIZMO_SLOTS.length;
    used.add(idx);
    const slot = GIZMO_SLOTS[idx];
    const jx = (rng() - 0.5) * 36;
    const jy = (rng() - 0.5) * 36;
    let x = Math.max(80, Math.min(ARENA.width - 80, slot.x + jx));
    let y = Math.max(80, Math.min(ARENA.height - 80, slot.y + jy));
    if (!gizmoClearOfAnchors(x, y)) {
      x = slot.x;
      y = slot.y;
    }
    out.push(createGizmo(n + 1, kind, x, y));
  }
  return out;
}

export function createGizmo(id: number, kind: GizmoKind, x: number, y: number): Gizmo {
  return { id, kind, x, y, cd: 0, charge: 0, t: kind === "heatvent" ? (id * 1.7) % GIZMO.heatvent.cycle : 0, phase: "idle", activeT: 0 };
}

export function capacitorDamage(wave: number): number {
  return GIZMO.capacitor.dmgBase + Math.max(0, wave) * GIZMO.capacitor.dmgPerWave;
}

export interface CapacitorTickInput {
  dt: number;
  near: boolean;
  chargedByShot: boolean;
}

export function tickCapacitor(g: Gizmo, input: CapacitorTickInput): { fired: boolean } {
  if (g.kind !== "capacitor") return { fired: false };
  if (g.cd > 0) {
    g.cd = Math.max(0, g.cd - input.dt);
    g.phase = "cool";
    g.charge = 0;
    return { fired: false };
  }
  g.phase = "idle";
  if (input.chargedByShot) g.charge = GIZMO.capacitor.chargeNeed;
  else if (input.near) g.charge = Math.min(GIZMO.capacitor.chargeNeed, g.charge + input.dt * 0.85);
  else g.charge = Math.max(0, g.charge - input.dt * 0.25);
  if (g.charge >= GIZMO.capacitor.chargeNeed) {
    g.charge = 0;
    g.cd = GIZMO.capacitor.cd;
    g.phase = "active";
    g.activeT = 0.28;
    return { fired: true };
  }
  return { fired: false };
}

export function tickHeatVent(g: Gizmo, dt: number): { warn: boolean; erupt: boolean } {
  if (g.kind !== "heatvent") return { warn: false, erupt: false };
  g.t += dt;
  if (g.t >= GIZMO.heatvent.cycle) g.t -= GIZMO.heatvent.cycle;
  const warnStart = GIZMO.heatvent.cycle - GIZMO.heatvent.warn - GIZMO.heatvent.erupt;
  const eruptStart = GIZMO.heatvent.cycle - GIZMO.heatvent.erupt;
  if (g.t >= eruptStart) {
    g.phase = "active";
    g.activeT = GIZMO.heatvent.cycle - g.t;
    return { warn: false, erupt: true };
  }
  if (g.t >= warnStart) {
    g.phase = "warn";
    g.activeT = eruptStart - g.t;
    return { warn: true, erupt: false };
  }
  g.phase = "idle";
  g.activeT = 0;
  return { warn: false, erupt: false };
}

export function tickFrostPillar(g: Gizmo, dt: number, trigger: boolean): { fired: boolean } {
  if (g.kind !== "frostpillar") return { fired: false };
  if (g.activeT > 0) g.activeT = Math.max(0, g.activeT - dt);
  if (g.cd > 0) {
    g.cd = Math.max(0, g.cd - dt);
    g.phase = g.activeT > 0 ? "active" : "cool";
    return { fired: false };
  }
  g.phase = "idle";
  if (!trigger) return { fired: false };
  g.cd = GIZMO.frost.cd;
  g.phase = "active";
  g.activeT = 0.35;
  return { fired: true };
}

export function tickGravityAnchor(g: Gizmo, dt: number): { pulling: boolean } {
  if (g.kind !== "gravityanchor") return { pulling: false };
  if (g.phase === "active") {
    g.activeT -= dt;
    if (g.activeT <= 0) {
      g.phase = "cool";
      g.cd = GIZMO.gravity.cd;
      g.activeT = 0;
      return { pulling: false };
    }
    return { pulling: true };
  }
  if (g.cd > 0) {
    g.cd = Math.max(0, g.cd - dt);
    g.phase = "cool";
    return { pulling: false };
  }
  g.phase = "active";
  g.activeT = GIZMO.gravity.dur;
  return { pulling: true };
}

export function gravityPulls(enemy: { boss?: boolean; dead?: boolean }, dist: number): boolean {
  if (enemy.dead || enemy.boss) return false;
  return dist <= GIZMO.gravity.radius;
}

export function heatVentHurtsPlayer(dashing: boolean, dist: number): boolean {
  return !dashing && dist <= GIZMO.heatvent.radius;
}

export function shouldSpeedLines(combo: number, prevCombo: number): boolean {
  if (prevCombo < SPEEDLINE.comboA && combo >= SPEEDLINE.comboA) return true;
  if (prevCombo < SPEEDLINE.comboB && combo >= SPEEDLINE.comboB) return true;
  return false;
}

export function critFloatScale(): number {
  return CRIT_FLOAT.scale;
}

export function inspectWeaponCard(input: {
  id: WeaponId;
  lv?: number;
  branch3?: string;
  branch5?: string;
}): {
  name: string;
  dps: string;
  range: string;
  school: string;
  lv3: string;
  lv5: string;
  active: string;
} {
  const id = input.id;
  const lv = input.lv || 1;
  const w = WEAPONS[id];
  const b3 = branchesFor(id, 3);
  const b5 = branchesFor(id, 5);
  const activeBits = [
    input.branch3 ? b3.find((b) => b.id === input.branch3)?.name : "",
    input.branch5 ? b5.find((b) => b.id === input.branch5)?.name : "",
  ].filter(Boolean);
  return {
    name: w.name,
    dps: weaponDps(id, lv).toFixed(1),
    range: String(Math.round(w.range)),
    school: SCHOOL_NAME[weaponSchool(id)],
    lv3: b3.map((b) => `${b.name}：${b.desc}`).join(" / ") || "无分支",
    lv5: b5.map((b) => `${b.name}：${b.desc}`).join(" / ") || "无分支",
    active: activeBits.join(" · ") || "尚未选择分支",
  };
}

export function inspectChipCard(id: ChipId): { name: string; group: string; desc: string } {
  const c = CHIPS[id];
  const group = c.group === "ram" ? "冲撞系" : c.group === "damage" ? "核心防御系" : c.group === "subgun" ? "副炮与融合系" : "经济与战术系";
  return { name: c.name, group, desc: c.desc };
}

export function inspectWeaponHtml(input: { id: WeaponId; lv?: number; branch3?: string; branch5?: string }): string {
  const card = inspectWeaponCard(input);
  const ev = EVOS.find((e) => e.to === input.id);
  const details = ev
    ? `<div>合体配方 · ${ingredients(ev).map((id) => WEAPONS[id].name).join(" + ")}</div>`
    : `<div>Lv3 ${card.lv3}</div><div>Lv5 ${card.lv5}</div><div>当前激活 ${card.active}</div>`;
  return `<div class="inspect-card" data-inspect="weapon">
    <div class="inspect-kicker">${ev ? "超级武器" : "武器详情速查"}</div>
    <b>${card.name}${ev ? "" : ` · Lv${input.lv ?? 1}`}</b>
    <div>${WEAPONS[input.id].desc}</div>
    <div>预估 DPS ${card.dps} · 射程 ${card.range}</div>
    <div>羁绊 ${card.school}</div>
    ${details}
  </div>`;
}

export function inspectChipHtml(id: ChipId): string {
  const card = inspectChipCard(id);
  return `<div class="inspect-card" data-inspect="chip">
    ${chipIcon(id, 48)}
    <div class="inspect-kicker">芯片详情速查</div>
    <b>${card.name}</b>
    <div>${card.group}</div>
    <div>${card.desc}</div>
  </div>`;
}

export function gizmoHudLabel(kind: GizmoKind): string {
  return GIZMO_NAME[kind];
}

export function dailyAffixById(id: DailyAffixId): DailyAffixDef {
  return DAILY_AFFIX_BY_ID[id];
}

export function runGizmoStress(frames = 600): { frames: number; avgMs: number; nan: boolean; gizmos: number } {
  const gizmos = placeChapterGizmos(0, mulberry32(42)).concat(placeChapterGizmos(1, mulberry32(43)));
  const enemies = Array.from({ length: 65 }, (_, i) => ({ x: 200 + (i % 13) * 40, y: 180 + Math.floor(i / 13) * 36, hp: 40, boss: false, dead: false }));
  const dt = 1 / 60;
  let total = 0;
  let nan = false;
  for (let f = 0; f < frames; f++) {
    const t0 = performance.now();
    for (const g of gizmos) {
      if (g.kind === "capacitor") tickCapacitor(g, { dt, near: f % 17 === 0, chargedByShot: f % 41 === 0 });
      else if (g.kind === "heatvent") tickHeatVent(g, dt);
      else if (g.kind === "frostpillar") tickFrostPillar(g, dt, f % 53 === 0);
      else tickGravityAnchor(g, dt);
      if (!Number.isFinite(g.cd + g.charge + g.t + g.activeT)) nan = true;
    }
    for (const e of enemies) {
      e.x += 12 * dt;
      if (!Number.isFinite(e.x + e.y + e.hp)) nan = true;
    }
    total += performance.now() - t0;
  }
  return { frames, avgMs: total / frames, nan, gizmos: gizmos.length };
}
