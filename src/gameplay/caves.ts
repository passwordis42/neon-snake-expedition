/** 岩体与山洞的生成和查询。只含纯逻辑：洞内判定、洞壁生成、洞口封堵与停留升温。 */

import { CAVE, PRESS, ROCK, ROCK_PLANS, type CavePlan, type CoverPlan } from "../config/caves";
import { ARENA } from "../config/movement";
import { TAU, clamp, dist } from "./math";
import type { Wall } from "./terrain";

export interface CaveNode {
  x: number;
  y: number;
  r: number;
}

export interface CaveMouth {
  x: number;
  y: number;
  /** 朝洞外的方向 */
  ang: number;
  r: number;
  plug: Wall[];
  plugged: boolean;
}

export type CaveStage = "quiet" | "alarm" | "bomb" | "gas";

export interface Cave {
  id: number;
  nodes: CaveNode[];
  /** 节点下标对，连成洞道 */
  edges: [number, number][];
  mouths: CaveMouth[];
  x: number;
  y: number;
  reach: number;
  /** 停留热度，单位秒 */
  heat: number;
  /** 正在等爆破落点的洞口下标 */
  target: number;
  bombT: number;
  plugT: number;
  gasT: number;
  gasTick: number;
  gasX: number;
  gasY: number;
  /** 首领战中顶盖塌掉，只剩洞壁当掩体 */
  ruined: boolean;
}

