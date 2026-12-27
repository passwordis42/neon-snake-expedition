/** 战斗特效：全部取自一张图集，按场景遮挡和混合方式分层批量绘制，每帧重写不产生垃圾对象。 */

import { Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js";
import type { WeaponFeel } from "../config/juice";
import { ShapeLayer } from "./shapes";
import { paintStormDragonArt, isStormDragonTex, STORM_DRAGON_TEX, type StormDragonTex } from "./stormDragonArt";
import { paintWingBladeArt, isWingBladeTex, WING_BLADE_TEX, type WingBladeTex } from "./wingBladeArt";
import { paintStarPlagueArt, isStarPlagueTex, STAR_PLAGUE_TEX, type StarPlagueTex } from "./starPlagueArt";
import { paintIceClusterArt, isIceClusterTex, ICE_CLUSTER_TEX, type IceClusterTex } from "./iceClusterArt";
import { paintStatus, STATUS_TEX, type StatusTex } from "./statusArt";

export type FxTex = "glow" | "core" | "ring" | "burstEdge" | "shock" | "streak" | "spark" | "beam" | "smoke" | "shard" | "slash" | "star" | "scorch" | "bubble" | "crystal" | StormDragonTex | WingBladeTex | StarPlagueTex | IceClusterTex | StatusTex;
export type FxLayer = "ground" | "under" | "status" | "body" | "over";

interface Part {
  tex: Texture;
  layer: FxLayer;
  weapon: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w0: number;
  w1: number;
  h0: number;
  h1: number;
  color: number;
  alpha: number;
  life: number;
  max: number;
  drag: number;
  ax: number;
  /** 沿速度方向拉长，火花用 */
  align: boolean;
  delay: number;
}

interface Bolt {
  pts: number[];
  weapon: boolean;
  t: number;
  max: number;
  color: number;
  width: number;
}

const ATLAS = 1024;
const CELL = 128;
const TEX_ORDER: FxTex[] = ["glow", "core", "ring", "burstEdge", "shock", "streak", "spark", "beam", "smoke", "shard", "slash", "star", "scorch", "bubble", "crystal", ...STORM_DRAGON_TEX, ...WING_BLADE_TEX, ...STAR_PLAGUE_TEX, ...ICE_CLUSTER_TEX, ...STATUS_TEX];
const CAP = 720;
const LAYERS: FxLayer[] = ["ground", "under", "status", "body", "over"];
/** 闪电三遍描边：宽度倍率、是否白芯、透明度 */
const BOLT_PASSES = [[3.4, false, 0.28], [1.5, false, 0.85], [0.6, true, 1]] as const;

function radial(g: CanvasRenderingContext2D, r: number, stops: [number, number][]): void {
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [k, a] of stops) grad.addColorStop(k, `rgba(255,255,255,${a})`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
}

function paint(g: CanvasRenderingContext2D, tex: FxTex, s: number): void {
  const r = s / 2;
  if (tex === "glow") radial(g, r, [[0, 1], [0.18, 0.62], [0.45, 0.2], [0.75, 0.05], [1, 0]]);
  else if (tex === "core") radial(g, r, [[0, 1], [0.62, 1], [0.8, 0.55], [1, 0]]);
  else if (tex === "ring") radial(g, r, [[0, 0], [0.76, 0], [0.86, 0.9], [0.9, 1], [0.95, 0.4], [1, 0]]);
  else if (tex === "burstEdge") {
    g.save();
    g.beginPath();
    g.arc(0,0,r*.87,0,Math.PI*2);
    g.lineWidth=r*.065;
    g.strokeStyle="#fff";
    g.setLineDash([r*.30,r*.1555]);
    g.stroke();
    g.restore();
  }
  else if (tex === "shock") radial(g, r, [[0, 0], [0.4, 0.02], [0.78, 0.32], [0.92, 1], [0.97, 0.5], [1, 0]]);
  else if (tex === "bubble") radial(g, r, [[0, 0.16], [0.66, 0.2], [0.82, 0.9], [1, 0]]);
  else if (tex === "streak") {
    const grad = g.createLinearGradient(-r, 0, r, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.7, "rgba(255,255,255,.75)");
    grad.addColorStop(0.92, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-r, 0);
    g.quadraticCurveTo(r * 0.4, -r * 0.62, r * 0.86, -r * 0.4);
    g.arc(r * 0.6, 0, r * 0.4, -Math.PI / 3, Math.PI / 3);
    g.quadraticCurveTo(r * 0.4, r * 0.62, -r, 0);
    g.fill();
  } else if (tex === "spark") {
    const grad = g.createLinearGradient(-r, 0, r, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.55, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,.1)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-r, 0);
    g.lineTo(r * 0.3, -r * 0.7);
    g.lineTo(r, 0);
    g.lineTo(r * 0.3, r * 0.7);
    g.fill();
  } else if (tex === "beam") {
    const grad = g.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.3, "rgba(255,255,255,.22)");
    grad.addColorStop(0.44, "rgba(255,255,255,.85)");
    grad.addColorStop(0.5, "rgba(255,255,255,1)");
    grad.addColorStop(0.56, "rgba(255,255,255,.85)");
    grad.addColorStop(0.7, "rgba(255,255,255,.22)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(-r, -r, s, s);
  } else if (tex === "smoke") {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const d = r * 0.42 * (i / 9);
      g.save();
      g.translate(Math.cos(a) * d, Math.sin(a) * d);
      radial(g, r * (0.56 - i * 0.02), [[0, 0.24], [0.6, 0.13], [1, 0]]);
      g.restore();
    }
  } else if (tex === "shard") {
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(-r * 0.8, r * 0.3);
    g.lineTo(r * 0.1, -r * 0.8);
    g.lineTo(r * 0.8, r * 0.1);
    g.lineTo(-r * 0.1, r * 0.7);
    g.fill();
  } else if (tex === "slash") {
    const grad = g.createLinearGradient(-r, 0, r, 0);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,1)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-r * 0.98, r * 0.24);
    g.quadraticCurveTo(0, -r * 0.7, r * 0.98, r * 0.24);
    g.quadraticCurveTo(0, -r * 0.18, -r * 0.98, r * 0.24);
    g.fill();
  } else if (tex === "star") {
    radial(g, r * 0.4, [[0, 1], [0.5, 0.5], [1, 0]]);
    g.fillStyle = "#fff";
    for (let i = 0; i < 4; i++) {
      const long = i % 2 ? r * 0.62 : r;
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(0, -r * 0.09);
      g.lineTo(long, 0);
      g.lineTo(0, r * 0.09);
      g.fill();
    }
  } else if (tex === "scorch") {
    radial(g, r * 0.86, [[0, 0.85], [0.45, 0.6], [0.8, 0.2], [1, 0]]);
    g.strokeStyle = "rgba(255,255,255,.7)";
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571 + (i % 3) * 0.2;
      g.lineWidth = 2.5 - (i % 3) * 0.6;
      g.beginPath();
      g.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
      g.lineTo(Math.cos(a + 0.14) * r * 0.6, Math.sin(a + 0.14) * r * 0.6);
      g.lineTo(Math.cos(a - 0.04) * r * 0.96, Math.sin(a - 0.04) * r * 0.96);
      g.stroke();
    }
  } else if (tex === "crystal") {
    g.strokeStyle = "#fff";
    g.lineWidth = 6;
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(r * 0.86, 0);
      g.moveTo(r * 0.45, 0);
      g.lineTo(r * 0.66, -r * 0.24);
      g.moveTo(r * 0.45, 0);
      g.lineTo(r * 0.66, r * 0.24);
      g.stroke();
      g.restore();
    }
  } else if (isStormDragonTex(tex)) paintStormDragonArt(g, tex, s);
  else if (isWingBladeTex(tex)) paintWingBladeArt(g, tex, s);
  else if (isStarPlagueTex(tex)) paintStarPlagueArt(g, tex, s);
  else if (isIceClusterTex(tex)) paintIceClusterArt(g, tex, s);
  else paintStatus(g, tex);
}

