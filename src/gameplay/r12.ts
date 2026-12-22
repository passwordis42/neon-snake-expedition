/** R12：协议加算、天气对象池、战报占比与手感纯函数 */

import { ARENA, COIL, MOVE } from "../config/movement";
import { GRAZE } from "../config/r11";
import { JUICE } from "../config/r6";
import {
  ANALYTICS,
  LOW_HP,
  PROTOCOL_IDS,
  PROTOCOLS,
  TURN_FEEL,
  WEATHER,
  WEATHER_BY_CHAPTER,
  type ProtocolId,
  type TurnFeel,
  type WeatherKind,
} from "../config/r12";
import { SNAKE_IDS, type SnakeId } from "../config/snakes";
import { snakeBalanceReport, snakeClearPower } from "./r6";

export interface ProtocolMods {
  id: ProtocolId;
  dmgAdd: number;
  rateAdd: number;
  critAdd: number;
  coilDmgAdd: number;
  coilGuardAdd: number;
  headHpAdd: number;
  dashRegenAdd: number;
  skillCdAdd: number;
  shopRerollAdd: number;
  grazeUltCap: number;
}

export interface WeatherSlot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  kind: number;
  alive: boolean;
}

export interface WeaponShare {
  id: string;
  dmg: number;
  pct: number;
}

export function parseProtocolId(raw: unknown): ProtocolId {
  return raw === "coil" || raw === "firepower" || raw === "tactical" || raw === "standard" ? raw : "standard";
}

export function protocolOf(id: ProtocolId | null | undefined): ProtocolMods {
  const def = PROTOCOLS[parseProtocolId(id)];
  return {
    id: def.id,
    dmgAdd: def.dmgAdd,
    rateAdd: def.rateAdd,
    critAdd: def.critAdd,
    coilDmgAdd: def.coilDmgAdd,
    coilGuardAdd: def.coilGuardAdd,
    headHpAdd: def.headHpAdd,
    dashRegenAdd: def.dashRegenAdd,
    skillCdAdd: def.skillCdAdd,
    shopRerollAdd: def.shopRerollAdd,
    grazeUltCap: def.grazeUltCap,
  };
}

export function activeProtocol(selected: unknown, daily: boolean): ProtocolMods {
  if (daily) return protocolOf("standard");
  return protocolOf(parseProtocolId(selected));
}

export function additiveMul(baseMul: number, ...adds: number[]): number {
  let extra = 0;
  for (const a of adds) extra += a;
  return Math.max(0.05, baseMul + extra);
}

export function protocolDmgMul(baseMul: number, protocol: ProtocolMods, snakeAdd = 0, chipAdd = 0): number {
  return additiveMul(baseMul, protocol.dmgAdd, snakeAdd, chipAdd);
}

export function protocolRateMul(baseMul: number, protocol: ProtocolMods, snakeAdd = 0, chipAdd = 0): number {
  return additiveMul(baseMul, protocol.rateAdd, snakeAdd, chipAdd);
}

export function coilGuardDuration(protocol: ProtocolMods, base = JUICE.coilGuard): number {
  return base + protocol.coilGuardAdd;
}

export function skillCooldown(base: number, protocol: ProtocolMods): number {
  return Math.max(0.2, base * (1 + protocol.skillCdAdd));
}

export function shopRerollWithProtocol(cost: number, protocol: ProtocolMods): number {
  return Math.max(1, Math.round(cost * (1 + protocol.shopRerollAdd)));
}

export function grazeUltCapOf(protocol: ProtocolMods): number {
  return protocol.grazeUltCap;
}

export function headHpWithProtocol(baseHp: number, protocol: ProtocolMods): number {
  return Math.max(1, Math.round(baseHp * (1 + protocol.headHpAdd)));
}

export function dashRegenWithProtocol(base: number, protocol: ProtocolMods): number {
  return Math.max(0.2, base * (1 + protocol.dashRegenAdd));
}

export function turnFeelOf(raw: unknown): TurnFeel {
  return raw === "agile" ? "agile" : "standard";
}

export function turnOmegaMul(feel: TurnFeel): number {
  return TURN_FEEL[feel].omegaMul;
}

export function turnDampOf(feel: TurnFeel): number {
  return TURN_FEEL[feel].damp;
}

export function applyTurnFeel(omega: number, feel: TurnFeel): number {
  return omega * turnOmegaMul(feel);
}

export function smoothDesiredHeading(prev: number | null, next: number, damp: number, dt: number): number {
  if (prev === null) return next;
  const k = 1 - Math.exp(-dt / Math.max(0.016, damp));
  let d = next - prev;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return prev + d * k;
}

