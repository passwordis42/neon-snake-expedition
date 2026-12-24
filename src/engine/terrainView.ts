/** 地形渲染：水面、草丛、护墙、爆燃罐都烘焙成贴图；水面按像素计算，分摊到多帧完成。 */

import { Container, Rectangle, Sprite, Texture } from "pixi.js";
import { TERRAIN_BY_CHAPTER, WALL, type TerrainPlan } from "../config/terrain";
import { wallAlive, type Barrel, type Pool, type Terrain, type Tuft, type Wall } from "../gameplay/terrain";
import type { Cave } from "../gameplay/caves";
import type { FxSystem } from "./fx";
import { RockView } from "./rockView";
import { ShapeLayer } from "./shapes";

const POOL_RES = 0.5;
const TUFT = 84;
const TUFT_KINDS = 4;
const WALL_PAD = 14;
const WALL_RISE = 20;
const CRACKS = 4;
const BARREL_SIZE = 60;
const PLUG = 84;

export interface TerrainWindow {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 会压弯草丛的东西：蛇节用 radius，敌人用 r */
export type TerrainActor = { x: number; y: number } & ({ r: number } | { radius: number });

function seen(win: TerrainWindow, x: number, y: number, r: number): boolean {
  return x + r > win.x0 && x - r < win.x1 && y + r > win.y0 && y - r < win.y1;
}

interface PoolSprites {
  pool: Pool;
  water: Sprite;
  shineA: Sprite;
  shineB: Sprite;
  ice: Sprite;
  iceReady: boolean;
}

/** 可分段执行的烘焙：每次 next 算一行 */
type Bake = Generator<void, void, void>;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext("2d")!];
}

const SINE = 4096;
const SINE_K = SINE / (Math.PI * 2);
const SIN = Float32Array.from({ length: SINE }, (_, i) => Math.sin(i / SINE_K));
const sin = (a: number) => SIN[(a * SINE_K) & (SINE - 1)];

function noise(x: number, y: number): number {
  return sin(x * 0.041 + sin(y * 0.033) * 2.1) * 0.5 + sin(y * 0.052 + sin(x * 0.027 + 1.7) * 1.8) * 0.5;
}

/** noise(x * kx + ox, y * ky + oy) 逐行求值：只随列变的部分预先算好 */
function rowNoise(n: number, left: number, kx: number, ox: number, ky: number, oy: number): (wy: number) => (k: number) => number {
  const ax = new Float32Array(n);
  const bx = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const x = (left + k / POOL_RES) * kx + ox;
    ax[k] = x * 0.041;
    bx[k] = sin(x * 0.027 + 1.7) * 1.8;
  }
  return (wy) => {
    const y = wy * ky + oy;
    const r = sin(y * 0.033) * 2.1;
    const q = y * 0.052;
    return (k) => sin(ax[k] + r) * 0.5 + sin(q + bx[k]) * 0.5;
  };
}

/** 与 gameplay/terrain 的 poolField 同式，逐行求值 */
function rowField(p: Pool, n: number): (wy: number, out: Float32Array) => void {
  const xs = Float32Array.from({ length: n }, (_, k) => p.x - p.reach + k / POOL_RES);
  const sx = xs.map((x) => Math.sin(x * 0.029) * 1.7);
  return (wy, out) => {
    const r = Math.sin(wy * 0.021) * 2;
    for (let k = 0; k < n; k++) {
      const x = xs[k];
      let f = 0;
      for (const b of p.blobs) {
        const dx = x - b.x;
        const dy = wy - b.y;
        f += (b.r * b.r) / (dx * dx + dy * dy + 1);
      }
      out[k] = f * (1 + 0.17 * sin(x * 0.034 + r) + 0.13 * sin(wy * 0.041 + sx[k]));
    }
  };
}

/** 透明度曲线 (1 - |v| * 7) ** 1.6 的查表 */
const LINE = Float32Array.from({ length: 257 }, (_, i) => (1 - i / 256) ** 1.6);
const shineLine = (v: number) => LINE[Math.min(256, Math.abs(v) * 1792) | 0];

