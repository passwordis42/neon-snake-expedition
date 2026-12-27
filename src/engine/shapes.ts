/**
 * 逐帧重画的矢量与特效图层：一层一次绘制，顶点写进复用的缓冲区，不产生垃圾对象。
 * 画法与 Pixi Graphics 相同（circle / moveTo / lineTo / arc / fill / stroke），圆和线在着色器里做边缘柔化。
 */

import { Buffer, BufferUsage, Geometry, GlProgram, Graphics, Mesh, Shader, type Texture } from "pixi.js";

export interface FillInput {
  color: number;
  alpha?: number;
}

export interface StrokeInput extends FillInput {
  cap?: CanvasLineCap;
  width: number;
}

/** 游戏代码只用到 Graphics 的这一小部分 */
export interface Pen {
  clear(): unknown;
  circle(x: number, y: number, r: number): Pen;
  rect(x: number, y: number, w: number, h: number): Pen;
  moveTo(x: number, y: number): Pen;
  lineTo(x: number, y: number): Pen;
  arc(x: number, y: number, r: number, a0: number, a1: number): Pen;
  closePath(): Pen;
  fill(style: FillInput): Pen;
  stroke(style: StrokeInput): Pen;
}

/** 半透明武器与常规笔画共用同一绘图层，Canvas 与顶点渲染均按每笔原始透明度衰减。 */
export function fadedPen(pen: Pen, opacity: number): Pen {
  return {
    clear() { pen.clear(); },
    circle(x, y, r) { pen.circle(x, y, r); return this; },
    rect(x, y, w, h) { pen.rect(x, y, w, h); return this; },
    moveTo(x, y) { pen.moveTo(x, y); return this; },
    lineTo(x, y) { pen.lineTo(x, y); return this; },
    arc(x, y, r, a, b) { pen.arc(x, y, r, a, b); return this; },
    closePath() { pen.closePath(); return this; },
    fill(style) { pen.fill({ color: style.color, alpha: (style.alpha ?? 1) * opacity }); return this; },
    stroke(style) { pen.stroke({ ...style, alpha: (style.alpha ?? 1) * opacity }); return this; },
  };
}

const FLOATS = 7;
const MAX_VERTS = 65532;
const TURN = 96;
const COS = Float32Array.from({ length: TURN + 1 }, (_, i) => Math.cos((i / TURN) * Math.PI * 2));
const SIN = Float32Array.from({ length: TURN + 1 }, (_, i) => Math.sin((i / TURN) * Math.PI * 2));
/** 屏幕半径超过它的圆环改用条带，避免大面积空像素 */
const RING_STRIP_PX = 48;
const MITER = 2.4;

const VERT = `in vec2 aPosition;
in vec2 aUV;
in vec4 aColor;
in vec2 aShape;
out vec2 vUV;
out vec4 vColor;
out vec2 vShape;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
  vColor = aColor;
  vShape = aShape;
}`;

// vShape.x = 0 取贴图；> 0 为圆，存外半径与内半径；< 0 为线，存半宽。单位都是屏幕像素。
const FRAG = `precision highp float;
in vec2 vUV;
in vec4 vColor;
in vec2 vShape;
out vec4 finalColor;
uniform sampler2D uTexture;
void main() {
  vec4 tex = texture(uTexture, vUV);
  float d = length(vUV);
  float disc = clamp(vShape.x - d + 0.5, 0.0, 1.0) * clamp(d - vShape.y + 0.5, 0.0, 1.0);
  float line = clamp(vShape.y - abs(vUV.y) + 0.5, 0.0, 1.0);
  finalColor = vColor * (vShape.x == 0.0 ? tex : vec4(vShape.x > 0.0 ? disc : line));
}`;

let program: GlProgram | null = null;

export class ShapeLayer extends Mesh<Geometry, Shader> implements Pen {
  /** 一个屏幕像素对应的本层坐标长度 */
  px = 1;
  /** 叠加混合：输出颜色但不遮挡底色，可以和普通混合放在同一层 */
  additive = false;
  private data: ArrayBuffer;
  private f32: Float32Array;
  private u32: Uint32Array;
  private idx: Uint16Array;
  private verts = 0;
  private inds = 0;
  private empty = false;
  // 路径：连续点序列，subs 记录每段起点，圆单独存
  private pts = new Float32Array(1024);
  private np = 0;
  private subs = new Int32Array(64);
  private closed = new Uint8Array(64);
  private ns = 0;
  private rounds = new Float32Array(96);
  private nr = 0;
  private painted = false;

