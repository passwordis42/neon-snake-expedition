import { BASE_ATTACK_RATE, turnsPerSecond } from "../config/attackSpeed";
import { fusionLabel } from "./fusionPower";
import { BOMBER, bombRadiusScale } from "../config/bomber";
import { selectedTraits, type TraitSelection } from "./superTraits";
/** R10：每日种子、机关状态机、详情速查与高光反馈 */

import { ARENA } from "../config/movement";
import { GRADES, gradeLabel, type Grade as GunGrade } from "./armament";
import { modSummary, specialCap, variantRank, variantName, variantDesc, weaponTuning, type WeaponMods } from "./weaponMods";
import { areaLabel, areaSize, bladeOuterRadius, hasRange } from "./weaponArea";
import { signature } from "./signature";
import { branchesFor } from "../config/branches";
import { CHIPS, CHIP_GROUPS, minChipGrade, type ChipId } from "../config/chips";
import { RARITY } from "../config/perks";
import { chipEffect, type Grade } from "./chipKit";
import { weaponIcon } from "../ui/icons";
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
import { MAX_WEAPON_LEVEL, EVOS, ingredients, WEAPONS, weaponDps, weaponDamage, weaponCooldown, weaponSchool, type WeaponId } from "../config/weapons";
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
  chipDropMul: number;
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
    chipDropMul: has("chip_start") ? DAILY_RULES.chipDropMul : 1,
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

export function heatVentHurtsPlayer(dist: number): boolean {
  return dist <= GIZMO.heatvent.radius;
}

export function shouldSpeedLines(combo: number, prevCombo: number): boolean {
  if (prevCombo < SPEEDLINE.comboA && combo >= SPEEDLINE.comboA) return true;
  if (prevCombo < SPEEDLINE.comboB && combo >= SPEEDLINE.comboB) return true;
  return false;
}

export function critFloatScale(): number {
  return CRIT_FLOAT.scale;
}

interface WeaponDetail extends GunGrade {
  fusionPoints?: number;
  perks?: Record<string, number>;
  superTrait?: TraitSelection;
  id: WeaponId;
  lv?: number;
  mods?: WeaponMods;
  branch3?: string;
  branch5?: string;
}

export function inspectWeaponCard(input: WeaponDetail) {
  const {id, lv = 1, mods} = input;
  const w = WEAPONS[id];
  const tuning = weaponTuning(input);
  tuning.dmg *= GRADES[input.grade ?? 0].damage;
  tuning.cd /= GRADES[input.grade ?? 0].rate;
  tuning.dmg *= 1 + (input.perks?.allDamage || 0) / 100;
  tuning.cd /= 1 + (input.perks?.allRate || 0) / 100;
  tuning.rangeMul *= 1 + (input.perks?.allRange || 0) / 100;
  tuning.aoeMul *= 1 + (input.perks?.allArea || 0) / 100;
  const traits = selectedTraits(id, input.superTrait);
  const active = [
    w.evo && input.fusionPoints!==undefined ? `合体基础伤害 ${fusionLabel(input.fusionPoints)}` : "",
    w.evo ? (traits.length ? traits.map(t => `${t.name} · ${t.desc}`).join(" ／ ") : "到紫钻特性站花 1 点选特性，装备特性扩展芯片可多选") : modSummary({ weaponId: id, mods, grade:input.grade }),
    input.branch3 ? branchesFor(id, 3).find(b => b.id === input.branch3)?.name : "",
    input.branch5 ? branchesFor(id, 5).find(b => b.id === input.branch5)?.name : "",
  ].filter(Boolean).join(" · ");
  return {
    name: w.name,
    damage: +(weaponDamage(id,lv)*tuning.dmg).toFixed(1),
    interval: weaponCooldown(id,lv)*tuning.cd,
    rotation: +turnsPerSecond(BASE_ATTACK_RATE/tuning.cd).toFixed(2),
    dps: (weaponDps(id, lv) * tuning.dmg / tuning.cd).toFixed(1),
    range: id==="blade" ? String(Math.round(2 * bladeOuterRadius(tuning.rangeMul, mods?.orbit, mods?.variant))) : hasRange(id) ? String(Math.round(w.range * tuning.rangeMul)) : "0",
    area: areaSize(id, tuning.aoeMul * (id==="harrier" ? bombRadiusScale(mods?.variant) : 1)),
    school: SCHOOL_NAME[weaponSchool(id)],
    variant: variantName(id),
    active: active || "尚未强化",
  };
}

