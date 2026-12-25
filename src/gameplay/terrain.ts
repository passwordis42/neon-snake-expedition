/** 地形状态与查询。只含纯逻辑，渲染和伤害结算在引擎层。 */

import { BARREL, GRASS, TERRAIN_BY_CHAPTER, WALL, WATER } from "../config/terrain";
import { ARENA } from "../config/movement";
import { caveAt, layoutRocks, resetCaves, type Cave, type RockGroup, type RockLayout } from "./caves";
import { clamp } from "./math";
import { layDistrict, type District } from "./district";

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
  /** 不可破坏：弹药、爆炸和撞击都打不碎，只有首领能碾碎 */
  indestructible?: boolean;
  /** 圆角半径，等于半宽时是圆石 */
  round?: number;
  /** 所属岩体编号，整块烘焙成一张贴图 */
  group?: number;
  /** 堵洞口的碎石，平时不存在，每波不补 */
  plug?: boolean;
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
  district?: District;
  chapter: number;
  pools: Pool[];
  tufts: Tuft[];
  walls: Wall[];
  barrels: Barrel[];
  rocks: RockGroup[];
  caves: Cave[];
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
  return { chapter: 0, pools: [], tufts: [], walls: [], barrels: [], rocks: [], caves: [], grid: new Map() };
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

const WALL_CELL = 128;
/** 登记时外扩的距离，小于它的查询只看一格 */
const WALL_SLACK = 80;
const wallIndex = new WeakMap<Wall[], { n: number; cells: Map<number, Wall[]> }>();
const NO_WALLS: Wall[] = [];

/** 墙不会移动，首次查询时建一次格子索引。 */
function wallCells(walls: Wall[]): Map<number, Wall[]> {
  const old = wallIndex.get(walls);
  if (old && old.n === walls.length) return old.cells;
  const cells = new Map<number, Wall[]>();
  for (const w of walls) {
    const x1 = Math.floor((w.x + w.w + WALL_SLACK) / WALL_CELL);
    const y1 = Math.floor((w.y + w.h + WALL_SLACK) / WALL_CELL);
    for (let cx = Math.floor((w.x - WALL_SLACK) / WALL_CELL); cx <= x1; cx++)
      for (let cy = Math.floor((w.y - WALL_SLACK) / WALL_CELL); cy <= y1; cy++) {
        const k = cellKey(cx, cy);
        const list = cells.get(k);
        if (list) list.push(w);
        else cells.set(k, [w]);
      }
  }
  wallIndex.set(walls, { n: walls.length, cells });
  return cells;
}

/** 可能碰到半径 r 圆的墙；r 超过登记外扩时退回全表。 */
function wallsNear(t: Terrain, x: number, y: number, r: number): readonly Wall[] {
  if (r > WALL_SLACK) return t.walls;
  return wallCells(t.walls).get(cellKey(Math.floor(x / WALL_CELL), Math.floor(y / WALL_CELL))) || NO_WALLS;
}

/** 点到墙面的距离，墙内为负或 0。 */
export function wallGap(w: Wall, x: number, y: number): number {
  const q = Math.min(w.round || 0, w.w / 2, w.h / 2);
  return Math.hypot(x - clamp(x, w.x + q, w.x + w.w - q), y - clamp(y, w.y + q, w.y + w.h - q)) - q;
}

export function wallAt(t: Terrain, x: number, y: number, pad = 0): Wall | null {
  for (const w of wallsNear(t, x, y, pad)) if (wallAlive(w) && wallGap(w, x, y) <= pad) return w;
  return null;
}

/** 点附近有没有打不碎的岩体。 */
export function rockNear(t: Terrain, x: number, y: number, pad: number): boolean {
  for (const w of wallsNear(t, x, y, pad)) if (w.indestructible && wallAlive(w) && wallGap(w, x, y) <= pad) return true;
  return false;
}

export interface WallPush {
  x: number;
  y: number;
  wall: Wall | null;
  nx: number;
  ny: number;
}