  constructor(texture: Texture, quads = 512) {
    const data = new ArrayBuffer(quads * 4 * FLOATS * 4);
    const idx = new Uint16Array(quads * 6);
    const vertex = new Buffer({ data: new Float32Array(data), usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, shrinkToFit: false });
    const index = new Buffer({ data: idx, usage: BufferUsage.INDEX | BufferUsage.COPY_DST, shrinkToFit: false });
    const stride = FLOATS * 4;
    const geometry = new Geometry({
      attributes: {
        aPosition: { buffer: vertex, format: "float32x2", stride, offset: 0 },
        aUV: { buffer: vertex, format: "float32x2", stride, offset: 8 },
        aColor: { buffer: vertex, format: "unorm8x4", stride, offset: 16 },
        aShape: { buffer: vertex, format: "float32x2", stride, offset: 20 },
      },
      indexBuffer: index,
    });
    program ??= GlProgram.from({ vertex: VERT, fragment: FRAG, name: "neon-shapes" });
    super({ geometry, shader: new Shader({ glProgram: program, resources: { uTexture: texture.source, uSampler: texture.source.style } }), texture });
    this.data = data;
    this.f32 = new Float32Array(data);
    this.u32 = new Uint32Array(data);
    this.idx = idx;
    this.commit();
  }

  /** 贴图由外部管理；先放掉着色器和缓冲，贴图随后销毁才不会报仍被引用 */
  override destroy(): void {
    const { geometry, shader } = this;
    super.destroy();
    shader?.destroy();
    geometry.destroy(true);
  }

  get quads(): number {
    return this.inds / 6;
  }

  clear(): this {
    this.verts = this.inds = 0;
    this.resetPath();
    return this;
  }

  /** 写完一帧后调用一次，只上传用到的部分。 */
  commit(): void {
    if (!this.inds) {
      if (this.empty) return;
      // 索引数为 0 会被 Pixi 当成“画整个缓冲”，空层改画一个退化三角形
      this.idx[0] = this.idx[1] = this.idx[2] = 0;
    }
    this.empty = !this.inds;
    const count = Math.max(3, this.inds);
    const geo = this.geometry;
    geo.getBuffer("aPosition").setDataWithSize(this.f32, Math.max(1, this.verts) * FLOATS, true);
    geo.indexBuffer.setDataWithSize(this.idx, count, true);
    if (geo.indexCount !== count) geo.indexCount = count;
  }

  // ---- 贴图四边形 ----

  quad(tex: Texture, x: number, y: number, rot: number, w: number, h: number, color: number, alpha = 1, ax = 0.5, ay = 0.5, skewX = 0): void {
    if (!this.room(4)) return;
    const uv = tex.uvs;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const l = -w * ax;
    const r = w + l;
    const t = -h * ay;
    const b = h + t;
    const sk = Math.sin(skewX);
    const ck = Math.cos(skewX);
    const rgba = this.pack(color, alpha);
    const v = this.verts;
    this.vert(x + (l + t * sk) * c - t * ck * s, y + (l + t * sk) * s + t * ck * c, uv.x0, uv.y0, rgba, 0, 0);
    this.vert(x + (r + t * sk) * c - t * ck * s, y + (r + t * sk) * s + t * ck * c, uv.x1, uv.y1, rgba, 0, 0);
    this.vert(x + (r + b * sk) * c - b * ck * s, y + (r + b * sk) * s + b * ck * c, uv.x2, uv.y2, rgba, 0, 0);
    this.vert(x + (l + b * sk) * c - b * ck * s, y + (l + b * sk) * s + b * ck * c, uv.x3, uv.y3, rgba, 0, 0);
    this.face(v, v + 1, v + 2, v + 3);
  }

  // ---- 路径 ----

  circle(x: number, y: number, r: number): this {
    this.fresh();
    if (this.nr + 3 > this.rounds.length) this.rounds = grow(this.rounds);
    this.rounds[this.nr++] = x;
    this.rounds[this.nr++] = y;
    this.rounds[this.nr++] = r;
    return this;
  }

  rect(x: number, y: number, w: number, h: number): this {
    return this.moveTo(x, y).lineTo(x + w, y).lineTo(x + w, y + h).lineTo(x, y + h).closePath();
  }

  moveTo(x: number, y: number): this {
    this.fresh();
    if (this.ns + 1 >= this.subs.length) {
      this.subs = grow(this.subs);
      this.closed = grow(this.closed);
    }
    this.subs[this.ns] = this.np;
    this.closed[this.ns++] = 0;
    return this.point(x, y);
  }

  lineTo(x: number, y: number): this {
    if (!this.ns || this.painted) return this.moveTo(x, y);
    return this.point(x, y);
  }

