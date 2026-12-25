/** 场地底图：提亮后的地砖、地面涂装、霓虹灯带和光照合成一张不透明贴图，每帧只画一个精灵，省掉全屏混合。 */

import { Container, Graphics, RenderTexture, Sprite, Text, Texture, TilingSprite, type Renderer } from "pixi.js";
import type { District } from "../gameplay/district";
import { DISTRICTS, districtTile } from "./districtArt";
import { ARENA } from "../config/movement";

interface ArenaPalette {
  /** 地砖自叠加次数，原画偏暗程度各章不同 */
  lift: number;
  neon: [number, number, number];
  paint: number;
  code: string;
}

const PALETTES: ArenaPalette[] = [
  { lift: 1.25, neon: [0xff2a8a, 0x2de2e6, 0x8a4bff], paint: 0xfcee0a, code: "01" },
  { lift: 0.35, neon: [0xff6a1a, 0xff2a3d, 0xffb02e], paint: 0xffb02e, code: "02" },
  { lift: 1.8, neon: [0x7a4bff, 0x2d8bff, 0xff4db8], paint: 0xc9b6ff, code: "03" },
  { lift: 0.35, neon: [0x2dffd2, 0xb8ff2e, 0xffab2e], paint: 0xb8ff2e, code: "04" },
];

const LIGHT_SCALE = 1 / 8;
const RAIL = 6;
/** 场外边框宽度 */
const BAND = 90;
/** 触屏镜头会越过边框，外面再续一圈同款金属板；单独画，不撑大底图贴图 */
const APRON = 340;

interface Rail {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: number;
}

const css = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function railsOf(p: ArenaPalette): Rail[] {
  const { width: W, height: H } = ARENA;
  const [a, b, c] = p.neon;
  return [
    { x0: 0, y0: H * 0.23, x1: W * 0.34, y1: H * 0.23, color: a },
    { x0: W * 0.34, y0: H * 0.23, x1: W * 0.42, y1: H * 0.1, color: a },
    { x0: W * 0.42, y0: H * 0.1, x1: W, y1: H * 0.1, color: a },
    { x0: 0, y0: H * 0.82, x1: W * 0.6, y1: H * 0.82, color: b },
    { x0: W * 0.6, y0: H * 0.82, x1: W * 0.7, y1: H * 0.66, color: b },
    { x0: W * 0.7, y0: H * 0.66, x1: W, y1: H * 0.66, color: b },
    { x0: W * 0.14, y0: 0, x1: W * 0.14, y1: H, color: c },
    { x0: W * 0.84, y0: 0, x1: W * 0.84, y1: H, color: c },
  ];
}

function lightMap(p: ArenaPalette, rails: Rail[]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.round(ARENA.width * LIGHT_SCALE);
  c.height = Math.round(ARENA.height * LIGHT_SCALE);
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "lighter";
  const spots: [number, number, number, number, number][] = [
    [0.5, 0.5, 0.2, 1, 0.3], [0.14, 0.23, 0.19, 0, 0.34], [0.42, 0.1, 0.17, 0, 0.3], [0.84, 0.1, 0.18, 2, 0.32], [0.3, 0.56, 0.16, 2, 0.2],
    [0.14, 0.82, 0.18, 1, 0.3], [0.62, 0.8, 0.18, 1, 0.28], [0.84, 0.66, 0.19, 0, 0.34], [0.68, 0.36, 0.17, 0, 0.2], [0.96, 0.95, 0.16, 2, 0.3],
  ];
  for (const [x, y, r, n, a] of spots) {
    const px = x * c.width;
    const py = y * c.height;
    const pr = r * c.width;
    const grad = g.createRadialGradient(px, py, 0, px, py, pr);
    grad.addColorStop(0, css(p.neon[n], a));
    grad.addColorStop(0.5, css(p.neon[n], a * 0.34));
    grad.addColorStop(1, css(p.neon[n], 0));
    g.fillStyle = grad;
    g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  g.lineCap = "round";
  for (const r of rails) {
    for (const [w, a] of [[15, 0.05], [9, 0.09], [4, 0.2]]) {
      g.strokeStyle = css(r.color, a);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(r.x0 * LIGHT_SCALE, r.y0 * LIGHT_SCALE);
      g.lineTo(r.x1 * LIGHT_SCALE, r.y1 * LIGHT_SCALE);
      g.stroke();
    }
  }
  return c;
}

function liftTile(img: CanvasImageSource, lift: number): Texture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, 512, 512);
  g.globalCompositeOperation = "lighter";
  for (let left = lift; left > 0; left -= 1) {
    g.globalAlpha = Math.min(1, left);
    g.drawImage(img, 0, 0, 512, 512);
  }
  return Texture.from(c);
}