/** 把圆形单位推出墙体，返回法线供滑行与撞墙判定使用。连成一片的岩体要多推几轮才不会被挤进隔壁。 */
export function pushOutOfWalls(t: Terrain, x: number, y: number, r: number, rocksOnly = false): WallPush {
  const out: WallPush = { x, y, wall: null, nx: 0, ny: 0 };
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const w of wallsNear(t, out.x, out.y, r)) {
      if (!wallAlive(w) || (rocksOnly && !w.indestructible)) continue;
      const q = Math.min(w.round || 0, w.w / 2, w.h / 2);
      const px = clamp(out.x, w.x + q, w.x + w.w - q);
      const py = clamp(out.y, w.y + q, w.y + w.h - q);
      let dx = out.x - px;
      let dy = out.y - py;
      let d = Math.hypot(dx, dy);
      if (d >= r + q - 1e-6) continue;
      if (d < 1e-4) {
        const left = out.x - w.x - q;
        const right = w.x + w.w - q - out.x;
        const top = out.y - w.y - q;
        const bottom = w.y + w.h - q - out.y;
        const m = Math.min(left, right, top, bottom);
        dx = m === left ? -1 : m === right ? 1 : 0;
        dy = dx ? 0 : m === top ? -1 : 1;
        out.x += dx * (m + q + r);
        out.y += dy * (m + q + r);
        d = 1;
      } else {
        out.x = px + (dx / d) * (r + q);
        out.y = py + (dy / d) * (r + q);
      }
      out.wall = w;
      out.nx = dx / d;
      out.ny = dy / d;
      moved = true;
    }
    if (!moved) break;
  }
  return out;
}

function segHitsWall(x1: number, y1: number, x2: number, y2: number, w: Wall): boolean {
  const q = Math.min(w.round || 0, w.w / 2, w.h / 2);
  if (q > 0 && q >= Math.min(w.w, w.h) / 2 && w.w === w.h) {
    const cx = w.x + q;
    const cy = w.y + q;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const k = clamp(((cx - x1) * dx + (cy - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return (x1 + dx * k - cx) ** 2 + (y1 + dy * k - cy) ** 2 < q * q;
  }
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, k] of [[-dx, x1 - w.x], [dx, w.x + w.w - x1], [-dy, y1 - w.y], [dy, w.y + w.h - y1]]) {
    if (Math.abs(p) < 1e-9) {
      if (k < 0) return false;
      continue;
    }
    if (p < 0) t0 = Math.max(t0, k / p);
    else t1 = Math.min(t1, k / p);
    if (t0 > t1) return false;
  }
  return true;
}

export function wallBetween(t: Terrain, x1: number, y1: number, x2: number, y2: number): Wall | null {
  const cells = wallCells(t.walls);
  const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / WALL_SLACK));
  let prev = -1;
  for (let i = 0; i <= n; i++) {
    const k = cellKey(Math.floor((x1 + ((x2 - x1) * i) / n) / WALL_CELL), Math.floor((y1 + ((y2 - y1) * i) / n) / WALL_CELL));
    if (k === prev) continue;
    prev = k;
    for (const w of cells.get(k) || NO_WALLS) if (wallAlive(w) && segHitsWall(x1, y1, x2, y2, w)) return w;
  }
  return null;
}

/** 半径 r 的圆能否沿直线走过去。 */
export function clearPath(t: Terrain, x1: number, y1: number, x2: number, y2: number, r: number): boolean {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ox = (-(y2 - y1) / d) * r;
  const oy = ((x2 - x1) / d) * r;
  return !wallBetween(t, x1 + ox, y1 + oy, x2 + ox, y2 + oy) && !wallBetween(t, x1 - ox, y1 - oy, x2 - ox, y2 - oy);
}

/** 离目标最近的空地：不压墙、不在洞里、留在场内。刷怪、道具和机关都用它落位。 */
export function openGround(t: Terrain, x: number, y: number, r: number, caves = true): { x: number; y: number } {
  const ok = (px: number, py: number) =>
    px >= 60 && py >= 60 && px <= ARENA.width - 60 && py <= ARENA.height - 60 && !wallAt(t, px, py, r) && !(caves && caveAt(t, px, py));
  if (ok(x, y)) return { x, y };
  for (let d = 24; d < 900; d += 24) {
    const n = Math.ceil((Math.PI * 2 * d) / 40);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      if (ok(px, py)) return { x: px, y: py };
    }
  }
  return { x: ARENA.width / 2, y: ARENA.height / 2 };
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