function* bakeWater(p: Pool, plan: TerrainPlan, done: (c: Record<"water" | "shineA" | "shineB", HTMLCanvasElement>) => void): Bake {
  const n = Math.ceil(p.reach * 2 * POOL_RES);
  const [water, gw] = canvas(n, n);
  const [shineA, ga] = canvas(n, n);
  const [shineB, gb] = canvas(n, n);
  const dw = gw.createImageData(n, n);
  const da = ga.createImageData(n, n);
  const db = gb.createImageData(n, n);
  const [dr, dg, dbl] = plan.waterDeep;
  const rr = (plan.waterRim >> 16) & 255;
  const rg = (plan.waterRim >> 8) & 255;
  const rb = plan.waterRim & 255;
  const put = (d: ImageData, i: number, r: number, g: number, b: number, a: number) => {
    d.data[i] = r;
    d.data[i + 1] = g;
    d.data[i + 2] = b;
    d.data[i + 3] = a;
  };
  const left = p.x - p.reach;
  const field = rowField(p, n);
  const body = rowNoise(n, left, 1, 0, 1, 0);
  const waveA = rowNoise(n, left, 1.6, 0, 1.9, 0);
  const waveB = rowNoise(n, left, 1.9, 90, 1.5, -40);
  const row = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const wy = p.y - p.reach + j / POOL_RES;
    field(wy, row);
    const nb = body(wy);
    const na = waveA(wy);
    const nc = waveB(wy);
    for (let k = 0; k < n; k++) {
      const f = row[k];
      if (f < 0.72) continue;
      const i = (j * n + k) * 4;
      if (f < 1) {
        put(dw, i, 2, 4, 9, ((f - 0.72) / 0.28) * 165);
        continue;
      }
      const rim = Math.max(0, 1 - (f - 1) / 0.11);
      const depth = Math.min(1, (f - 1) / 1.5);
      const lit = 1.5 - depth * 0.85 + nb(k) * 0.16;
      const glow = rim * rim * 0.9 + Math.max(0, 1 - (f - 1) / 0.5) * 0.16;
      put(dw, i, dr * lit + rr * glow, dg * lit + rg * glow, dbl * lit + rb * glow, 236);
      if (f > 1.1) {
        const edge = Math.min(1, (f - 1.1) / 0.3);
        put(da, i, rr, rg, rb, 150 * edge * shineLine(na(k)));
        put(db, i, 210, 245, 255, 120 * edge * shineLine(nc(k)));
      }
    }
    yield;
  }
  gw.putImageData(dw, 0, 0);
  ga.putImageData(da, 0, 0);
  gb.putImageData(db, 0, 0);
  done({ water, shineA, shineB });
}

function* bakeIce(p: Pool, done: (c: HTMLCanvasElement) => void): Bake {
  const n = Math.ceil(p.reach * 2 * POOL_RES);
  const [ice, gi] = canvas(n, n);
  const di = gi.createImageData(n, n);
  const plates = Array.from({ length: 24 }, (_, i) => {
    const a = i * 2.4;
    const d = Math.sqrt((i + 0.5) / 24) * p.reach * 0.8;
    return { x: p.x + Math.cos(a) * d + noise(i * 71, p.x) * 22, y: p.y + Math.sin(a) * d + noise(p.y, i * 53) * 22 };
  });
  const left = p.x - p.reach;
  const field = rowField(p, n);
  const grain = rowNoise(n, left, 2, 0, 2, 0);
  const row = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const wy = p.y - p.reach + j / POOL_RES;
    field(wy, row);
    const ng = grain(wy);
    for (let k = 0; k < n; k++) {
      const f = row[k];
      if (f < 1) continue;
      const wx = left + k / POOL_RES;
      let d1 = 1e9;
      let d2 = 1e9;
      let id = 0;
      for (let q = 0; q < plates.length; q++) {
        const dx = wx - plates[q].x;
        const dy = wy - plates[q].y;
        const d = dx * dx + dy * dy;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = q;
        } else if (d < d2) d2 = d;
      }
      const rim = Math.max(0, 1 - (f - 1) / 0.11);
      const seam = Math.max(0, 1 - (Math.sqrt(d2) - Math.sqrt(d1)) / 5);
      const v = 0.24 + ((id * 37) % 11) * 0.022 + seam * 0.5 + rim * 0.5 + ng(k) * 0.03;
      const i = (j * n + k) * 4;
      di.data[i] = 70 + 130 * v;
      di.data[i + 1] = 128 + 125 * v;
      di.data[i + 2] = 178 + 90 * v;
      di.data[i + 3] = 238;
    }
    yield;
  }
  gi.putImageData(di, 0, 0);
  done(ice);
}