export function turnFeelPreservesCombat(): boolean {
  return MOVE.baseSpeed === 240 && MOVE.dashSpeed === 390 && COIL.closeDist === 58 && GRAZE.edgeDist === 28;
}

export function weatherKindOf(chapter: number): WeatherKind {
  return WEATHER_BY_CHAPTER[Math.max(0, Math.min(3, chapter))] || "rain";
}

export function weatherBudget(reduceMotion: boolean, silent = false): number {
  if (silent) return 0;
  const base = WEATHER.cap;
  return reduceMotion ? Math.floor(base * WEATHER.reduceMul) : base;
}

export class WeatherPool {
  readonly cap: number;
  readonly slots: WeatherSlot[];
  chapter = 0;
  kind: WeatherKind = "rain";
  budget: number = WEATHER.cap;

  constructor(cap: number = WEATHER.cap) {
    this.cap = Math.max(1, cap);
    this.slots = Array.from({ length: this.cap }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      max: 1,
      size: 2,
      rot: 0,
      kind: 0,
      alive: false,
    }));
  }

  get alive(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) if (this.slots[i].alive) n++;
    return n;
  }

  reset(chapter: number, reduceMotion: boolean, silent = false): void {
    this.chapter = chapter;
    this.kind = weatherKindOf(chapter);
    this.budget = Math.min(this.cap, weatherBudget(reduceMotion, silent));
    for (let i = 0; i < this.slots.length; i++) this.slots[i].alive = false;
    for (let i = 0; i < this.budget; i++) this.spawnAt(i, true);
  }

  view = { x: ARENA.width / 2, y: ARENA.height / 2, hw: 700, hh: 420 };

  spawnAt(i: number, scatter: boolean): void {
    const p = this.slots[i];
    const seed = (i * 17 + this.chapter * 31) % 997;
    const u = (seed % 100) / 100;
    const v = ((seed * 7) % 100) / 100;
    const left = this.view.x - this.view.hw;
    const top = this.view.y - this.view.hh;
    p.alive = true;
    p.rot = u * Math.PI * 2;
    p.kind = i % 7 === 0 ? 1 : 0;
    if (this.kind === "rain") {
      p.x = left + u * this.view.hw * 2;
      p.y = scatter ? top + v * this.view.hh * 2 : top - 12;
      p.vx = 70 + u * 40;
      p.vy = 280 + v * 80;
      p.size = p.kind ? 10 + u * 8 : 1.2 + u;
      p.max = p.kind ? 0.55 : 1.4;
    } else if (this.kind === "ember") {
      p.x = left + u * this.view.hw * 2;
      p.y = scatter ? top + v * this.view.hh * 2 : top + this.view.hh * 2 + 8;
      p.vx = (u - 0.5) * 18;
      p.vy = -(28 + v * 36);
      p.size = 1.6 + u * 2.2;
      p.max = 2.4 + v;
    } else if (this.kind === "frost") {
      p.x = left + u * this.view.hw * 2;
      p.y = scatter ? top + v * this.view.hh * 2 : top - 10;
      p.vx = (u - 0.5) * 22;
      p.vy = 28 + v * 24;
      p.size = p.kind ? 1.2 : 3.2 + u * 2;
      p.max = 3.2;
    } else {
      p.x = scatter ? left + u * this.view.hw * 2 : this.view.x + Math.cos(p.rot) * (this.view.hw * (0.55 + v * 0.5));
      p.y = scatter ? top + v * this.view.hh * 2 : this.view.y + Math.sin(p.rot) * (this.view.hh * (0.55 + u * 0.5));
      const dx = this.view.x - p.x;
      const dy = this.view.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * (18 + u * 16);
      p.vy = (dy / d) * (18 + v * 16);
      p.size = p.kind ? 8 + u * 10 : 1.4 + u * 1.8;
      p.max = p.kind ? 2.8 : 4.2;
    }
    p.life = p.max * (0.35 + v * 0.65);
  }

  tick(dt: number, camX: number, camY: number, viewW = 1280, viewH = 720, zoom = 1): void {
    this.view.x = camX;
    this.view.y = camY;
    this.view.hw = viewW / (2 * Math.max(0.2, zoom)) + 36;
    this.view.hh = viewH / (2 * Math.max(0.2, zoom)) + 36;
    const live = Math.min(this.budget, this.slots.length);
    for (let i = 0; i < this.slots.length; i++) {
      const p = this.slots[i];
      if (i >= live) {
        p.alive = false;
        continue;
      }
      if (!p.alive) this.spawnAt(i, false);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * (p.kind ? 1.4 : 0.6);
      p.life -= dt;
      const out =
        p.life <= 0 ||
        p.x < this.view.x - this.view.hw - 24 ||
        p.y < this.view.y - this.view.hh - 24 ||
        p.x > this.view.x + this.view.hw + 24 ||
        p.y > this.view.y + this.view.hh + 24;
      if (out) this.spawnAt(i, false);
    }
  }

  forEachAlive(fn: (p: WeatherSlot, i: number) => void): void {
    const live = Math.min(this.budget, this.slots.length);
    for (let i = 0; i < live; i++) if (this.slots[i].alive) fn(this.slots[i], i);
  }
}

