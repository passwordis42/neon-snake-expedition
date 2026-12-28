/** R11：突变分档、赏金合约、擦弹结算与平衡回归纯函数 */

import { CAMPAIGN, WAVES_PER_CH, chapterOf } from "../config/campaign";
import { encounter } from "../config/encounters";
import { SOUL_REWARD_MULTIPLIER } from "../config/souls";
import { MOVE } from "../config/movement";
import { ELITE_AFFIXES, type EliteAffix } from "../config/r3";
import {
  BOUNTY,
  BOUNTY_POOL,
  DASH_GHOST,
  GRAZE,
  MAGNETIC_FIELD,
  MIRROR_SHIELD,
  OVERDRIVE,
  R11_MUTATOR_IDS,
  R11_MUTATORS,
  R3_FAMILY,
  SPLIT_CORE,
  TRAIT_CAP,
  type BountyContractId,
  type R11MutatorId,
  type TraitFamily,
  type UnifiedTraitId,
} from "../config/r11";
import { SNAKE_IDS, type SnakeId } from "../config/snakes";
import { isFrontHit } from "./r3";
import { snakeBalanceReport, snakeClearPower } from "./r6";

export interface EliteTraitRoll {
  r3: EliteAffix[];
  r11: R11MutatorId[];
  all: UnifiedTraitId[];
}

export interface BountyState {
  id: BountyContractId;
  name: string;
  goal: number;
  progress: number;
  t: number;
  max: number;
  done: boolean;
  failed: boolean;
  chapter: number;
  gold: number;
  souls: number;
}

export interface GrazeBullet {
  grazed?: boolean;
  enemy?: boolean;
  x: number;
  y: number;
  r: number;
}

export interface GrazeCharger {
  grazed?: boolean;
  charging: boolean;
  x: number;
  y: number;
  r: number;
}

export interface GrazeInput {
  headX: number;
  headY: number;
  headR: number;
  invuln: number;
  cooldown: number;
  waveUlt: number;
  dashing: boolean;
}

export interface GrazeResult {
  triggered: boolean;
  cooldown: number;
  waveUlt: number;
  ultGain: number;
  dashEnergy: number;
}

export function displayedWave(waveIndex: number): number {
  return waveIndex + 1;
}

export function chapterWaveOf(waveIndex: number): number {
  if (waveIndex >= CAMPAIGN) return ((waveIndex - CAMPAIGN) % WAVES_PER_CH) + 1;
  return (waveIndex % WAVES_PER_CH) + 1;
}

export function traitCapOf(heat: number): number {
  return heat >= 7 ? TRAIT_CAP.heat7 : TRAIT_CAP.normal;
}

export function r11MutatorBudget(waveIndex: number, heat: number): number {
  const wave = displayedWave(waveIndex);
  if (wave <= 5) return 0;
  const cap = traitCapOf(heat);
  if (wave <= 15) return Math.min(1, cap);
  return Math.min(1, cap);
}

export function r11MutatorBudgetRoll(waveIndex: number, heat: number, rng: () => number = Math.random): number {
  const wave = displayedWave(waveIndex);
  const base = r11MutatorBudget(waveIndex, heat);
  if (wave >= 16 && heat >= 7 && rng() >= 0.45) return Math.min(2, traitCapOf(heat));
  return base;
}

export function familyOf(id: UnifiedTraitId): TraitFamily {
  if (id in R11_MUTATORS) return R11_MUTATORS[id as R11MutatorId].family;
  return R3_FAMILY[id as EliteAffix];
}

export function traitsConflict(a: UnifiedTraitId, b: UnifiedTraitId): boolean {
  if (a === b) return true;
  return familyOf(a) === familyOf(b);
}

export function exclusiveTraits(ids: readonly UnifiedTraitId[]): boolean {
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (traitsConflict(ids[i], ids[j])) return false;
    }
  }
  return ids.length <= TRAIT_CAP.heat7;
}