function bakeTuft(kind: number, plan: TerrainPlan, ash: boolean): HTMLCanvasElement {
  const s = TUFT * 1.5;
  const [c, g] = canvas(s, s);
  const base = s * 0.8;
  const shade = g.createRadialGradient(s / 2, base, 2, s / 2, base, s * 0.42);
  shade.addColorStop(0, ash ? "rgba(0,0,0,.6)" : "rgba(0,0,0,.45)");
  shade.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = shade;
  g.setTransform(1, 0, 0, 0.5, 0, base * 0.5);
  g.fillRect(0, 0, s, s * 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const blades = ash ? 9 : 22;
  for (let i = 0; i < blades; i++) {
    const q = (i * 0.618 + kind * 0.29) % 1;
    const w = (i * 0.377 + kind * 0.17) % 1;
    const x = s * (0.16 + q * 0.68);
    const y = base - 12 + w * 20;
    const h = (ash ? 9 : 34 + ((i * 7 + kind * 5) % 26)) * (1 - Math.abs(q - 0.5) * 0.5);
    const lean = (q - 0.5) * 30 + Math.sin(i * 2.7 + kind) * 9;
    const wide = ash ? 2.6 : 4.4;
    const grad = g.createLinearGradient(x, y, x + lean, y - h);
    grad.addColorStop(0, ash ? "#0b0a0c" : plan.grass[0]);
    grad.addColorStop(0.7, ash ? "#26211f" : plan.grass[1]);
    grad.addColorStop(1, ash ? "#5a3a26" : plan.grassTip);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - wide, y);
    g.quadraticCurveTo(x - wide * 0.4 + lean * 0.2, y - h * 0.6, x + lean, y - h);
    g.quadraticCurveTo(x + wide * 1.1 + lean * 0.3, y - h * 0.5, x + wide, y);
    g.fill();
  }
  return c;
}

