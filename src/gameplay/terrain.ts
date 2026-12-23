/** 地形状态与查询。只含纯逻辑，渲染和伤害结算在引擎层。 */

import { BARREL, GRASS, TERRAIN_BY_CHAPTER, WALL, WATER } from "../config/terrain";
import { ARENA } from "../config/movement";
import { clamp } from "./math";

export interface Blob {
  x: number;
  y: number;
  r: number;
}

export interface Pool {
  id: number;
  blobs: Blob[];
  x: number;
  y: number;
  /** 包围半径，粗判用 */
  reach: number;
  iceT: number;
  shockT: number;
  shockGate: number;
}

export interface Tuft {
  x: number;
  y: number;
  seed: number;
  state: "alive" | "burning" | "ash";
  t: number;
  spreadT: number;
}

export interface Wall {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  shakeT: number;
}

export interface Barrel {
  id: number;
  x: number;
  y: number;
  hp: number;
  fuse: number;
  /** 玩家引爆的不伤自己 */
  mine: boolean;
  dead: boolean;
}

export interface Terrain {
  chapter: number;
  pools: Pool[];
  tufts: Tuft[];
  walls: Wall[];
  barrels: Barrel[];
  grid: Map<number, Tuft[]>;
}

export interface Keepout {
  x: number;
  y: number;
  r: number;
}

const CELL = 64;
const cellKey = (cx: number, cy: number) => cx * 4096 + cy;

export function emptyTerrain(): Terrain {
  return { chapter: 0, pools: [], tufts: [], walls: [], barrels: [], grid: new Map() };
}

/** 元球场强，>= 1 为水面内部；渲染和判定共用同一条曲线，边界看到哪就到哪。 */
export function poolField(p: Pool, x: number, y: number): number {
  let f = 0;
  for (const b of p.blobs) f += (b.r * b.r) / ((x - b.x) ** 2 + (y - b.y) ** 2 + 1);
  return f * (1 + 0.17 * Math.sin(x * 0.034 + Math.sin(y * 0.021) * 2) + 0.13 * Math.sin(y * 0.041 + Math.sin(x * 0.029) * 1.7));
}

export function poolAt(t: Terrain, x: number, y: number): Pool | null {
  for (const p of t.pools) {
    if (Math.abs(x - p.x) > p.reach || Math.abs(y - p.y) > p.reach) continue;
    if (poolField(p, x, y) >= 1) return p;
  }
  return null;
}

export function grassAt(t: Terrain, x: number, y: number, r = 30): Tuft | null {
  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  let best: Tuft | null = null;
  let bd = r * r;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const g of t.grid.get(cellKey(cx + i, cy + j)) || []) {
        const d = (g.x - x) ** 2 + (g.y - y) ** 2;
        if (g.state !== "ash" && d <= bd) {
          bd = d;
          best = g;
        }
      }
  return best;
}

export function wallAlive(w: Wall): boolean {
  return w.hp > 0;
}

export function wallAt(t: Terrain, x: number, y: number, pad = 0): Wall | null {
  for (const w of t.walls) if (wallAlive(w) && x >= w.x - pad && x <= w.x + w.w + pad && y >= w.y - pad && y <= w.y + w.h + pad) return w;
  return null;
}

export interface WallPush {
  x: number;
  y: number;
  wall: Wall | null;
  nx: number;
  ny: number;
}

/** 把圆形单位推出墙体，返回法线供滑行与撞墙判定使用。 */
export function pushOutOfWalls(t: Terrain, x: number, y: number, r: number): WallPush {
  const out: WallPush = { x, y, wall: null, nx: 0, ny: 0 };
  for (const w of t.walls) {
    if (!wallAlive(w)) continue;
    const px = clamp(out.x, w.x, w.x + w.w);
    const py = clamp(out.y, w.y, w.y + w.h);
    let dx = out.x - px;
    let dy = out.y - py;
    let d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d < 1e-4) {
      const left = out.x - w.x;
      const right = w.x + w.w - out.x;
      const top = out.y - w.y;
      const bottom = w.y + w.h - out.y;
      const m = Math.min(left, right, top, bottom);
      dx = m === left ? -1 : m === right ? 1 : 0;
      dy = dx ? 0 : m === top ? -1 : 1;
      out.x += dx * (m + r);
      out.y += dy * (m + r);
      d = 1;
    } else {
      out.x = px + (dx / d) * r;
      out.y = py + (dy / d) * r;
    }
    out.wall = w;
    out.nx = dx / d;
    out.ny = dy / d;
  }
  return out;
}

function segHitsRect(x1: number, y1: number, x2: number, y2: number, w: Wall): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - w.x], [dx, w.x + w.w - x1], [-dy, y1 - w.y], [dy, w.y + w.h - y1]]) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
      continue;
    }
    const k = q / p;
    if (p < 0) t0 = Math.max(t0, k);
    else t1 = Math.min(t1, k);
    if (t0 > t1) return false;
  }
  return true;
}