  arc(x: number, y: number, r: number, a0: number, a1: number): this {
    const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) / (Math.PI * 2)) * segmentsFor(r / this.px)));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      this.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    return this;
  }

  closePath(): this {
    if (this.ns) this.closed[this.ns - 1] = 1;
    return this;
  }

  /** 只支持凸多边形，游戏里只有三角形和矩形 */
  fill(style: FillInput): this {
    const rgba = this.pack(style.color, style.alpha ?? 1);
    for (let i = 0; i < this.nr; i += 3) this.disc(this.rounds[i], this.rounds[i + 1], this.rounds[i + 2] / this.px, -9, rgba);
    for (let s = 0; s < this.ns; s++) {
      const from = this.subs[s];
      const n = this.lengthOf(s);
      if (n < 3 || !this.room(n)) continue;
      const v = this.verts;
      for (let i = 0; i < n; i++) this.vert(this.pts[(from + i) * 2], this.pts[(from + i) * 2 + 1], 0, 0, rgba, -1, 9);
      for (let i = 1; i < n - 1; i += 2) this.face(v, v + i, v + i + 1, v + Math.min(i + 2, n - 1));
      // 斜边补一像素柔边，矩形不需要
      if (n === 3) this.strip(from, n, true, this.px, rgba);
    }
    this.painted = true;
    return this;
  }

  stroke(style: StrokeInput): this {
    const rgba = this.pack(style.color, style.alpha ?? 1);
    const half = style.width / 2;
    for (let i = 0; i < this.nr; i += 3) {
      const x = this.rounds[i];
      const y = this.rounds[i + 1];
      const r = this.rounds[i + 2];
      const rp = r / this.px;
      if (rp > RING_STRIP_PX) this.ringStrip(x, y, r, half, rgba);
      else this.disc(x, y, rp + half / this.px, rp - half / this.px, rgba);
    }
    for (let s = 0; s < this.ns; s++) this.strip(this.subs[s], this.lengthOf(s), this.closed[s] === 1, style.width, rgba);
    this.painted = true;
    return this;
  }

  // ---- 顶点写入 ----

  private fresh(): void {
    if (this.painted) this.resetPath();
  }

  private resetPath(): void {
    this.np = this.ns = this.nr = 0;
    this.painted = false;
  }

  private point(x: number, y: number): this {
    const i = this.np * 2;
    if (this.np > this.subs[this.ns - 1] && this.pts[i - 2] === Math.fround(x) && this.pts[i - 1] === Math.fround(y)) return this;
    if (i + 2 > this.pts.length) this.pts = grow(this.pts);
    this.pts[i] = x;
    this.pts[i + 1] = y;
    this.np++;
    return this;
  }

  private lengthOf(s: number): number {
    return (s + 1 < this.ns ? this.subs[s + 1] : this.np) - this.subs[s];
  }

  private pack(color: number, alpha: number): number {
    const a = alpha <= 0 ? 0 : alpha >= 1 ? 1 : alpha;
    const r = (((color >> 16) & 255) * a + 0.5) | 0;
    const g = (((color >> 8) & 255) * a + 0.5) | 0;
    const b = ((color & 255) * a + 0.5) | 0;
    const o = this.additive ? 0 : (a * 255 + 0.5) | 0;
    return ((o << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }

  private room(verts: number): boolean {
    const need = this.verts + verts;
    if (need > MAX_VERTS) return false;
    if (need * FLOATS > this.f32.length) {
      const size = Math.min(MAX_VERTS, Math.max(need, (this.f32.length / FLOATS) * 2)) * FLOATS * 4;
      const data = new ArrayBuffer(size);
      const f32 = new Float32Array(data);
      f32.set(this.f32.subarray(0, this.verts * FLOATS));
      this.data = data;
      this.f32 = f32;
      this.u32 = new Uint32Array(data);
    }
    // 四边形每顶点最多摊到 3 个索引
    if (this.inds + verts * 3 + 6 > this.idx.length) this.idx = grow(this.idx, this.inds + verts * 3 + 6);
    return true;
  }

  private vert(x: number, y: number, u: number, v: number, rgba: number, sx: number, sy: number): void {
    const i = this.verts++ * FLOATS;
    const f = this.f32;
    f[i] = x;
    f[i + 1] = y;
    f[i + 2] = u;
    f[i + 3] = v;
    this.u32[i + 4] = rgba;
    f[i + 5] = sx;
    f[i + 6] = sy;
  }

  private face(a: number, b: number, c: number, d: number): void {
    const k = this.idx;
    let i = this.inds;
    k[i++] = a;
    k[i++] = b;
    k[i++] = c;
    k[i++] = a;
    k[i++] = c;
    k[i++] = d;
    this.inds = i;
  }

  private disc(x: number, y: number, outer: number, inner: number, rgba: number): void {
    if (outer <= 0 || !this.room(4)) return;
    const e = outer + 1;
    const w = e * this.px;
    const v = this.verts;
    this.vert(x - w, y - w, -e, -e, rgba, outer, inner);
    this.vert(x + w, y - w, e, -e, rgba, outer, inner);
    this.vert(x + w, y + w, e, e, rgba, outer, inner);
    this.vert(x - w, y + w, -e, e, rgba, outer, inner);
    this.face(v, v + 1, v + 2, v + 3);
  }

  private ringStrip(x: number, y: number, r: number, half: number, rgba: number): void {
    const n = segmentsFor(r / this.px);
    if (!this.room(n * 2)) return;
    const step = TURN / n;
    const reach = half + this.px;
    const e = reach / this.px;
    const hw = half / this.px;
    // 内接多边形整体偏小，外推半个弓高
    const k = 1 + (1 - Math.cos(Math.PI / n)) / 2;
    const v = this.verts;
    for (let i = 0; i < n; i++) {
      const c = COS[i * step] * k;
      const s = SIN[i * step] * k;
      this.vert(x + c * (r - reach), y + s * (r - reach), 0, -e, rgba, -1, hw);
      this.vert(x + c * (r + reach), y + s * (r + reach), 0, e, rgba, -1, hw);
    }
    for (let i = 0; i < n; i++) {
      const a = v + i * 2;
      const b = v + ((i + 1) % n) * 2;
      this.face(a, a + 1, b + 1, b);
    }
  }

  private strip(from: number, n: number, closed: boolean, width: number, rgba: number): void {
    if (n < 2 || !this.room(n * 2)) return;
    const p = this.pts;
    const half = width / 2;
    const reach = half + this.px;
    const e = reach / this.px;
    const hw = half / this.px;
    const v = this.verts;
    for (let i = 0; i < n; i++) {
      const x = p[(from + i) * 2];
      const y = p[(from + i) * 2 + 1];
      const prev = i > 0 ? i - 1 : closed ? n - 1 : -1;
      const next = i < n - 1 ? i + 1 : closed ? 0 : -1;
      let ax = 0;
      let ay = 0;
      let bx = 0;
      let by = 0;
      if (prev >= 0) {
        ax = x - p[(from + prev) * 2];
        ay = y - p[(from + prev) * 2 + 1];
        const l = Math.sqrt(ax * ax + ay * ay) || 1;
        ax /= l;
        ay /= l;
      }
      if (next >= 0) {
        bx = p[(from + next) * 2] - x;
        by = p[(from + next) * 2 + 1] - y;
        const l = Math.sqrt(bx * bx + by * by) || 1;
        bx /= l;
        by /= l;
      }
      if (prev < 0) {
        ax = bx;
        ay = by;
      } else if (next < 0) {
        bx = ax;
        by = ay;
      }
      let nx = -(ay + by);
      let ny = ax + bx;
      const l = Math.sqrt(nx * nx + ny * ny);
      if (l < 1e-3) {
        nx = -ay;
        ny = ax;
      } else {
        nx /= l;
        ny /= l;
      }
      const grow = Math.min(MITER, 1 / Math.max(0.2, nx * -ay + ny * ax)) * reach;
      this.vert(x - nx * grow, y - ny * grow, 0, -e, rgba, -1, hw);
      this.vert(x + nx * grow, y + ny * grow, 0, e, rgba, -1, hw);
    }
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const a = v + i * 2;
      const b = v + ((i + 1) % n) * 2;
      this.face(a, a + 1, b + 1, b);
    }
  }
}

/** 取能整除 96 的段数，屏幕上每段约 5～8 像素 */
export function segmentsFor(px: number): number {
  return px > 260 ? 96 : px > 90 ? 48 : px > 36 ? 32 : px > 14 ? 24 : 16;
}

function grow<T extends Float32Array | Int32Array | Uint8Array | Uint16Array>(from: T, min = 0): T {
  const next = new (from.constructor as new (n: number) => T)(Math.max(min, from.length * 2));
  next.set(from);
  return next;
}

export type PenLayer = ShapeLayer | Graphics;

/** 没有 WebGL 时退回 Pixi 自带的矢量绘制 */
export function penLayer(texture: Texture, webgl: boolean, quads?: number): PenLayer {
  return webgl ? new ShapeLayer(texture, quads) : new Graphics();
}

export function beginPen(layer: PenLayer, px: number): void {
  layer.clear();
  if (layer instanceof ShapeLayer) layer.px = px;
}

export function commitPen(layer: PenLayer): void {
  if (layer instanceof ShapeLayer) layer.commit();
}