function crackPath(g: CanvasRenderingContext2D, w: number, h: number, stage: number): void {
  for (let c = 0; c < stage * 3; c++) {
    let x = w * ((c * 0.41 + 0.18) % 1);
    let y = h * ((c * 0.67 + 0.3) % 1);
    let a = c * 2.4;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 3 + stage; s++) {
      a += Math.sin(c * 5.1 + s * 2.3) * 1.1;
      x += Math.cos(a) * (6 + stage * 2);
      y += Math.sin(a) * (5 + stage * 2);
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

function bakeWall(w: number, h: number, stage: number, accent: string): HTMLCanvasElement {
  const S = 2;
  const [c, g] = canvas((w + WALL_PAD * 2) * S, (h + WALL_RISE + WALL_PAD * 2) * S);
  g.scale(S, S);
  g.translate(WALL_PAD, WALL_PAD);
  g.save();
  g.filter = "blur(5px)";
  g.fillStyle = "rgba(0,0,0,.62)";
  g.fillRect(5, WALL_RISE + 4, w + 5, h + 5);
  g.restore();
  const face = g.createLinearGradient(0, h, 0, h + WALL_RISE);
  face.addColorStop(0, "#1b2233");
  face.addColorStop(1, "#090c14");
  g.fillStyle = face;
  g.fillRect(0, h - 2, w, WALL_RISE + 2);
  g.fillStyle = "rgba(255,196,60,.8)";
  for (let x = -8; x < w; x += 16) {
    g.beginPath();
    g.moveTo(Math.max(0, x), h + 12);
    g.lineTo(Math.min(w, Math.max(0, x + 8)), h + 12);
    g.lineTo(Math.min(w, Math.max(0, x + 2)), h + 17);
    g.lineTo(Math.max(0, x - 6), h + 17);
    g.fill();
  }
  const top = g.createLinearGradient(0, 0, w * 0.4, h);
  top.addColorStop(0, "#6c7a96");
  top.addColorStop(0.5, "#46516a");
  top.addColorStop(1, "#323a50");
  g.fillStyle = top;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.22)";
  g.fillRect(0, 0, w, 1.5);
  g.fillRect(0, 0, 1.5, h);
  g.fillStyle = "rgba(12,16,26,.85)";
  g.fillRect(7, 7, w - 14, h - 14);
  const inner = g.createLinearGradient(0, 7, 0, h - 7);
  inner.addColorStop(0, "#2a3348");
  inner.addColorStop(1, "#1c2334");
  g.fillStyle = inner;
  g.fillRect(9, 9, w - 18, h - 18);
  g.save();
  g.shadowColor = accent;
  g.shadowBlur = stage >= 2 ? 4 : 10;
  g.strokeStyle = accent;
  g.globalAlpha = stage >= 2 ? 0.45 : 1;
  g.lineWidth = 2;
  if (w > h) {
    g.beginPath();
    g.moveTo(16, h / 2);
    g.lineTo(w - 16, h / 2);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(w / 2, 16);
    g.lineTo(w / 2, h - 16);
    g.stroke();
  }
  g.restore();
  g.fillStyle = "#93a3c2";
  for (const [x, y] of [[4, 4], [w - 4, 4], [4, h - 4], [w - 4, h - 4]]) {
    g.beginPath();
    g.arc(x, y, 1.7, 0, 7);
    g.fill();
  }
  if (stage) {
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.strokeStyle = "rgba(4,6,12,.95)";
    g.lineWidth = 2.4;
    crackPath(g, w, h, stage);
    g.strokeStyle = "rgba(255,170,90,.55)";
    g.lineWidth = 0.8;
    crackPath(g, w, h, stage);
    g.restore();
  }
  return c;
}

function bakeRubble(w: number, h: number): HTMLCanvasElement {
  const S = 2;
  const [c, g] = canvas((w + WALL_PAD * 2) * S, (h + WALL_RISE + WALL_PAD * 2) * S);
  g.scale(S, S);
  g.translate(WALL_PAD, WALL_PAD + WALL_RISE * 0.6);
  for (let i = 0; i < 26; i++) {
    const x = w * ((i * 0.618) % 1);
    const y = h * ((i * 0.377) % 1);
    const r = 3 + ((i * 5) % 7);
    g.fillStyle = "rgba(0,0,0,.5)";
    g.fillRect(x - r + 2, y - r / 2 + 3, r * 1.8, r * 1.2);
    g.fillStyle = ["#39435a", "#2a3246", "#4a566f"][i % 3];
    g.beginPath();
    g.moveTo(x - r, y);
    g.lineTo(x - r * 0.2, y - r * 0.8);
    g.lineTo(x + r, y - r * 0.2);
    g.lineTo(x + r * 0.4, y + r * 0.7);
    g.fill();
  }
  return c;
}

function bakePlug(): HTMLCanvasElement {
  const [c, g] = canvas(PLUG, PLUG);
  g.translate(PLUG / 2, PLUG / 2);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const d = i ? 14 + (i % 3) * 7 : 0;
    const r = 15 - (i % 4) * 2;
    for (const [off, fill] of [[5, "rgba(0,0,0,.6)"], [0, ["#8d8378", "#6a6158", "#a59888"][i % 3]]] as const) {
      g.fillStyle = fill;
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(Math.cos(a) * d + Math.cos(k + a) * r * (0.8 + ((k * i) % 3) * 0.15), Math.sin(a) * d + off + Math.sin(k + a) * r * 0.9);
      g.fill();
    }
  }
  return c;
}

function bakeBarrel(): HTMLCanvasElement {
  const S = 2;
  const [c, g] = canvas(BARREL_SIZE * S, BARREL_SIZE * S);
  g.scale(S, S);
  g.translate(BARREL_SIZE / 2, BARREL_SIZE / 2);
  g.save();
  g.filter = "blur(4px)";
  g.fillStyle = "rgba(0,0,0,.6)";
  g.beginPath();
  g.ellipse(3, 9, 19, 14, 0, 0, 7);
  g.fill();
  g.restore();
  const side = g.createLinearGradient(-17, 0, 17, 0);
  side.addColorStop(0, "#5e1420");
  side.addColorStop(0.35, "#e0452f");
  side.addColorStop(0.55, "#ff8a4a");
  side.addColorStop(1, "#4a0f1c");
  g.fillStyle = side;
  g.beginPath();
  g.ellipse(0, 9, 17, 11, 0, 0, Math.PI);
  g.lineTo(-17, -6);
  g.lineTo(17, -6);
  g.fill();
  g.fillRect(-17, -6, 34, 15);
  g.fillStyle = "rgba(16,8,12,.85)";
  g.fillRect(-17, 1, 34, 4);
  g.fillStyle = "#ffd24a";
  for (let x = -15; x < 15; x += 8) g.fillRect(x, 1.6, 4, 2.8);
  g.fillStyle = "#7d1c26";
  g.beginPath();
  g.ellipse(0, -6, 17, 11, 0, 0, 7);
  g.fill();
  g.strokeStyle = "#ff9a5c";
  g.lineWidth = 1.4;
  g.stroke();
  const core = g.createRadialGradient(0, -6, 0, 0, -6, 9);
  core.addColorStop(0, "#fff6c8");
  core.addColorStop(0.4, "#ffc23d");
  core.addColorStop(1, "rgba(255,90,30,0)");
  g.fillStyle = core;
  g.beginPath();
  g.ellipse(0, -6, 9, 6, 0, 0, 7);
  g.fill();
  return c;
}