export function layoutTerrain(chapter: number, rng: () => number, keepouts: readonly Keepout[], layout: RockLayout = layoutRocks(chapter, rng), district?: District): Terrain {
  const plan = TERRAIN_BY_CHAPTER[chapter] || TERRAIN_BY_CHAPTER[0];
  const t = emptyTerrain();
  t.chapter = chapter;
  t.rocks = layout.rocks;
  t.caves = layout.caves;
  t.walls = [...layout.rocks.flatMap((r) => r.walls), ...layout.caves.flatMap((c) => c.mouths.flatMap((m) => m.plug))];
  const keep: Keepout[] = [...keepouts];
  const cx = ARENA.width / 2;
  const cy = ARENA.height / 2;

  const reserved = district ? [] : Object.values(SHOWCASE).map((s) => ({ x: cx + s.x, y: cy + s.y, r: 120 }));
  keep.push(...reserved);
  // 水面和草丛可以挨着岩体，但不能淹掉洞道和洞口
  for (const c of t.caves) {
    for (const n of c.nodes) keep.push({ x: n.x, y: n.y, r: n.r * 0.6 });
    for (const m of c.mouths) keep.push({ x: m.x + Math.cos(m.ang) * 70, y: m.y + Math.sin(m.ang) * 70, r: 60 });
  }

  if (district) {
    t.district = district;
    for (const r of t.rocks) for (const w of r.walls) keep.push({ x: w.x + w.w / 2, y: w.y + w.h / 2, r: Math.max(w.w, w.h) / 2 + 12 });
    layDistrict(t, district, keep);
  }
  const pocket = district && !district.endsWith("_zone");
  for (let i = 0; !pocket && i < plan.pools; i++) {
    const at = i === 0 && !district ? { x: cx + SHOWCASE.water.x, y: cy + SHOWCASE.water.y } : spot(rng, 240, 190, keep);
    if (!at) continue;
    const blobs = blobsAt(rng, at.x, at.y, 4 + Math.floor(rng() * 2), 50, 96);
    const b = bounds(blobs);
    t.pools.push({ id: t.pools.length + 1, blobs, ...b, iceT: 0, shockT: 0, shockGate: 0 });
    keep.push({ x: b.x, y: b.y, r: b.reach * 0.75 });
  }

  for (let i = 0; !pocket && i < plan.fields; i++) {
    const at = i === 0 && !district ? { x: cx + SHOWCASE.grass.x, y: cy + SHOWCASE.grass.y } : spot(rng, 220, 170, keep);
    if (!at) continue;
    const blobs = blobsAt(rng, at.x, at.y, 3 + Math.floor(rng() * 2), 80, 126);
    const b = bounds(blobs);
    const pts = t.tufts.length;
    for (let gx = b.x - b.reach; gx <= b.x + b.reach; gx += GRASS.stepX) {
      for (let gy = b.y - b.reach; gy <= b.y + b.reach; gy += GRASS.stepY) {
        const x = gx + (rng() - 0.5) * 38;
        const y = gy + (rng() - 0.5) * 24;
        if (x < 60 || y < 60 || x > ARENA.width - 60 || y > ARENA.height - 60) continue;
        if (!blobs.some((o) => Math.hypot(x - o.x, y - o.y) < o.r) || poolAt(t, x, y) || wallAt(t, x, y, 6) || caveAt(t, x, y)) continue;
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

  if (pocket) return t;
  if (!district) for (const r of t.rocks) for (const w of r.walls) keep.push({ x: w.x + w.w / 2, y: w.y + w.h / 2, r: Math.max(w.w, w.h) / 2 + 10 });
  t.walls.forEach((w, i) => (w.id = i + 1));
  let id = t.walls.length + 1;
  for (let i = 0; i < plan.walls; i++) {
    const shape = WALL_SHAPES[Math.floor(rng() * WALL_SHAPES.length)];
    const at = i === 0 && !district ? { x: cx + SHOWCASE.wall.x, y: cy + SHOWCASE.wall.y } : spot(rng, 230, 140, keep);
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
    const at = i === 0 && !district ? { x: cx + SHOWCASE.barrel.x, y: cy + SHOWCASE.barrel.y } : spot(rng, 150, 46, keep);
    if (!at || poolAt(t, at.x, at.y) || caveAt(t, at.x, at.y)) continue;
    t.barrels.push({ id: t.barrels.length + 1, x: at.x, y: at.y, hp: BARREL.hp, fuse: 0, mine: true, dead: false });
    keep.push({ x: at.x, y: at.y, r: 60 });
  }
  return t;
}

/** 每波开始时补回被撞碎的墙和用掉的罐子，避开正压在上面的蛇身。 */
export function restockTerrain(t: Terrain, wave: number, busy: readonly { x: number; y: number }[]): void {
  const near = (x: number, y: number, r: number) => busy.some((b) => Math.hypot(b.x - x, b.y - y) < r);
  resetCaves(t.caves);
  for (const w of t.walls) {
    if (w.plug) continue;
    if (!w.indestructible) w.maxHp = WALL.hp + WALL.hpPerWave * wave;
    if (w.hp > 0 || !near(w.x + w.w / 2, w.y + w.h / 2, 90)) w.hp = w.maxHp;
  }
  for (const b of t.barrels) {
    if (!b.dead || near(b.x, b.y, 80)) continue;
    b.dead = false;
    b.hp = BARREL.hp;
    b.fuse = 0;
  }
}