export function inspectChipCard(id: ChipId): { name: string; group: string; desc: string } {
  const c = CHIPS[id];
  const group = CHIP_GROUPS.find(g => g.id === c.group)!.name;
  return { name: c.name, group, desc: c.desc };
}

export function inspectWeaponHtml(input: WeaponDetail, supply?: { label:string; stats:string; note:string; previewsSpecial?:boolean }): string {
  const card = inspectWeaponCard(input);
  const ev = EVOS.find((e) => e.to === input.id);
  const rank = input.mods?.special || 0;
  const cap=specialCap(input.grade);
  const spec=signature(input.id,rank || 1);
  const special=rank ? spec.name+" "+rank+"/"+cap : spec.name+" · 未学习";
  const bomber=input.id==="harrier", def=WEAPONS[input.id];
  const rate=bomber?card.interval.toFixed(2)+" 秒":card.interval?(1/card.interval).toFixed(2)+"/秒":card.rotation+" 圈/秒";
  const metric=(name:string,value:string|number)=>`<span>${name}<strong>${value}</strong></span>`;
  const line=(name:string,value:string)=>`<div class="inspect-line"><strong>${name}</strong>${value}</div>`;
  const detail = ev ? line("合体配方", ingredients(ev).map(id=>WEAPONS[id].name).join(" + "))
    : input.mods?.variant ? line(variantRank(input.mods.variant)+"变种 · "+card.variant,variantDesc(input.id,input.mods.variant))
    : `<div class="inspect-variants">${line("可选一阶变种",variantDesc(input.id))}${line("可选二阶变种",variantDesc(input.id,4))}</div>`;
  return `<div class="inspect-card" data-inspect="weapon">
    <div class="inspect-title">${weaponIcon(input.id,50)}
      <div><div class="inspect-kicker">${supply?.label??(ev?"超级武器":gradeLabel(input))} · ${card.school}</div>
      <b>${card.name}${ev || supply ? "" : " · Lv"+(input.lv??1)}</b></div>
    </div>
    ${def.desc}
    <div class="inspect-metrics">
      ${metric("伤害",card.damage)}${metric(bomber?"装填":card.interval?"射速":"转速",rate)}
      ${bomber?metric("出击半径",card.range):hasRange(input.id)?metric(input.id==="blade"?"外圈直径":"射程",card.range):metric("部署",input.id==="mine"?"尾部":"原地")}
      ${metric(areaLabel(input.id),card.area)}
      ${bomber?metric("每架载弹",BOMBER.load+(input.mods?.bombLoad??0)):metric("预估 DPS",card.dps)}
      ${metric("等级","Lv."+(input.lv??1)+(!ev && input.lv===MAX_WEAPON_LEVEL?" · 已满级":""))}
    </div>
    ${supply?.stats??""}
    ${supply?.note?`<div class="inspect-affix">${supply.note}</div>`:""}
    ${ev || supply?.previewsSpecial ? "":line(supply ? "可学特性 · "+spec.name : special,rank ? spec.desc : "一阶 · "+spec.desc)}
    ${!ev && !supply && rank===2 ? line("传奇专属",input.grade===3 ? "下一阶 · "+signature(input.id,3).desc : "武器达到传奇品质后可升至 3 阶") : ""}
    ${card.active==="尚未强化"?"":line("已生效",card.active)}
    ${detail}
  </div>`;
}

export function inspectChipHtml(id: ChipId, grade: Grade = minChipGrade(id), extras = ""): string {
  const card = inspectChipCard(id);
  return `<div class="inspect-card" data-inspect="chip">
    <div class="inspect-title">${chipIcon(id, 48)}
      <div><b>${card.name}</b>
        <div class="inspect-kicker" style="color:${RARITY[grade].color}">${RARITY[grade].name} · ${card.group}</div>
      </div>
    </div>
    <div class="inspect-line">${chipEffect(id, grade)}</div>${extras}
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