export class TerrainView {
  root = new Container();
  private rocks = new RockView();
  /** 山洞顶盖，要盖在角色上面，由外部挂到更高的层 */
  readonly roof = this.rocks.roof;
  /** 水面流光，低画质关闭 */
  shine = true;
  private pools: PoolSprites[] = [];
  private water: Bake[] = [];
  private ice = new Map<PoolSprites, Bake>();
  private grass: ShapeLayer | null = null;
  private tufts: Sprite[] = [];
  private walls: (Sprite | null)[] = [];
  private barrels: Sprite[] = [];
  private baked: Texture[] = [];
  private live: Texture[] = [];
  private ash: Texture[] = [];
  private wallTex = new Map<string, Texture>();
  private bend = new Float32Array(0);

  /** 水面全部画完；冰面在此之后继续慢慢补 */
  get ready(): boolean {
    return !this.water.length;
  }

  /** 推进烘焙，最多占用 budget 毫秒 */
  step(budget: number): void {
    if (!this.water.length && !this.ice.size) return;
    const until = performance.now() + budget;
    while (performance.now() < until) {
      if (this.water.length) {
        if (this.water[0].next().done) this.water.shift();
        continue;
      }
      const next = this.ice.entries().next().value;
      if (!next) return;
      if (next[1].next().done) this.ice.delete(next[0]);
    }
  }

  finish(): void {
    for (const job of this.water) while (!job.next().done);
    this.water = [];
  }

  build(t: Terrain, accent: string, webgl: boolean): void {
    this.root.removeChild(this.rocks.ground);
    for (const c of this.root.removeChildren()) c.destroy();
    for (const x of this.baked) x.destroy(true);
    this.baked = [];
    this.bend = new Float32Array(t.tufts.length);
    this.water = [];
    this.ice.clear();
    const plan = TERRAIN_BY_CHAPTER[t.chapter] || TERRAIN_BY_CHAPTER[0];
    const tex = (c: HTMLCanvasElement) => {
      const x = Texture.from(c);
      this.baked.push(x);
      return x;
    };
    const sprite = (x: Texture, ax = 0.5, ay = 0.5) => {
      const s = new Sprite(x);
      s.anchor.set(ax, ay);
      this.root.addChild(s);
      return s;
    };
    this.pools = t.pools.map((pool) => {
      const mk = () => {
        const s = sprite(Texture.EMPTY);
        s.position.set(pool.x, pool.y);
        s.scale.set(1 / POOL_RES);
        return s;
      };
      const out: PoolSprites = { pool, water: mk(), shineA: mk(), shineB: mk(), ice: mk(), iceReady: false };
      out.shineA.blendMode = "add";
      out.shineB.blendMode = "add";
      this.water.push(
        bakeWater(pool, plan, (c) => {
          out.water.texture = tex(c.water);
          out.shineA.texture = tex(c.shineA);
          out.shineB.texture = tex(c.shineB);
        })
      );
      this.ice.set(
        out,
        bakeIce(pool, (c) => {
          out.ice.texture = tex(c);
          out.iceReady = true;
        })
      );
      return out;
    });
    this.rocks.build(t);
    this.root.addChild(this.rocks.ground);
    this.wallTex.clear();
    for (const [w, h] of [[WALL.long, WALL.thick], [WALL.thick, WALL.long]]) {
      for (let s = 0; s < CRACKS; s++) this.wallTex.set(`${w}:${s}`, tex(bakeWall(w, h, s, accent)));
      this.wallTex.set(`${w}:rubble`, tex(bakeRubble(w, h)));
    }
    const plug = tex(bakePlug());
    this.buildGrass(t, plan, tex, sprite, webgl);
    this.walls = t.walls.map((w) => {
      if (w.indestructible) return null;
      if (w.plug) {
        const s = sprite(plug);
        s.position.set(w.x + w.w / 2, w.y + w.h / 2);
        s.scale.set((w.w * 1.25) / PLUG);
        s.rotation = w.id * 1.9;
        return s;
      }
      const s = sprite(this.wallTex.get(`${w.w}:0`)!, 0, 0);
      s.scale.set(0.5);
      return s;
    });
    const bt = tex(bakeBarrel());
    this.barrels = t.barrels.map((b) => {
      const s = sprite(bt);
      s.position.set(b.x, b.y);
      s.scale.set(0.5);
      return s;
    });
  }