/** 一整块岩体，渲染按块烘焙 */
export interface RockGroup {
  id: number;
  kind: "cave" | "cover";
  cave?: number;
  walls: Wall[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface RockLayout {
  rocks: RockGroup[];
  caves: Cave[];
}

const SOLID_HP = 1e9;

function rock(x: number, y: number, w: number, h: number, round: number, group: number): Wall {
  return { id: 0, x, y, w, h, hp: SOLID_HP, maxHp: SOLID_HP, shakeT: 0, indestructible: true, round, group };
}

const boulder = (x: number, y: number, r: number, group: number) => rock(x - r, y - r, r * 2, r * 2, r, group);

/** 点到洞道边界的有符号距离，负数在洞道里。不考虑洞口平面。 */
export function caveGap(c: Pick<Cave, "nodes" | "edges">, x: number, y: number): number {
  let best = 1e9;
  for (const [i, j] of c.edges) {
    const a = c.nodes[i];
    const b = c.nodes[j];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(x - a.x - dx * k, y - a.y - dy * k) - (a.r + (b.r - a.r) * k);
    if (d < best) best = d;
  }
  return best;
}

/** 越过洞口平面、还在洞口附近的点算洞外。 */
export function beyondMouth(c: Pick<Cave, "mouths">, x: number, y: number, slack = 0): boolean {
  return c.mouths.some((m) => {
    const dx = x - m.x;
    const dy = y - m.y;
    return dx * dx + dy * dy < (m.r * 2.4) ** 2 && dx * Math.cos(m.ang) + dy * Math.sin(m.ang) > slack;
  });
}

export function insideCave(c: Cave, x: number, y: number): boolean {
  if (Math.abs(x - c.x) > c.reach || Math.abs(y - c.y) > c.reach) return false;
  return caveGap(c, x, y) < 0 && !beyondMouth(c, x, y);
}

/** 有顶盖的山洞；塌掉的只算掩体。 */
export function caveAt(t: { caves: Cave[] }, x: number, y: number): Cave | null {
  for (const c of t.caves) if (!c.ruined && insideCave(c, x, y)) return c;
  return null;
}

export function caveStage(c: Cave): CaveStage {
  if (c.gasT > 0) return "gas";
  if (c.target >= 0) return "bomb";
  return c.heat >= CAVE.alarmAt ? "alarm" : "quiet";
}

export function openMouths(c: Cave): CaveMouth[] {
  return c.mouths.filter((m) => !m.plugged);
}

export function setPlug(m: CaveMouth, on: boolean): void {
  m.plugged = on;
  for (const w of m.plug) w.hp = on ? w.maxHp : 0;
}

/** 蛇头是否在洞里决定升温还是冷却；其他洞按比例跟着升温。 */
export function heatCaves(caves: Cave[], inside: Cave | null, dt: number): void {
  for (const c of caves) {
    const rate = inside ? (inside === c ? 1 : CAVE.share) : -CAVE.cool;
    const cap = inside === c ? 60 : CAVE.alarmAt * 0.8;
    c.heat = rate > 0 ? Math.max(c.heat, Math.min(cap, c.heat + rate * dt)) : Math.max(0, c.heat + rate * dt);
  }
}

/** 挑选要炸的洞口：永远留一个出口，优先炸离蛇头近、身上没压着蛇身的。返回 -1 表示不炸。 */
export function pickBombMouth(c: Cave, hx: number, hy: number, body: readonly { x: number; y: number }[]): number {
  if (openMouths(c).length < 2) return -1;
  let best = -1;
  let bd = 1e9;
  c.mouths.forEach((m, i) => {
    if (m.plugged || body.some((s) => Math.hypot(s.x - m.x, s.y - m.y) < m.r)) return;
    const d = Math.hypot(m.x - hx, m.y - hy);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

export function resetCaves(caves: Cave[]): void {
  for (const c of caves) {
    c.heat = 0;
    c.target = -1;
    c.bombT = c.plugT = c.gasT = c.gasTick = 0;
    c.ruined = false;
    for (const m of c.mouths) setPlug(m, false);
  }
}

/** 顶盖塌掉时洞壁裂开的位置：洞中段两侧各一处，相邻缺口隔开，剩下的断墙仍能挡弹。 */
export function breachPoints(c: Pick<Cave, "nodes" | "edges" | "mouths">): { x: number; y: number }[] {
  const picked: CaveNode[] = [];
  const out: { x: number; y: number }[] = [];
  c.nodes.forEach((n, i) => {
    if (c.mouths.some((m) => Math.hypot(m.x - n.x, m.y - n.y) < CAVE.breachR + n.r)) return;
    if (picked.some((p) => Math.hypot(p.x - n.x, p.y - n.y) < CAVE.breachGap)) return;
    picked.push(n);
    const near = c.edges.filter((e) => e.includes(i)).map(([a, b]) => c.nodes[a === i ? b : a]);
    const from = near[0];
    const to = near[1] || n;
    const a = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
    for (const k of [1, -1]) out.push({ x: n.x + Math.cos(a) * (n.r + ROCK.r) * k, y: n.y + Math.sin(a) * (n.r + ROCK.r) * k });
  });
  return out;
}

// ---- 布局 ----

function chain(pts: readonly (readonly [number, number])[], r: number, group: number): Wall[] {
  const out: Wall[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (r * 0.8)));
    for (let k = i ? 1 : 0; k <= n; k++) out.push(boulder(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, r, group));
  }
  return out;
}

function coverWalls(p: CoverPlan, group: number): Wall[] {
  if (p.at === "stone") return [boulder(p.x, p.y, p.r, group)];
  if (p.at === "slab") return p.rects.map(([x, y, w, h]) => rock(x, y, w, h, 10, group));
  if (p.at === "ridge") return chain(p.pts, p.r || ROCK.r, group);
  const r = p.r || ROCK.r;
  const span = ((p.to - p.from) * Math.PI) / 180;
  const n = Math.ceil((p.R * Math.abs(span)) / (r * 0.8));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (p.from * Math.PI) / 180 + (span * i) / n;
    return boulder(p.x + Math.cos(a) * p.R, p.y + Math.sin(a) * p.R, r, group);
  });
}

function buildCave(plan: CavePlan, id: number, group: number): { cave: Cave; walls: Wall[] } {
  const nodes: CaveNode[] = [];
  const edges: [number, number][] = [];
  const at = (x: number, y: number, r: number) => {
    const i = nodes.findIndex((n) => Math.hypot(n.x - x, n.y - y) < 4);
    return i >= 0 ? i : nodes.push({ x, y, r }) - 1;
  };
  for (const path of plan.paths) for (let i = 1; i < path.length; i++) edges.push([at(...path[i - 1]), at(...path[i])]);
  const mouths = plan.mouths.map(([p, end]): CaveMouth => {
    const path = plan.paths[p];
    const [x, y, r] = path[end ? path.length - 1 : 0];
    const [px, py] = path[end ? path.length - 2 : 1];
    const ang = Math.atan2(y - py, x - px);
    const n = 5;
    const size = (r * 2 + 16) / n;
    const plug = Array.from({ length: n }, (_, i) => {
      const off = (i - (n - 1) / 2) * size;
      const w = boulder(x - Math.sin(ang) * off - Math.cos(ang) * 6, y + Math.cos(ang) * off - Math.sin(ang) * 6, size * 0.62, group);
      return { ...w, hp: 0, maxHp: CAVE.plugHp, indestructible: undefined, plug: true };
    });
    return { x, y, ang, r, plug, plugged: false };
  });
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const cave: Cave = {
    id, nodes, edges, mouths, x, y, reach: Math.max(...nodes.map((n) => Math.max(Math.abs(n.x - x), Math.abs(n.y - y)) + n.r)),
    heat: 0, target: -1, bombT: 0, plugT: 0, gasT: 0, gasTick: 0, gasX: x, gasY: y, ruined: false,
  };

  const walls: Wall[] = [];
  const put = (px: number, py: number) => {
    if (caveGap(cave, px, py) < ROCK.r - 1.5 || beyondMouth(cave, px, py, 2)) return;
    if (walls.some((w) => Math.hypot(w.x + ROCK.r - px, w.y + ROCK.r - py) < ROCK.step * 0.72)) return;
    walls.push(boulder(px, py, ROCK.r, group));
  };
  for (const [i, j] of edges) {
    const a = nodes[i];
    const b = nodes[j];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const n = Math.ceil(len / (ROCK.step * 0.5));
    for (let k = 0; k <= n; k++) {
      const r = a.r + ((b.r - a.r) * k) / n + ROCK.r;
      const mx = a.x + ((b.x - a.x) * k) / n;
      const my = a.y + ((b.y - a.y) * k) / n;
      put(mx + nx * r, my + ny * r);
      put(mx - nx * r, my - ny * r);
    }
  }
  for (const n of nodes) {
    const R = n.r + ROCK.r;
    const k = Math.ceil((TAU * R) / (ROCK.step * 0.5));
    for (let i = 0; i < k; i++) put(n.x + Math.cos((i / k) * TAU) * R, n.y + Math.sin((i / k) * TAU) * R);
  }
  if (plan.pillar) walls.push(boulder(...plan.pillar, group));
  return { cave, walls };
}

function flipPlan(chapter: number, fx: boolean, fy: boolean): { caves: CavePlan[]; cover: CoverPlan[] } {
  const src = ROCK_PLANS[chapter] || ROCK_PLANS[0];
  const X = (x: number) => (fx ? ARENA.width - x : x);
  const Y = (y: number) => (fy ? ARENA.height - y : y);
  const deg = (a: number) => {
    let v = fx ? 180 - a : a;
    if (fy) v = -v;
    return v;
  };
  return {
    caves: src.caves.map((c) => ({ mouths: c.mouths, pillar: c.pillar && ([X(c.pillar[0]), Y(c.pillar[1]), c.pillar[2]] as const), paths: c.paths.map((p) => p.map(([x, y, r]) => [X(x), Y(y), r] as const)) })),
    cover: src.cover.map((c): CoverPlan => {
      if (c.at === "stone") return { ...c, x: X(c.x), y: Y(c.y) };
      if (c.at === "arc") return { ...c, x: X(c.x), y: Y(c.y), from: deg(c.from), to: deg(c.to) };
      if (c.at === "ridge") return { ...c, pts: c.pts.map(([x, y]) => [X(x), Y(y)] as const) };
      return { ...c, rects: c.rects.map(([x, y, w, h]) => [fx ? X(x + w) : x, fy ? Y(y + h) : y, w, h] as const) };
    }),
  };
}

/** 手工布局按种子左右、上下翻转，得到四种走法，间距保证不变。 */
export function layoutRocks(chapter: number, rng: () => number): RockLayout {
  const plan = flipPlan(chapter, rng() < 0.5, rng() < 0.5);
  const rocks: RockGroup[] = [];
  const caves: Cave[] = [];
  const add = (walls: Wall[], kind: RockGroup["kind"], cave?: number) => {
    rocks.push({
      id: rocks.length + 1, kind, cave, walls,
      x0: Math.min(...walls.map((w) => w.x)), y0: Math.min(...walls.map((w) => w.y)),
      x1: Math.max(...walls.map((w) => w.x + w.w)), y1: Math.max(...walls.map((w) => w.y + w.h)),
    });
  };
  for (const c of plan.caves) {
    const b = buildCave(c, caves.length + 1, rocks.length + 1);
    caves.push(b.cave);
    add(b.walls, "cave", b.cave.id);
  }
  for (const c of plan.cover) add(coverWalls(c, rocks.length + 1), "cover");
  return { rocks, caves };
}

/** 选出能贴身围攻的敌人：离蛇头最近的几个，已经在位的有一点优先，免得频繁换人。 */
export function pickPressers(foes: { id: number; x: number; y: number; r: number }[], x: number, y: number, held: ReadonlySet<number>): Set<number> {
  const near = foes.map((e) => ({ id: e.id, d: dist(e.x, e.y, x, y) - e.r - (held.has(e.id) ? PRESS.slack : 0) }));
  near.sort((a, b) => a.d - b.d);
  return new Set(near.slice(0, PRESS.max).map((e) => e.id));
}