export function wallBetween(t: Terrain, x1: number, y1: number, x2: number, y2: number): Wall | null {
  for (const w of t.walls) {
    if (!wallAlive(w)) continue;
    if (Math.max(x1, x2) < w.x || Math.min(x1, x2) > w.x + w.w || Math.max(y1, y2) < w.y || Math.min(y1, y2) > w.y + w.h) continue;
    if (segHitsRect(x1, y1, x2, y2, w)) return w;
  }
  return null;
}

export function ignite(t: Terrain, x: number, y: number, r: number): number {
  let n = 0;
  for (const g of t.tufts) {
    if (g.state !== "alive" || (g.x - x) ** 2 + (g.y - y) ** 2 > r * r) continue;
    g.state = "burning";
    g.t = GRASS.burnT * (0.8 + g.seed * 0.4);
    g.spreadT = GRASS.spreadT * (0.6 + g.seed);
    n++;
  }
  return n;
}

export function tickGrass(t: Terrain, dt: number): void {
  const dry = TERRAIN_BY_CHAPTER[t.chapter]?.dry ? 0.55 : 1;
  const spread: Tuft[] = [];
  for (const g of t.tufts) {
    if (g.state === "alive") continue;
    g.t -= dt;
    if (g.state === "burning") {
      if (g.spreadT > 0 && (g.spreadT -= dt / dry) <= 0) spread.push(g);
      if (g.t <= 0) {
        g.state = "ash";
        g.t = GRASS.regrowT * (0.8 + g.seed * 0.5);
      }
    } else if (g.t <= 0) g.state = "alive";
  }
  for (const g of spread) ignite(t, g.x, g.y, GRASS.spreadR);
}

export function wetMul(wet: boolean, src: string | undefined): number {
  if (!wet) return 1;
  if (isElectric(src)) return WATER.shockMul;
  if (isFire(src)) return WATER.fireMul;
  return 1;
}

export function isElectric(src: string | undefined): boolean {
  return src === "tesla" || src === "stormgun" || src === "thunder" || src === "gizmo";
}

export function isFire(src: string | undefined): boolean {
  return src === "flamer" || src === "dragon" || src === "fire" || src === "lava" || src === "vent" || src === "grass";
}

export function isCold(src: string | undefined): boolean {
  return src === "frost" || src === "zero";
}

/** 撞墙伤害随击退速度增长，低于阈值只是被挡住。 */
export function slamDamage(speed: number, maxHp: number, wave: number): number {
  if (speed < WALL.slamSpeed) return 0;
  return speed * WALL.slamDmg * (1 + WALL.slamPerWave * 10 * wave) + maxHp * 0.06;
}

export function barrelDamage(wave: number): number {
  return BARREL.dmg + BARREL.dmgPerWave * Math.max(0, wave);
}

export function debrisDamage(wave: number): number {
  return WALL.debrisDmg + WALL.debrisPerWave * Math.max(0, wave);
}

// ---- 布局 ----

function clear(x: number, y: number, r: number, keep: readonly Keepout[]): boolean {
  return keep.every((k) => Math.hypot(x - k.x, y - k.y) > r + k.r);
}

function spot(rng: () => number, margin: number, r: number, keep: readonly Keepout[]): { x: number; y: number } | null {
  for (let i = 0; i < 40; i++) {
    const x = margin + rng() * (ARENA.width - margin * 2);
    const y = margin + rng() * (ARENA.height - margin * 2);
    if (clear(x, y, r, keep)) return { x, y };
  }
  return null;
}

function blobsAt(rng: () => number, x: number, y: number, n: number, r0: number, r1: number): Blob[] {
  const out: Blob[] = [{ x, y, r: r1 * 0.82 }];
  let a = rng() * Math.PI * 2;
  for (let i = 1; i < n; i++) {
    const prev = out[Math.floor(rng() * i)];
    const r = r0 + rng() * (r1 - r0);
    a += 1.2 + rng() * 2;
    out.push({ x: clamp(prev.x + Math.cos(a) * (prev.r + r) * 0.62, 90, ARENA.width - 90), y: clamp(prev.y + Math.sin(a) * (prev.r + r) * 0.62, 90, ARENA.height - 90), r });
  }
  return out;
}

function bounds(blobs: Blob[]): { x: number; y: number; reach: number } {
  const x = blobs.reduce((a, b) => a + b.x, 0) / blobs.length;
  const y = blobs.reduce((a, b) => a + b.y, 0) / blobs.length;
  return { x, y, reach: Math.max(...blobs.map((b) => Math.hypot(b.x - x, b.y - y) + b.r * 1.9)) };
}

const WALL_SHAPES: [number, number, boolean][][] = [
  [[0, 0, true], [1, 0, true]],
  [[0, 0, true], [1, 0, true], [2, 0, true]],
  [[0, 0, false], [0, 1, false]],
  [[0, 0, false], [0, 1, false], [0, 2, false]],
  [[0, 0, true], [1, 0, true], [0, 0.5, false]],
  [[0, 0, false], [0, 1, false], [0.5, 2, true]],
];