function pickFrom<T>(pool: T[], rng: () => number): T | undefined {
  if (!pool.length) return undefined;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export function assignEliteTraits(input: {
  wave: number;
  heat: number;
  elite: boolean;
  rng?: () => number;
}): EliteTraitRoll {
  const rng = input.rng || Math.random;
  if (!input.elite) return { r3: [], r11: [], all: [] };
  const cap = traitCapOf(input.heat);
  const wantR11 = r11MutatorBudgetRoll(input.wave, input.heat, rng);
  const r11: R11MutatorId[] = [];
  const used = new Set<TraitFamily>();
  const mutPool = [...R11_MUTATOR_IDS];
  while (r11.length < wantR11 && mutPool.length) {
    const id = pickFrom(mutPool, rng)!;
    mutPool.splice(mutPool.indexOf(id), 1);
    const fam = familyOf(id);
    if (used.has(fam)) continue;
    used.add(fam);
    r11.push(id);
  }
  const r3: EliteAffix[] = [];
  const remain = Math.max(0, cap - r11.length);
  const r3Pool = ELITE_AFFIXES.filter((id) => !used.has(familyOf(id)));
  while (r3.length < remain && r3Pool.length) {
    const id = pickFrom(r3Pool, rng)!;
    r3Pool.splice(r3Pool.indexOf(id), 1);
    const fam = familyOf(id);
    if (used.has(fam)) continue;
    used.add(fam);
    r3.push(id);
  }
  const all: UnifiedTraitId[] = [...r3, ...r11];
  if (all.length > cap) all.length = cap;
  return { r3: r3.slice(0, cap), r11: r11.slice(0, cap), all };
}

export function magneticSlowMul(inField: boolean, dashing: boolean): number {
  if (!inField || dashing) return 1;
  return 1 - MAGNETIC_FIELD.slow;
}

export function inMagneticField(px: number, py: number, fx: number, fy: number, radius: number = MAGNETIC_FIELD.radius): boolean {
  return Math.hypot(px - fx, py - fy) <= radius;
}

export function mirrorShieldMul(input: {
  enemyAng: number;
  fromX?: number;
  fromY?: number;
  ex: number;
  ey: number;
  ram?: boolean;
}): number {
  if (input.ram) return MIRROR_SHIELD.breakMul;
  if (input.fromX === undefined || input.fromY === undefined) return 1;
  const front = isFrontHit(input.enemyAng, input.fromX, input.fromY, input.ex, input.ey, MIRROR_SHIELD.frontArc);
  return front ? 1 - MIRROR_SHIELD.frontDr : MIRROR_SHIELD.breakMul;
}

export function overdriveActive(hp: number, maxHp: number): boolean {
  return maxHp > 0 && hp / maxHp <= OVERDRIVE.hpRatio;
}

export function overdriveSpdMul(hp: number, maxHp: number): number {
  return overdriveActive(hp, maxHp) ? OVERDRIVE.spdMul : 1;
}

export function overdriveCritAdd(hp: number, maxHp: number): number {
  return overdriveActive(hp, maxHp) ? OVERDRIVE.critAdd : 0;
}

export function splitCoreSpawn(parent: { hp: number; maxHp: number; spd: number; r: number; x: number; y: number }): {
  hp: number;
  spd: number;
  r: number;
  gold: number;
  xp: number;
  splitChild: true;
  offsets: { x: number; y: number }[];
} {
  return {
    hp: Math.max(6, parent.maxHp * SPLIT_CORE.hpMul),
    spd: parent.spd * SPLIT_CORE.spdMul,
    r: Math.max(7, parent.r * SPLIT_CORE.radiusMul),
    gold: 0,
    xp: 0,
    splitChild: true,
    offsets: [
      { x: parent.x - 16, y: parent.y - 10 },
      { x: parent.x + 16, y: parent.y + 10 },
    ],
  };
}

export function canSplitCore(enemy: { splitChild?: boolean; mutators?: readonly string[] }): boolean {
  if (enemy.splitChild) return false;
  return !!enemy.mutators?.includes("split_core");
}

export function bountyReward(rng: () => number = Math.random): { gold: number; souls: number } {
  const gold = BOUNTY.goldMin + Math.floor(rng() * (BOUNTY.goldMax - BOUNTY.goldMin + 1));
  const souls = BOUNTY.soulMin + Math.floor(rng() * (BOUNTY.soulMax - BOUNTY.soulMin + 1));
  return {
    gold: Math.max(BOUNTY.goldMin, Math.min(BOUNTY.goldMax, gold)),
    souls: Math.max(BOUNTY.soulMin, Math.min(BOUNTY.soulMax, souls)) * SOUL_REWARD_MULTIPLIER,
  };
}

export function pickBountyContract(rng: () => number = Math.random, allowGraze = true): (typeof BOUNTY_POOL)[number] {
  const pool = allowGraze ? BOUNTY_POOL : BOUNTY_POOL.filter(b => b.id !== "graze_dancer");
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export function bountyEligibleWave(waveIndex: number): boolean {
  const cw = chapterWaveOf(waveIndex);
  return cw >= BOUNTY.chapterWaveMin && cw <= BOUNTY.chapterWaveMax;
}

export function shouldStartBounty(input: {
  wave: number;
  chapterDone: boolean;
  eventTriggered: boolean;
  eventTried: boolean;
  alreadyActive: boolean;
  bossWave: boolean;
}): boolean {
  if (input.alreadyActive || input.chapterDone || input.bossWave) return false;
  if (!input.eventTried) return false;
  if (input.eventTriggered) return false;
  if (bountyEligibleWave(input.wave)) return true;
  return chapterWaveOf(input.wave) > BOUNTY.chapterWaveMax;
}

export function createBounty(waveIndex: number, rng: () => number = Math.random): BountyState {
  const { ranged, foes } = encounter(waveIndex);
  const spec = pickBountyContract(rng, ranged >= 2 && !!(foes.shooter || foes.sniperE));
  const reward = bountyReward(rng);
  return {
    id: spec.id,
    name: spec.name,
    goal: spec.goal,
    progress: 0,
    t: BOUNTY.duration,
    max: BOUNTY.duration,
    done: false,
    failed: false,
    chapter: chapterOf(waveIndex),
    gold: reward.gold,
    souls: reward.souls,
  };
}

export function tickBounty(state: BountyState, dt: number): BountyState {
  if (state.done || state.failed) return state;
  const t = Math.max(0, state.t - dt);
  if (t <= 0 && state.progress < state.goal) return { ...state, t: 0, failed: true };
  return { ...state, t };
}

export function bumpBounty(state: BountyState, id: BountyContractId, amount = 1): BountyState {
  if (state.done || state.failed || state.id !== id) return state;
  const progress = Math.min(state.goal, state.progress + amount);
  return { ...state, progress, done: progress >= state.goal };
}

export function edgeGap(ax: number, ay: number, ar: number, bx: number, by: number, br: number): number {
  return Math.hypot(ax - bx, ay - by) - ar - br;
}

export function grazeDashEnergy(cut = GRAZE.dashCdCut): number {
  return MOVE.dashRegen * cut;
}

export function tryGraze(input: GrazeInput, threats: { gap: number; grazed?: boolean; mark: () => void }[], waveUltCap: number = GRAZE.waveUltCap): GrazeResult {
  const idle: GrazeResult = {
    triggered: false,
    cooldown: input.cooldown,
    waveUlt: input.waveUlt,
    ultGain: 0,
    dashEnergy: 0,
  };
  if (input.invuln > 0) return idle;
  if (input.cooldown > 0) return idle;
  const hit = threats.find((th) => !th.grazed && th.gap <= GRAZE.edgeDist && th.gap > 0);
  if (!hit) return idle;
  hit.mark();
  const room = Math.max(0, waveUltCap - input.waveUlt);
  const ultGain = Math.min(GRAZE.ultGain, room);
  return {
    triggered: true,
    cooldown: GRAZE.cooldown,
    waveUlt: input.waveUlt + ultGain,
    ultGain,
    dashEnergy: grazeDashEnergy(),
  };
}

export function collectGrazeThreats(
  headX: number,
  headY: number,
  headR: number,
  bullets: GrazeBullet[],
  chargers: GrazeCharger[],
): { gap: number; grazed?: boolean; mark: () => void }[] {
  const out: { gap: number; grazed?: boolean; mark: () => void }[] = [];
  for (const b of bullets) {
    if (!b.enemy) continue;
    const gap = edgeGap(headX, headY, headR, b.x, b.y, b.r);
    out.push({
      gap,
      grazed: b.grazed,
      mark: () => {
        b.grazed = true;
      },
    });
  }
  for (const c of chargers) {
    if (!c.charging) continue;
    const gap = edgeGap(headX, headY, headR, c.x, c.y, c.r);
    out.push({
      gap,
      grazed: c.grazed,
      mark: () => {
        c.grazed = true;
      },
    });
  }
  return out;
}

export function fusionShowcaseEnabled(shake: string, hitstop: boolean): boolean {
  return shake !== "off" || hitstop;
}

export function dashGhostLayers(): number {
  return DASH_GHOST.layers;
}

export function r11SnakeBalanceReport(): {
  rows: { id: SnakeId; power: number; mutatorMul: number }[];
  ratio: number;
  baseline: number;
} {
  const baseline = snakeBalanceReport();
  const pressure = 1.04;
  const rows = SNAKE_IDS.map((id) => ({
    id,
    power: snakeClearPower(id) / pressure,
    mutatorMul: pressure,
  }));
  const powers = rows.map((r) => r.power);
  const ratio = Math.max(...powers) / Math.max(0.001, Math.min(...powers));
  return { rows, ratio, baseline: baseline.ratio };
}

export function mutatorHudColor(id: R11MutatorId): string {
  return R11_MUTATORS[id].color;
}