  /** 八张草丛图拼成一张，整片草一次绘制 */
  private buildGrass(t: Terrain, plan: TerrainPlan, tex: (c: HTMLCanvasElement) => Texture, sprite: (x: Texture, ax?: number, ay?: number) => Sprite, webgl: boolean): void {
    const cells = [...Array(TUFT_KINDS * 2)].map((_, i) => bakeTuft(i % TUFT_KINDS, plan, i >= TUFT_KINDS));
    const size = cells[0].width;
    const [sheet, g] = canvas(size * TUFT_KINDS, size * 2);
    cells.forEach((c, i) => g.drawImage(c, (i % TUFT_KINDS) * size, Math.floor(i / TUFT_KINDS) * size));
    const base = tex(sheet);
    const frames = cells.map((_, i) => new Texture({ source: base.source, frame: new Rectangle((i % TUFT_KINDS) * size, Math.floor(i / TUFT_KINDS) * size, size, size) }));
    this.live = frames.slice(0, TUFT_KINDS);
    this.ash = frames.slice(TUFT_KINDS);
    this.grass = webgl ? new ShapeLayer(base, 128) : null;
    if (this.grass) this.root.addChild(this.grass);
    this.tufts = webgl ? [] : t.tufts.map(() => sprite(this.live[0], 0.5, 0.8));
  }

  sync(t: Terrain, time: number, dt: number, win: TerrainWindow, actors: readonly TerrainActor[], fxs: FxSystem, roofAlpha: (c: Cave) => number): void {
    this.rocks.sync(time, dt, win, roofAlpha);
    for (const p of this.pools) this.syncPool(p, time, seen(win, p.pool.x, p.pool.y, p.pool.reach), fxs);
    this.grass?.clear();
    for (let i = 0; i < t.tufts.length; i++) this.syncTuft(i, t.tufts[i], this.tufts[i], time, dt, seen(win, t.tufts[i].x, t.tufts[i].y, TUFT), actors, fxs);
    this.grass?.commit();
    for (let i = 0; i < t.walls.length; i++) this.syncWall(t.walls[i], this.walls[i], win);
    for (let i = 0; i < t.barrels.length; i++) this.syncBarrel(t.barrels[i], this.barrels[i], time, win, fxs);
  }

  private syncPool(p: PoolSprites, time: number, on: boolean, fxs: FxSystem): void {
    const frozen = Math.min(1, p.pool.iceT * 2.5);
    if (on && frozen > 0 && !p.iceReady) {
      const job = this.ice.get(p);
      while (job && !job.next().done);
      this.ice.delete(p);
    }
    p.water.visible = on && frozen < 1;
    p.ice.visible = on && frozen > 0;
    p.shineA.visible = p.shineB.visible = this.shine && on && frozen < 1;
    if (!on) return;
    p.ice.alpha = frozen;
    const live = 1 - frozen;
    const shock = Math.max(0, p.pool.shockT);
    const boost = shock > 0 ? 1.6 + Math.random() : 1;
    p.shineA.alpha = Math.min(1, live * (0.42 + 0.22 * Math.sin(time * 1.3 + p.pool.id)) * boost);
    p.shineB.alpha = Math.min(1, live * (0.36 + 0.24 * Math.sin(time * 1.9 + p.pool.id * 2)) * boost);
    p.shineA.position.set(p.pool.x + Math.sin(time * 0.6) * 6, p.pool.y + Math.cos(time * 0.5) * 5);
    p.shineB.position.set(p.pool.x - Math.sin(time * 0.45) * 7, p.pool.y + Math.sin(time * 0.7) * 4);
    if (shock > 0) {
      for (const b of p.pool.blobs) fxs.draw("glow", "under", b.x, b.y, 0, b.r * 2.6, b.r * 2.6, 0x7df3ff, Math.min(0.5, shock));
      if (Math.random() < 0.3) {
        const a = p.pool.blobs[Math.floor(Math.random() * p.pool.blobs.length)];
        const q = Math.random() * 6.3;
        fxs.bolt(a.x + Math.cos(q) * a.r * 0.8, a.y + Math.sin(q) * a.r * 0.8, a.x - Math.cos(q + 0.6) * a.r * 0.7, a.y - Math.sin(q + 0.6) * a.r * 0.7, 0xbdf8ff, 1.8, 0.1);
      }
    }
  }