/** 首个章节在出生点附近各放一处，让玩家第一波就能碰到四种地形。 */
const SHOWCASE = { water: { x: 430, y: 270 }, grass: { x: -430, y: -230 }, wall: { x: 330, y: -230 }, barrel: { x: -330, y: 240 } };

export function layoutTerrain(chapter: number, rng: () => number, keepouts: readonly Keepout[]): Terrain {
  const plan = TERRAIN_BY_CHAPTER[chapter] || TERRAIN_BY_CHAPTER[0];
  const t = emptyTerrain();
  t.chapter = chapter;
  const keep: Keepout[] = [...keepouts];
  const cx = ARENA.width / 2;
  const cy = ARENA.height / 2;

  const reserved = Object.values(SHOWCASE).map((s) => ({ x: cx + s.x, y: cy + s.y, r: 120 }));
  keep.push(...reserved);

  for (let i = 0; i < plan.pools; i++) {
    const at = i === 0 ? { x: cx + SHOWCASE.water.x, y: cy + SHOWCASE.water.y } : spot(rng, 240, 190, keep);
    if (!at) continue;
    const blobs = blobsAt(rng, at.x, at.y, 4 + Math.floor(rng() * 2), 50, 96);
    const b = bounds(blobs);
    t.pools.push({ id: i + 1, blobs, ...b, iceT: 0, shockT: 0, shockGate: 0 });
    keep.push({ x: b.x, y: b.y, r: b.reach * 0.75 });
  }

  for (let i = 0; i < plan.fields; i++) {
    const at = i === 0 ? { x: cx + SHOWCASE.grass.x, y: cy + SHOWCASE.grass.y } : spot(rng, 220, 170, keep);
    if (!at) continue;
    const blobs = blobsAt(rng, at.x, at.y, 3 + Math.floor(rng() * 2), 80, 126);
    const b = bounds(blobs);
    const pts = t.tufts.length;
    for (let gx = b.x - b.reach; gx <= b.x + b.reach; gx += GRASS.stepX) {
      for (let gy = b.y - b.reach; gy <= b.y + b.reach; gy += GRASS.stepY) {
        const x = gx + (rng() - 0.5) * 38;
        const y = gy + (rng() - 0.5) * 24;
        if (x < 60 || y < 60 || x > ARENA.width - 60 || y > ARENA.height - 60) continue;
        if (!blobs.some((o) => Math.hypot(x - o.x, y - o.y) < o.r) || poolAt(t, x, y)) continue;
        t.tufts.push({ x, y, seed: rng(), state: "alive", t: 0, spreadT: 0 });
      }
    }
    if (t.tufts.length > pts) keep.push({ x: b.x, y: b.y, r: b.reach * 0.55 });
  }
  for (const g of t.tufts) {
    const k = cellKey(Math.floor(g.x / CELL), Math.floor(g.y / CELL));
    const list = t.grid.get(k);
    if (list) list.push(g);
    else t.grid.set(k, [g]);
  }

  let id = 1;
  for (let i = 0; i < plan.walls; i++) {
    const shape = WALL_SHAPES[Math.floor(rng() * WALL_SHAPES.length)];
    const at = i === 0 ? { x: cx + SHOWCASE.wall.x, y: cy + SHOWCASE.wall.y } : spot(rng, 230, 140, keep);
    if (!at) continue;
    for (const [ux, uy, flat] of shape) {
      const w = flat ? WALL.long : WALL.thick;
      const h = flat ? WALL.thick : WALL.long;
      const x = at.x - 100 + ux * WALL.long;
      const y = at.y - 100 + uy * WALL.long;
      t.walls.push({ id: id++, x, y, w, h, hp: WALL.hp, maxHp: WALL.hp, shakeT: 0 });
    }
    keep.push({ x: at.x, y: at.y, r: 140 });
  }

  for (let i = 0; i < plan.barrels; i++) {
    const at = i === 0 ? { x: cx + SHOWCASE.barrel.x, y: cy + SHOWCASE.barrel.y } : spot(rng, 150, 46, keep);
    if (!at || poolAt(t, at.x, at.y)) continue;
    t.barrels.push({ id: i + 1, x: at.x, y: at.y, hp: BARREL.hp, fuse: 0, mine: true, dead: false });
    keep.push({ x: at.x, y: at.y, r: 60 });
  }
  return t;
}

/** 每波开始时补回被撞碎的墙和用掉的罐子，避开正压在上面的蛇身。 */
export function restockTerrain(t: Terrain, wave: number, busy: readonly { x: number; y: number }[]): void {
  const near = (x: number, y: number, r: number) => busy.some((b) => Math.hypot(b.x - x, b.y - y) < r);
  for (const w of t.walls) {
    w.maxHp = WALL.hp + WALL.hpPerWave * wave;
    if (w.hp > 0 || !near(w.x + w.w / 2, w.y + w.h / 2, 90)) w.hp = w.maxHp;
  }
  for (const b of t.barrels) {
    if (!b.dead || near(b.x, b.y, 80)) continue;
    b.dead = false;
    b.hp = BARREL.hp;
    b.fuse = 0;
  }
}