export class ArenaView {
  readonly root = new Container();
  readonly apron = new Graphics();
  private readonly ground = new Sprite(Texture.EMPTY);
  private baked: RenderTexture | null = null;
  private chapter = -1;
  private district?: District;

  constructor() {
    this.ground.position.set(-BAND, -BAND);
    this.paintApron();
    this.apron.visible = false;
    this.root.addChild(this.apron, this.ground);
  }

  build(renderer: Renderer, chapter: number, tile: CanvasImageSource | null, fallback: Texture, station: { x: number; y: number }, district?: District): void {
    if (this.chapter === chapter && this.district === district) return;
    this.district = district;
    this.chapter = chapter;
    const spec = district && DISTRICTS[district];
    const p = spec ? { ...spec, paint: spec.neon[0], lift: 0 } : PALETTES[chapter] || PALETTES[0];
    const rails = railsOf(p);
    const floorTex = district ? Texture.from(districtTile(district, tile)) : tile ? liftTile(tile, p.lift) : fallback;
    const lightTex = Texture.from(lightMap(p, rails));
    const scene = new Container();
    const floor = new TilingSprite({ texture: floorTex, width: ARENA.width, height: ARENA.height });
    const light = new Sprite(lightTex);
    light.blendMode = "add";
    light.width = ARENA.width;
    light.height = ARENA.height;
    scene.addChild(floor, this.paintGround(p, rails, station), light);
    scene.position.set(BAND, BAND);
    this.baked ??= RenderTexture.create({ width: ARENA.width + BAND * 2, height: ARENA.height + BAND * 2, resolution: 1 });
    const stage = new Container();
    stage.addChild(scene);
    renderer.render({ container: stage, target: this.baked, clear: true });
    this.ground.texture = this.baked;
    stage.destroy({ children: true });
    lightTex.destroy(true);
    if (tile || district) floorTex.destroy(true);
  }

  invalidate(): void {
    this.chapter = -1;
  }

  private paintApron(): void {
    const { width: W, height: H } = ARENA;
    const g = this.apron;
    const deep = APRON - BAND;
    g.rect(-APRON, -APRON, W + APRON * 2, deep).rect(-APRON, H + BAND, W + APRON * 2, deep);
    g.rect(-APRON, -BAND, deep, H + BAND * 2).rect(W + BAND, -BAND, deep, H + BAND * 2).fill({ color: 0x0c0e18 });
    [0.8, 0.55, 0.3].forEach((alpha, i) => {
      const off = 98 + i * 72;
      for (let x = 0; x < W; x += 120) g.rect(x + 8, -off - 36, 104, 36).rect(x + 8, H + off, 104, 36);
      for (let y = 0; y < H; y += 120) g.rect(-off - 36, y + 8, 36, 104).rect(W + off, y + 8, 36, 104);
      g.fill({ color: 0x1b2030, alpha });
    });
  }