export function topWeaponShares(dmgByWeapon: Record<string, number>, n = ANALYTICS.topN): WeaponShare[] {
  const entries = Object.entries(dmgByWeapon).filter(([, v]) => v > 0);
  entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = entries.reduce((a, [, v]) => a + v, 0) || 1;
  return entries.slice(0, n).map(([id, dmg]) => ({
    id,
    dmg,
    pct: dmg / total,
  }));
}

export function lowHpWarnActive(hp: number, maxHp: number, reduceMotion = false): boolean {
  void reduceMotion;
  if (maxHp <= 0) return false;
  return hp / maxHp < LOW_HP.ratio;
}

export function weatherDrawAlpha(life: number, max: number, reduceMotion: boolean): number {
  const cap = reduceMotion ? Math.min(WEATHER.alpha, 0.25) : WEATHER.alpha;
  const fade = Math.max(0.35, life / Math.max(0.2, max));
  return Math.min(cap, cap * fade);
}

export function partInViewport(
  x: number,
  y: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  zoom: number,
  pad = 24,
): boolean {
  const hw = viewW / (2 * Math.max(0.2, zoom));
  const hh = viewH / (2 * Math.max(0.2, zoom));
  return x >= camX - hw - pad && x <= camX + hw + pad && y >= camY - hh - pad && y <= camY + hh + pad;
}

export function bossReticleTargets(
  parts: { x: number; y: number; broken?: boolean; part?: string; dead?: boolean }[],
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  zoom: number,
): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const p of parts) {
    if (p.broken || p.dead || p.part === "wreck" || p.part === "core") continue;
    if (!partInViewport(p.x, p.y, camX, camY, viewW, viewH, zoom)) continue;
    out.push({ x: p.x, y: p.y });
  }
  return out;
}

export function protocolPower(protocol: ProtocolMods): { dps: number; surv: number; power: number } {
  const dps =
    (1 + protocol.dmgAdd) *
    (1 + protocol.rateAdd) *
    (1 + protocol.critAdd) *
    (1 + protocol.coilDmgAdd * 0.22);
  const surv =
    (1 + protocol.headHpAdd) *
    (1 + protocol.dashRegenAdd * 0.45) *
    (1 - protocol.skillCdAdd * 0.35) *
    (1 - protocol.shopRerollAdd * 0.15) *
    (1 + protocol.coilGuardAdd * 0.4) *
    (1 + (protocol.grazeUltCap - 25) * 0.008);
  return { dps, surv, power: dps * surv };
}

export function protocolBalanceReport(): {
  rows: { id: ProtocolId; dps: number; surv: number; power: number }[];
  ratio: number;
} {
  const rows = PROTOCOL_IDS.map((id) => {
    const p = protocolPower(protocolOf(id));
    return { id, ...p };
  });
  const powers = rows.map((r) => r.power);
  const ratio = Math.max(...powers) / Math.max(0.001, Math.min(...powers));
  return { rows, ratio };
}

export function r12SnakeProtocolReport(): {
  rows: { snake: SnakeId; protocol: ProtocolId; power: number }[];
  snakeRatio: number;
  comboRatio: number;
} {
  const base = snakeBalanceReport();
  const rows: { snake: SnakeId; protocol: ProtocolId; power: number }[] = [];
  for (const snake of SNAKE_IDS) {
    const snakePower = snakeClearPower(snake);
    for (const protocol of PROTOCOL_IDS) {
      rows.push({ snake, protocol, power: snakePower * protocolPower(protocolOf(protocol)).power });
    }
  }
  const powers = rows.map((r) => r.power);
  return {
    rows,
    snakeRatio: base.ratio,
    comboRatio: Math.max(...powers) / Math.max(0.001, Math.min(...powers)),
  };
}

export function weaponShareName(id: string, lookup: (id: string) => string | undefined): string {
  if (id === "subgun") return "轻型副炮";
  if (id === "coil") return "盘绕绞杀";
  if (id === "tail_blade") return "等离子尾刃";
  if (id === "gizmo") return "战区机关";
  return lookup(id) || id;
}