  private syncTuft(i: number, g: Tuft, s: Sprite | undefined, time: number, dt: number, on: boolean, actors: readonly TerrainActor[], fxs: FxSystem): void {
    if (s) s.visible = on;
    if (!on) return;
    const kind = Math.floor(g.seed * TUFT_KINDS);
    let push = 0;
    if (g.state !== "ash") {
      for (const a of actors) {
        const dx = g.x - a.x;
        const dy = g.y - a.y;
        const reach = ("radius" in a ? a.radius : a.r) + 26;
        if (dx * dx + dy * dy > reach * reach) continue;
        push = (dx >= 0 ? 1 : -1) * (1.05 - Math.hypot(dx, dy) / reach) * 1.2;
        break;
      }
    }
    const cur = this.bend[i];
    const next = cur + (push - cur) * Math.min(1, dt * (push ? 16 : 3.4));
    this.bend[i] = Math.abs(next) > 0.002 ? next : 0;
    const tex = (g.state === "ash" ? this.ash : this.live)[kind];
    const skew = -(Math.sin(time * 1.5 + g.x * 0.012 + g.y * 0.006) * 0.09 + next);
    const w = TUFT * (0.86 + g.seed * 0.3);
    const h = w * (1 - Math.min(0.5, Math.abs(next) * 0.42));
    const tint = g.state === "burning" ? 0xff8a3c : 0xffffff;
    if (this.grass) this.grass.quad(tex, g.x, g.y + 14, 0, w, h, tint, 1, 0.5, 0.8, skew);
    else if (s) {
      s.texture = tex;
      s.position.set(g.x, g.y + 14);
      s.skew.x = skew;
      s.scale.set(w / tex.frame.width, h / tex.frame.height);
      s.tint = tint;
    }
    if (g.state !== "burning") return;
    const f = 0.75 + 0.25 * Math.sin(time * 23 + g.seed * 40);
    fxs.draw("glow", "over", g.x, g.y - 4, 0, 92 * f, 92 * f, 0xff6a1f, 0.5);
    fxs.draw("spark", "over", g.x + Math.sin(time * 11 + g.seed * 9) * 4, g.y - 12, -Math.PI / 2, 46 * f, 20, 0xffc65a, 0.9);
    if (Math.random() < 0.05) fxs.embers(g.x, g.y - 8, 0xffa040, 1, 20);
  }

  private syncWall(w: Wall, s: Sprite | null, win: TerrainWindow): void {
    if (!s) return;
    if (w.plug) {
      s.visible = wallAlive(w);
      return;
    }
    s.visible = seen(win, w.x + w.w / 2, w.y + w.h / 2, 80);
    if (!s.visible) return;
    const alive = wallAlive(w);
    const stage = alive ? Math.min(CRACKS - 1, Math.floor((1 - w.hp / w.maxHp) * CRACKS)) : 0;
    const tex = this.wallTex.get(`${w.w}:${alive ? stage : "rubble"}`)!;
    if (s.texture !== tex) s.texture = tex;
    const j = w.shakeT > 0 ? w.shakeT * 26 : 0;
    s.position.set(w.x - WALL_PAD + (Math.random() - 0.5) * j, w.y - WALL_PAD - WALL_RISE * 0.5 + (Math.random() - 0.5) * j);
  }

  private syncBarrel(b: Barrel, s: Sprite, time: number, win: TerrainWindow, fxs: FxSystem): void {
    s.visible = !b.dead && seen(win, b.x, b.y, BARREL_SIZE);
    if (!s.visible) return;
    const lit = b.fuse > 0;
    const pulse = lit ? 0.6 + 0.4 * Math.sin(time * 46) : 0.24 + 0.08 * Math.sin(time * 3 + b.id);
    s.tint = lit && pulse > 0.6 ? 0xffd9b0 : 0xffffff;
    fxs.draw("glow", "over", b.x, b.y - 5, 0, 52, 44, 0xff8a2c, pulse);
  }
}