function buildAtlas(): Record<FxTex, Texture> {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS;
  canvas.height = Math.ceil(TEX_ORDER.length / (ATLAS / CELL)) * CELL;
  const g = canvas.getContext("2d")!;
  const out = {} as Record<FxTex, Texture>;
  const base = Texture.from(canvas);
  TEX_ORDER.forEach((name, i) => {
    const x = (i % 8) * CELL;
    const y = Math.floor(i / 8) * CELL;
    g.save();
    g.translate(x + CELL / 2, y + CELL / 2);
    paint(g, name, CELL - 6);
    g.restore();
    const pad = name === "beam" ? 24 : 2;
    out[name] = new Texture({ source: base.source, frame: new Rectangle(x + pad, y + 2, CELL - pad * 2, CELL - 4) });
  });
  base.source.update();
  return out;
}

class SpriteList {
  readonly box = new Container();
  private pool: Sprite[] = [];
  private used = 0;

  constructor(private add: boolean) {}

  next(tex: Texture): Sprite {
    let sp = this.pool[this.used];
    if (!sp) {
      sp = new Sprite(tex);
      if (this.add) sp.blendMode = "add";
      this.pool.push(sp);
      this.box.addChild(sp);
    }
    this.used++;
    if (sp.texture !== tex) sp.texture = tex;
    if (!sp.visible) sp.visible = true;
    return sp;
  }