  private paintGround(p: ArenaPalette, rails: Rail[], station: { x: number; y: number }): Container {
    const paint = new Container();
    const { width: W, height: H } = ARENA;
    for (const [x, y, s] of [[0.24, 0.42, 1], [0.76, 0.24, 0.8], [0.7, 0.86, 1], [0.34, 0.9, 0.7]] as const) {
      const t = new Text({ text: p.code, style: { fontFamily: "Chakra Petch, sans-serif", fontWeight: "700", fontSize: 260 * s, fill: p.paint } });
      t.anchor.set(0.5);
      t.position.set(W * x, H * y);
      t.alpha = 0.1;
      paint.addChild(t);
    }
    const g = new Graphics();
    for (const r of rails) {
      g.moveTo(r.x0, r.y0).lineTo(r.x1, r.y1).stroke({ width: RAIL + 12, color: 0x06070d, alpha: 0.72 });
    }
    for (const r of rails) {
      g.moveTo(r.x0, r.y0).lineTo(r.x1, r.y1).stroke({ width: RAIL, color: r.color, alpha: 0.5 });
      g.moveTo(r.x0, r.y0).lineTo(r.x1, r.y1).stroke({ width: 1.5, color: 0xffffff, alpha: 0.3 });
    }
    for (const [x, y, w, h] of [[0.44, 0.27, 460, 26], [0.58, 0.72, 460, 26], [0.27, 0.68, 26, 340], [0.9, 0.42, 26, 340]] as const) {
      this.hazardPlate(g, W * x, H * y, w, h, p.paint);
    }
    g.circle(station.x, station.y, 190).stroke({ width: 3, color: p.paint, alpha: 0.16 });
    g.circle(station.x, station.y, 168).stroke({ width: 1.5, color: p.paint, alpha: 0.18 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      g.moveTo(station.x + c * 150, station.y + s * 150).lineTo(station.x + c * 226, station.y + s * 226).stroke({ width: 8, color: p.paint, alpha: 0.18 });
    }
    this.edge(g, p);
    paint.addChild(g);
    return paint;
  }

  private hazardPlate(g: Graphics, x: number, y: number, w: number, h: number, color: number): void {
    g.rect(x, y, w, h).fill({ color: 0x06070d, alpha: 0.5 });
    const long = Math.max(w, h);
    const thick = Math.min(w, h);
    for (let i = 0; i + thick * 2 <= long; i += thick * 1.7) {
      if (w > h) g.poly([x + i, y + h, x + i + thick, y, x + i + thick * 1.7, y, x + i + thick * 0.7, y + h]);
      else g.poly([x, y + i + thick, x + w, y + i, x + w, y + i + thick * 0.7, x, y + i + thick * 1.7]);
      g.fill({ color, alpha: 0.24 });
    }
  }

  private edge(g: Graphics, p: ArenaPalette): void {
    const { width: W, height: H } = ARENA;
    for (const [x, y, w, h] of [[-BAND, -BAND, W + BAND * 2, BAND], [-BAND, H, W + BAND * 2, BAND], [-BAND, 0, BAND, H], [W, 0, BAND, H]]) {
      g.rect(x, y, w, h).fill({ color: 0x0c0e18 });
    }
    for (let x = 0; x < W; x += 120) {
      g.rect(x + 8, -62, 104, 36).fill({ color: 0x1b2030 });
      g.rect(x + 8, H + 26, 104, 36).fill({ color: 0x1b2030 });
    }
    for (let y = 0; y < H; y += 120) {
      g.rect(-62, y + 8, 36, 104).fill({ color: 0x1b2030 });
      g.rect(W + 26, y + 8, 36, 104).fill({ color: 0x1b2030 });
    }
    g.rect(-6, -6, W + 12, H + 12).stroke({ width: 16, color: p.neon[0], alpha: 0.35 });
    g.rect(-5, -5, W + 10, H + 10).stroke({ width: 7, color: p.neon[0] });
    g.rect(-5, -5, W + 10, H + 10).stroke({ width: 2, color: 0xffffff, alpha: 0.9 });
  }
}