  begin(): void {
    this.used = 0;
  }

  end(): void {
    for (let i = this.used; i < this.pool.length; i++) if (this.pool[i].visible) this.pool[i].visible = false;
  }

  get count(): number {
    return this.used;
  }
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class FxSystem {
  readonly under = new Container();
  readonly status = new Container();
  readonly over = new Container();
  private tex!: Record<FxTex, Texture>;
  private lists: Record<FxLayer, SpriteList> = {
    ground: new SpriteList(false),
    under: new SpriteList(true),
    status: new SpriteList(false),
    body: new SpriteList(false),
    over: new SpriteList(true),
  };
  /** 有 WebGL 时图集特效写进顶点层；敌人碎片等外来贴图仍走上面的精灵池 */
  private mesh: Record<FxLayer, ShapeLayer> | null = null;
  private boltG = new Graphics();
  private parts: Part[] = [];
  private free: Part[] = [];
  private bolts: Bolt[] = [];
  private silhouettes = new Map<string, Texture>();
  private quads = new Map<string, Texture[]>();
  /** 减弱动态时减少粒子数量 */
  density = 1;
  /** 发射时记住归属，绘制时再读透明度。切换设置也能立即影响已发射的光束和粒子。 */
  weaponPass = false;
  private weaponOpacity = 1;

  init(webgl: boolean): void {
    this.tex = buildAtlas();
    const atlas = this.tex.glow;
    if (webgl) {
      this.mesh = { ground: new ShapeLayer(atlas), under: new ShapeLayer(atlas), status: new ShapeLayer(atlas), body: new ShapeLayer(atlas), over: new ShapeLayer(atlas, 1024) };
      this.mesh.under.additive = this.mesh.over.additive = true;
    }
    this.boltG.blendMode = "add";
    for (const [group, layers] of [[this.under, ["ground", "under"]], [this.status, ["status"]], [this.over, ["body", "over"]]] as const) {
      for (const l of layers) {
        group.addChild(this.lists[l].box);
        if (this.mesh) group.addChild(this.mesh[l]);
      }
    }
    if (!this.mesh) this.over.addChild(this.boltG);
  }

  /** 图集里的任意一张，给其他顶点层当底图 */
  get atlas(): Texture {
    return this.tex.glow;
  }

  get count(): number {
    return this.parts.length;
  }

  get drawn(): number {
    return LAYERS.reduce((n, l) => n + this.lists[l].count + (this.mesh?.[l].quads || 0), 0);
  }

  clear(): void {
    this.free.push(...this.parts);
    this.parts = [];
    this.bolts = [];
  }

  // ---- 基础发射 ----

  emit(tex: FxTex | Texture, layer: FxLayer, x: number, y: number, o: Partial<Omit<Part, "tex" | "layer" | "x" | "y">> & { life: number; w0: number }): void {
    if (this.parts.length >= CAP) this.free.push(...this.parts.splice(0, 40));
    const p = this.free.pop() || ({} as Part);
    p.tex = typeof tex === "string" ? this.tex[tex] : tex;
    p.layer = layer;
    p.weapon = this.weaponPass;
    p.x = x;
    p.y = y;
    p.vx = o.vx || 0;
    p.vy = o.vy || 0;
    p.rot = o.rot || 0;
    p.vr = o.vr || 0;
    p.w0 = o.w0;
    p.w1 = o.w1 ?? o.w0;
    p.h0 = o.h0 ?? o.w0;
    p.h1 = o.h1 ?? o.h0 ?? p.w1;
    p.color = o.color ?? 0xffffff;
    p.alpha = o.alpha ?? 1;
    p.life = o.life;
    p.max = o.life;
    p.drag = o.drag || 0;
    p.ax = o.ax ?? 0.5;
    p.align = o.align || false;
    p.delay = o.delay || 0;
    this.parts.push(p);
  }

  private n(count: number): number {
    return Math.max(1, Math.round(count * this.density));
  }

  sparks(x: number, y: number, color: number, count: number, speed: number, ang?: number, spread = Math.PI): void {
    for (let i = this.n(count); i > 0; i--) {
      const a = ang === undefined ? Math.random() * Math.PI * 2 : ang + rnd(-spread, spread);
      const v = speed * rnd(0.35, 1.1);
      const len = rnd(10, 22) * Math.min(1.6, 0.6 + v / 420);
      this.emit("spark", "over", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: a, align: true, w0: len, w1: 2, h0: rnd(3, 5.5), h1: 1, color, life: rnd(0.16, 0.42), drag: 5.5 });
    }
  }

  embers(x: number, y: number, color: number, count: number, speed: number, life = 0.6): void {
    for (let i = this.n(count); i > 0; i--) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * Math.random();
      this.emit("core", "over", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, w0: rnd(3, 6), w1: 0.5, color, life: rnd(0.4, 1) * life, drag: 2.4 });
    }
  }

  smoke(x: number, y: number, color: number, count: number, size: number, alpha = 0.5, life = 0.9): void {
    for (let i = this.n(count); i > 0; i--) {
      const a = Math.random() * Math.PI * 2;
      this.emit("smoke", "body", x + Math.cos(a) * size * 0.25, y + Math.sin(a) * size * 0.25, { vx: Math.cos(a) * size * 0.6, vy: Math.sin(a) * size * 0.6 - 12, rot: a, vr: rnd(-1, 1), w0: size * 0.6, w1: size * rnd(1.2, 1.8), color, alpha, life: rnd(0.6, 1) * life, drag: 2.8 });
    }
  }

  shards(x: number, y: number, color: number, count: number, speed: number, size = 9, ang?: number, spread = Math.PI): void {
    for (let i = this.n(count); i > 0; i--) {
      const a = ang === undefined ? Math.random() * Math.PI * 2 : ang + rnd(-spread, spread);
      const v = speed * rnd(0.3, 1);
      const s = size * rnd(0.5, 1.2);
      this.emit("shard", "body", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: a, vr: rnd(-14, 14), w0: s, w1: s * 0.4, color, life: rnd(0.35, 0.75), drag: 4.2 });
    }
  }

  flash(x: number, y: number, color: number, size: number, life = 0.12): void {
    this.emit("glow", "over", x, y, { w0: size, w1: size * 0.4, color, life });
    this.emit("glow", "over", x, y, { w0: size * 0.5, w1: size * 0.1, color: 0xffffff, life: life * 0.7 });
  }

  ring(x: number, y: number, color: number, r0: number, r1: number, life = 0.35, alpha = 1, thick = false): void {
    this.emit(thick ? "shock" : "ring", "over", x, y, { w0: r0 * 2, w1: r1 * 2, color, alpha, life });
  }

  scorch(x: number, y: number, r: number, color = 0x05060a, alpha = 0.62, life = 7): void {
    this.emit("scorch", "ground", x, y, { w0: r * 2, rot: Math.random() * 6.28, color, alpha, life });
  }

  // ---- 组合表现 ----

  explosion(x: number, y: number, r: number, color: number, hot = 0xfff0c8, light = 1, friendly = false): void {
    this.scorch(x, y, r * 0.8);
    this.emit("glow", "under", x, y, { w0: r * 4.2, w1: r * 2, color, alpha: 0.5 * light, life: 0.34 });
    this.emit("core", "over", x, y, { w0: r * 1.1, w1: r * 0.2, color: 0xffffff, alpha: light, life: 0.09 });
    this.emit("glow", "over", x, y, { w0: r * 2.6, w1: r * 1.2, color: hot, alpha: light, life: 0.2 });
    if(friendly)this.emit("burstEdge","over",x,y,{w0:r*.6,w1:r*2.24,color,alpha:.35+.5*light,life:.32});
    else this.ring(x, y, color, r * 0.3, r * 1.12, 0.32, 0.4 + light * 0.6, true);
    this.ring(x, y, hot, r * 0.2, r * 0.8, 0.22, 0.7 * light);
    this.smoke(x, y, 0x2a2c38, 5, r * 0.8, 0.6, 1);
    this.sparks(x, y, hot, 10, r * 6);
    this.shards(x, y, color, 6, r * 4, 8);
    this.embers(x, y, color, 8, r * 2.6, 0.9);
  }

  beam(x: number, y: number, ang: number, len: number, width: number, color: number, life = 0.2): void {
    const at = { rot: ang, ax: 0, life };
    this.emit("beam", "under", x, y, { ...at, w0: len, h0: width * 7, h1: width * 2, color, alpha: 0.45, life: life * 1.4 });
    this.emit("beam", "over", x, y, { ...at, w0: len, h0: width * 3, h1: 0.5, color });
    this.emit("beam", "over", x, y, { ...at, w0: len, h0: width * 1.1, h1: 0.5, color: 0xffffff, life: life * 0.75 });
    for (let i = this.n(len / 70); i > 0; i--) {
      const d = Math.random() * Math.min(len, 900);
      const side = ang + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      this.emit("core", "over", x + Math.cos(ang) * d, y + Math.sin(ang) * d, { vx: Math.cos(side) * rnd(10, 60), vy: Math.sin(side) * rnd(10, 60), w0: rnd(3, 6), w1: 0.5, color, life: rnd(0.2, 0.5), drag: 2 });
    }
  }

  bolt(x1: number, y1: number, x2: number, y2: number, color: number, width = 3, life = 0.16): void {
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / d;
    const ny = (x2 - x1) / d;
    const steps = Math.max(3, Math.min(14, Math.round(d / 22)));
    const pts: number[] = [x1, y1];
    for (let i = 1; i < steps; i++) {
      const k = i / steps;
      const off = rnd(-1, 1) * Math.min(20, d * 0.12) * Math.sin(k * Math.PI);
      pts.push(x1 + (x2 - x1) * k + nx * off, y1 + (y2 - y1) * k + ny * off);
    }
    pts.push(x2, y2);
    this.bolts.push({ pts, t: life, max: life, color, width, weapon: this.weaponPass });
    if (this.bolts.length > 48) this.bolts.shift();
  }

  muzzle(x: number, y: number, ang: number, feel: WeaponFeel): void {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const { color, hot } = feel;
    if (feel.muzzle === "none") return;
    if (feel.muzzle === "flash") {
      this.emit("star", "over", x, y, { rot: ang, w0: 44, w1: 16, h0: 26, h1: 6, color, life: 0.07 });
      this.emit("glow", "over", x, y, { w0: 34, w1: 10, color: hot, life: 0.06 });
      this.emit("shard", "body", x - c * 10, y - s * 10, { vx: -s * rnd(60, 120) - c * 40, vy: c * rnd(60, 120) - s * 40, vr: 20, w0: 5, w1: 3, h0: 3, h1: 2, color: 0xd9b36a, life: 0.35, drag: 3 });
    } else if (feel.muzzle === "cone") {
      this.emit("streak", "over", x + c * 24, y + s * 24, { rot: ang + Math.PI, w0: 86, w1: 40, h0: 46, h1: 12, color, life: 0.1 });
      this.flash(x, y, hot, 74, 0.09);
      this.sparks(x, y, hot, 7, 420, ang, 0.5);
      this.smoke(x + c * 16, y + s * 16, 0x6a6a72, 2, 26, 0.35, 0.5);
    } else if (feel.muzzle === "rail") {
      this.emit("star", "over", x, y, { rot: ang, w0: 110, w1: 20, h0: 44, h1: 4, color: hot, life: 0.12 });
      this.ring(x, y, color, 6, 30, 0.2);
      this.sparks(x, y, color, 5, 260, ang + Math.PI, 0.7);
    } else if (feel.muzzle === "smoke") {
      this.flash(x, y, color, 46, 0.1);
      this.smoke(x - c * 22, y - s * 22, 0x8a8a94, 3, 24, 0.45, 0.7);
    } else if (feel.muzzle === "arc") {
      this.flash(x, y, color, 54, 0.1);
      for (let i = 0; i < 2; i++) this.bolt(x, y, x + rnd(-26, 26), y + rnd(-26, 26), color, 1.6, 0.1);
    } else if (feel.muzzle === "mist") {
      this.flash(x, y, color, 40, 0.1);
      this.smoke(x + c * 14, y + s * 14, 0xc8f4ff, 2, 22, 0.3, 0.5);
    } else if (feel.muzzle === "ring") {
      this.ring(x, y, color, 5, 26, 0.22);
      this.flash(x, y, hot, 50, 0.12);
    }
  }

  impact(x: number, y: number, ang: number, feel: WeaponFeel, power = 1): void {
    const { color, hot } = feel;
    switch (feel.impact) {
      case "spark":
        this.emit("star", "over", x, y, { rot: rnd(0, 3), w0: 26 * power, w1: 6, color: hot, life: 0.08 });
        this.sparks(x, y, color, 3 * power, 240, ang + Math.PI, 0.9);
        break;
      case "pellet":
        this.emit("glow", "over", x, y, { w0: 30 * power, w1: 8, color: hot, life: 0.08 });
        this.sparks(x, y, color, 4 * power, 320, ang, 0.7);
        this.shards(x, y, 0x8a7a50, 1, 150, 6, ang, 0.8);
        break;
      case "pierce":
        this.emit("star", "over", x, y, { rot: ang, w0: 120 * power, w1: 20, h0: 34, h1: 4, color: hot, life: 0.12 });
        this.sparks(x, y, color, 9 * power, 560, ang, 0.28);
        this.ring(x, y, color, 5, 28 * power, 0.18);
        break;
      case "slash":
        this.emit("slash", "over", x, y, { rot: ang + rnd(-0.5, 0.5), w0: 34, w1: 74 * power, h0: 30, h1: 16, color, life: 0.13 });
        this.emit("slash", "over", x, y, { rot: ang + rnd(-0.5, 0.5), w0: 22, w1: 52 * power, h0: 16, h1: 6, color: hot, life: 0.1 });
        this.sparks(x, y, hot, 2 * power, 260, ang + Math.PI / 2, 0.5);
        break;
      case "burst":
        this.flash(x, y, color, 60 * power, 0.12);
        this.sparks(x, y, hot, 4 * power, 320);
        break;
      case "ice":
        this.emit("crystal", "over", x, y, { rot: rnd(0, 1), vr: 2, w0: 16, w1: 42 * power, color, life: 0.24 });
        this.shards(x, y, 0xd8f8ff, 4 * power, 220, 8, ang, 0.9);
        this.smoke(x, y, 0xc8f4ff, 1, 26, 0.25, 0.5);
        break;
      case "burn":
        this.embers(x, y, color, 2 * power, 90, 0.5);
        this.emit("glow", "over", x, y, { w0: 34, w1: 14, color, alpha: 0.7, life: 0.14 });
        break;
      case "toxic":
        for (let i = this.n(4 * power); i > 0; i--) this.emit("bubble", "over", x + rnd(-12, 12), y + rnd(-12, 12), { vy: rnd(-46, -16), w0: 4, w1: rnd(8, 16), color, alpha: 0.85, life: rnd(0.3, 0.6) });
        break;
      case "arc":
        this.flash(x, y, color, 44 * power, 0.1);
        for (let i = this.n(2); i > 0; i--) {
          const a = rnd(0, 6.28);
          this.bolt(x, y, x + Math.cos(a) * 24, y + Math.sin(a) * 24, color, 1.6, 0.1);
        }
        break;
      case "plasma":
        this.ring(x, y, color, 6, 34 * power, 0.24, 0.9, true);
        this.embers(x, y, hot, 4 * power, 160, 0.4);
        break;
      case "shock":
        this.emit("star", "over", x, y, { rot: rnd(0, 3), w0: 50 * power, w1: 10, color: hot, life: 0.12 });
        this.sparks(x, y, color, 5 * power, 380, ang, 0.5);
        break;
      case "crush":
        this.emit("star", "over", x, y, { rot: ang, w0: 120 * power, w1: 30, h0: 70, h1: 8, color: hot, life: 0.12 });
        this.ring(x, y, color, 10, 58 * power, 0.26, 1, true);
        this.sparks(x, y, color, 10 * power, 620, ang, 0.8);
        this.shards(x, y, 0x9fb4c4, 4 * power, 340, 10, ang, 0.8);
        break;
    }
  }

  /** 尸体溃散：把敌人贴图切成四块沿受击方向飞散，再叠一层本色爆光。 */
  death(tex: Texture, key: string, x: number, y: number, rot: number, size: number, color: number, ang: number, impact: WeaponFeel["impact"], big: boolean): void {
    const quads = this.quadsOf(tex, key);
    const push = big ? 260 : 190;
    const tint = impact === "burn" || impact === "burst" ? 0x4a3a34 : impact === "ice" ? 0xbfeeff : impact === "toxic" ? 0x9fd86a : 0xb8bcc8;
    quads.forEach((q, i) => {
      const lx = (i % 2 ? 1 : -1) * size * 0.25;
      const ly = (i < 2 ? -1 : 1) * size * 0.25;
      const ox = lx * Math.cos(rot) - ly * Math.sin(rot);
      const oy = lx * Math.sin(rot) + ly * Math.cos(rot);
      const out = Math.atan2(oy, ox);
      const vx = Math.cos(out) * push * rnd(0.3, 0.7) + Math.cos(ang) * push * rnd(0.5, 1.1);
      const vy = Math.sin(out) * push * rnd(0.3, 0.7) + Math.sin(ang) * push * rnd(0.5, 1.1);
      this.emit(q, "body", x + ox, y + oy, { vx, vy, rot, vr: rnd(-9, 9), w0: size * 0.5, w1: size * 0.3, color: tint, life: rnd(0.4, 0.7), drag: 4 });
    });
    this.flash(x, y, color, size * (big ? 3.4 : 2.1), 0.14);
    this.ring(x, y, color, size * 0.2, size * (big ? 1.7 : 0.95), 0.28, 0.85);
    this.sparks(x, y, color, big ? 16 : 7, big ? 520 : 340, ang, 1.5);
    this.scorch(x, y, size * 0.5, 0x07080e, 0.4, 5);
    if (impact === "ice") this.shards(x, y, 0xd8f8ff, 9, 300, 12);
    else if (impact === "burn" || impact === "burst") this.smoke(x, y, 0x24242c, 2, size * 0.7, 0.5);
    else if (impact === "toxic") this.impact(x, y, ang, { color: 0x9dff4a, hot: 0xffffff, impact: "toxic" } as WeaponFeel, 2);
    else if (impact === "arc") for (let i = 0; i < 3; i++) this.bolt(x, y, x + rnd(-40, 40), y + rnd(-40, 40), 0x8af6ff, 2, 0.14);
    else this.shards(x, y, color, 4, 260, 8, ang, 1);
  }

  /** 与原图同轮廓的纯白贴图，用于真正的受击闪白。 */
  white(key: string, image: CanvasImageSource | null): Texture | null {
    const hit = this.silhouettes.get(key);
    if (hit) return hit;
    if (!image) return null;
    const src = image as { width: number; height: number };
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.min(256, src.width));
    c.height = Math.max(1, Math.round((c.width * src.height) / src.width));
    const g = c.getContext("2d")!;
    g.drawImage(image, 0, 0, c.width, c.height);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    const tex = Texture.from(c);
    this.silhouettes.set(key, tex);
    return tex;
  }

  private quadsOf(tex: Texture, key: string): Texture[] {
    const hit = this.quads.get(key);
    if (hit) return hit;
    const { x, y, width, height } = tex.frame;
    const w = width / 2;
    const h = height / 2;
    const out = [0, 1, 2, 3].map((i) => new Texture({ source: tex.source, frame: new Rectangle(x + (i % 2) * w, y + (i < 2 ? 0 : h), w, h) }));
    this.quads.set(key, out);
    return out;
  }

  // ---- 每帧 ----

  tick(dt: number): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        this.free.push(p);
        this.parts[i] = this.parts[this.parts.length - 1];
        this.parts.pop();
        continue;
      }
      if (p.drag) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) if ((this.bolts[i].t -= dt) <= 0) this.bolts.splice(i, 1);
  }

  /** px：一个屏幕像素对应的世界长度 */
  begin(px = 1, weaponOpacity = 1): void {
    this.weaponOpacity = weaponOpacity;
    for (const l of LAYERS) {
      this.lists[l].begin();
      if (!this.mesh) continue;
      this.mesh[l].clear();
      this.mesh[l].px = px;
    }
  }

  /** 即时绘制一张特效图，供子弹、地形等逐帧物体使用。 */
  draw(tex: FxTex, layer: FxLayer, x: number, y: number, rot: number, w: number, h: number, color: number, alpha = 1, ax = 0.5): void {
    this.place(this.tex[tex], layer, x, y, rot, w, h, color, this.weaponPass ? alpha * this.weaponOpacity : alpha, ax);
  }

  private place(tex: Texture, layer: FxLayer, x: number, y: number, rot: number, w: number, h: number, color: number, alpha: number, ax: number): void {
    if (this.mesh && tex.source === this.tex.glow.source) {
      this.mesh[layer].quad(tex, x, y, rot, w, h, color, alpha, ax);
      return;
    }
    const sp = this.lists[layer].next(tex);
    sp.anchor.set(ax, 0.5);
    sp.position.set(x, y);
    sp.rotation = rot;
    sp.scale.set(w / tex.frame.width, h / tex.frame.height);
    sp.tint = color;
    sp.alpha = alpha;
  }

  flush(viewX0: number, viewY0: number, viewX1: number, viewY1: number): void {
    for (const p of this.parts) {
      if (p.delay > 0) continue;
      const reach = Math.max(p.w0, p.w1);
      if (p.x < viewX0 - reach || p.x > viewX1 + reach || p.y < viewY0 - reach || p.y > viewY1 + reach) continue;
      const k = 1 - p.life / p.max;
      const e = 1 - (1 - k) * (1 - k);
      const fade = p.layer === "ground" ? Math.min(1, p.life / 1.5) : Math.min(1, (1 - k) * 1.6);
      this.place(p.tex, p.layer, p.x, p.y, p.align ? Math.atan2(p.vy, p.vx) : p.rot, p.w0 + (p.w1 - p.w0) * e, p.h0 + (p.h1 - p.h0) * e, p.color, p.alpha * fade * (p.weapon ? this.weaponOpacity : 1), p.ax);
    }
    const pen = this.mesh?.over || this.boltG.clear();
    for (const b of this.bolts) {
      const k = b.t / b.max;
      for (const [w, white, a] of BOLT_PASSES) {
        pen.moveTo(b.pts[0], b.pts[1]);
        for (let i = 2; i < b.pts.length; i += 2) pen.lineTo(b.pts[i], b.pts[i + 1]);
        pen.stroke({ width: b.width * w * (0.4 + k * 0.6), color: white ? 0xffffff : b.color, alpha: a * k * (b.weapon ? this.weaponOpacity : 1) });
      }
    }
    for (const l of LAYERS) {
      this.lists[l].end();
      this.mesh?.[l].commit();
    }
  }
}
