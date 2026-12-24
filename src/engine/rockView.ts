/** 岩体、洞底和顶盖的渲染：每块岩体烘焙成一张贴图，只有被首领碾碎时才重烘那一块。 */

import { Container, Sprite, Texture } from "pixi.js";
import { ROCK_THEMES, type RockTheme } from "../config/caves";
import { mulberry32 } from "../gameplay/r8";
import { caveStage, type Cave, type CaveMouth, type RockGroup } from "../gameplay/caves";
import { wallAlive, type Terrain, type Wall } from "../gameplay/terrain";
import type { TerrainWindow } from "./terrainView";

const PAD = 26;
const RISE = 20;
const RES = 1.25;
/** 顶盖压住洞壁的宽度 */
const LAP = 24;

interface RockSprite {
  group: RockGroup;
  sprite: Sprite;
  alive: number;
}

interface CaveSprites {
  cave: Cave;
  floor: Sprite;
  roof: Sprite;
  marks: { mouth: CaveMouth; sprite: Sprite }[];
}

type G2 = CanvasRenderingContext2D;

function surface(w: number, h: number, res = RES): [HTMLCanvasElement, G2] {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * res);
  c.height = Math.ceil(h * res);
  const g = c.getContext("2d")!;
  g.scale(res, res);
  return [c, g];
}

/** 一组墙的并集路径，inset 向内收。 */
function outline(g: G2, walls: readonly Wall[], inset = 0, dy = 0): void {
  g.beginPath();
  for (const w of walls) {
    const x = w.x + inset;
    const y = w.y + inset + dy;
    const ww = w.w - inset * 2;
    const hh = w.h - inset * 2;
    if (ww <= 0 || hh <= 0) continue;
    const r = Math.max(0, Math.min((w.round || 0) - inset, ww / 2, hh / 2));
    if (r > 0 && r >= ww / 2 - 0.01 && ww === hh) {
      g.moveTo(x + ww, y + hh / 2);
      g.arc(x + ww / 2, y + hh / 2, r, 0, Math.PI * 2);
    } else g.roundRect(x, y, ww, hh, r);
  }
}

function speckle(g: G2, b: RockGroup, rnd: () => number, theme: RockTheme): void {
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  const at = () => [b.x0 + rnd() * w, b.y0 + rnd() * h] as const;
  const n = Math.round((w * h) / 2600);
  if (theme.kind === "concrete") {
    for (let i = 0; i < n * 2; i++) {
      const [x, y] = at();
      g.fillStyle = rnd() < 0.5 ? "rgba(8,12,22,.32)" : "rgba(220,230,255,.1)";
      g.fillRect(x, y, 4 + rnd() * 26, 3 + rnd() * 12);
    }
    g.strokeStyle = "rgba(6,9,18,.6)";
    g.lineWidth = 2;
    for (let x = Math.floor(b.x0 / 68) * 68; x < b.x1; x += 68) line(g, x, b.y0, x, b.y1);
    for (let y = Math.floor(b.y0 / 68) * 68; y < b.y1; y += 68) line(g, b.x0, y, b.x1, y);
    g.strokeStyle = "rgba(190,120,80,.7)";
    g.lineWidth = 2.5;
    for (let i = 0; i < n * 0.3; i++) {
      const [x, y] = at();
      line(g, x, y, x + 18 + rnd() * 14, y - 5 + rnd() * 10);
    }
  } else if (theme.kind === "basalt") {
    for (let i = 0; i < n * 2; i++) {
      const [x, y] = at();
      poly(g, x, y, 9 + rnd() * 13, 6, rnd() * 3, rnd() < 0.5 ? "rgba(14,6,8,.42)" : "rgba(255,190,150,.1)");
    }
    crackle(g, at, Math.round(n * 0.7), rnd, theme.glow, 2.2);
  } else if (theme.kind === "crystal") {
    for (let i = 0; i < n * 1.6; i++) {
      const [x, y] = at();
      const r = 12 + rnd() * 20;
      const a = rnd() * 6.3;
      tri(g, x, y, r, a, "rgba(214,206,255,.2)");
      tri(g, x, y, r, a + 2.1, "rgba(12,8,44,.34)");
    }
    for (let i = 0; i < n * 0.45; i++) {
      const [x, y] = at();
      tri(g, x, y, 7 + rnd() * 10, rnd() * 6.3, theme.glow);
    }
  } else {
    for (let i = 0; i < n * 2.4; i++) {
      const [x, y] = at();
      g.save();
      g.translate(x, y);
      g.rotate((rnd() - 0.5) * 1.4);
      const pw = 16 + rnd() * 34;
      const ph = 10 + rnd() * 22;
      g.fillStyle = ["#59634a", "#6b5236", "#3a4438", "#7d8566", "#4d5a62"][Math.floor(rnd() * 5)];
      g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.strokeStyle = "rgba(6,9,5,.7)";
      g.lineWidth = 1.6;
      g.strokeRect(-pw / 2, -ph / 2, pw, ph);
      g.fillStyle = "rgba(230,240,190,.3)";
      g.fillRect(-pw / 2, -ph / 2, pw, 1.6);
      g.restore();
    }
  }
}

function line(g: G2, x0: number, y0: number, x1: number, y1: number): void {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

function poly(g: G2, x: number, y: number, r: number, n: number, a: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < n; i++) g.lineTo(x + Math.cos(a + (i / n) * 6.283) * r, y + Math.sin(a + (i / n) * 6.283) * r);
  g.fill();
}

function tri(g: G2, x: number, y: number, r: number, a: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  g.lineTo(x + Math.cos(a + 0.8) * r * 0.8, y + Math.sin(a + 0.8) * r * 0.8);
  g.fill();
}

function crackle(g: G2, at: () => readonly [number, number], n: number, rnd: () => number, color: string, width: number): void {
  g.save();
  g.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    let [x, y] = at();
    let a = rnd() * 6.3;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 4; k++) {
      a += (rnd() - 0.5) * 1.7;
      x += Math.cos(a) * 11;
      y += Math.sin(a) * 11;
      pts.push([x, y]);
    }
    for (const [w, al] of [[width * 3, 0.22], [width, 0.95]]) {
      g.strokeStyle = color;
      g.globalAlpha = al;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([px, py], j) => (j ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
    }
  }
  g.restore();
}

function bakeRock(b: RockGroup, theme: RockTheme): HTMLCanvasElement {
  const w = b.x1 - b.x0 + PAD * 2;
  const h = b.y1 - b.y0 + PAD * 2 + RISE;
  const [c, g] = surface(w, h);
  const rnd = mulberry32(b.id * 977 + Math.round(b.x0));
  g.translate(PAD - b.x0, PAD - b.y0);
  const live = b.walls.filter(wallAlive);
  const dead = b.walls.filter((q) => !wallAlive(q));
  for (const q of dead) {
    for (let i = 0; i < 7; i++) {
      const x = q.x + rnd() * q.w;
      const y = q.y + rnd() * q.h;
      poly(g, x + 2, y + 4, 5 + rnd() * 6, 5, rnd() * 3, "rgba(0,0,0,.5)");
      poly(g, x, y, 4 + rnd() * 6, 5, rnd() * 3, theme.top[1]);
    }
  }
  if (!live.length) return c;
  g.save();
  g.filter = "blur(7px)";
  g.fillStyle = "rgba(0,0,0,.7)";
  outline(g, live, -3, RISE);
  g.fill();
  g.restore();
  for (let dy = RISE; dy > 0; dy -= 2) {
    g.fillStyle = dy > RISE * 0.45 ? theme.side[1] : theme.side[0];
    outline(g, live, 0, dy);
    g.fill();
  }
  g.fillStyle = theme.rim;
  outline(g, live);
  g.fill();
  const top = g.createLinearGradient(b.x0, b.y0, b.x0 + (b.x1 - b.x0) * 0.35, b.y1);
  top.addColorStop(0, theme.top[0]);
  top.addColorStop(1, theme.top[1]);
  g.fillStyle = top;
  outline(g, live, 2.6, 0.8);
  g.fill();
  g.save();
  outline(g, live, 3.4, 0.8);
  g.clip();
  speckle(g, b, rnd, theme);
  g.restore();
  // 中脊提亮，读得出厚度
  g.save();
  g.globalAlpha = 0.2;
  g.fillStyle = theme.rim;
  outline(g, live, 15, -2);
  g.fill();
  g.restore();
  return c;
}

/** 洞道面：沿骨架密集画圆，再把洞口平面以外削掉。 */
function sweep(g: G2, c: Cave, grow: number): void {
  g.beginPath();
  for (const [i, j] of c.edges) {
    const a = c.nodes[i];
    const b = c.nodes[j];
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8);
    for (let k = 0; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const y = a.y + ((b.y - a.y) * k) / n;
      const r = a.r + ((b.r - a.r) * k) / n + grow;
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, Math.PI * 2);
    }
  }
}

function trimMouths(g: G2, c: Cave, reach: number): void {
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000";
  for (const m of c.mouths) {
    g.save();
    g.translate(m.x, m.y);
    g.rotate(m.ang);
    g.fillRect(0, -reach, reach * 1.6, reach * 2);
    g.restore();
  }
  g.restore();
}

function caveBox(c: Cave): { x: number; y: number; s: number } {
  return { x: c.x - c.reach - 40, y: c.y - c.reach - 40, s: (c.reach + 40) * 2 };
}

function bakeFloor(c: Cave, theme: RockTheme): HTMLCanvasElement {
  const b = caveBox(c);
  const [cv, g] = surface(b.s, b.s, 1);
  g.translate(-b.x, -b.y);
  g.fillStyle = theme.floor;
  sweep(g, c, 12);
  g.fill();
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = 0.5;
  g.lineWidth = 3;
  g.strokeStyle = "rgba(255,255,255,.08)";
  for (let i = -b.s; i < b.s; i += 34) line(g, b.x + i, b.y, b.x + i + b.s, b.y + b.s);
  g.globalAlpha = 1;
  // 贴墙一圈灯带勾出洞壁，中线虚灯指向出口
  g.save();
  g.lineCap = "round";
  g.strokeStyle = theme.glow;
  g.setLineDash([12, 22]);
  g.lineWidth = 4;
  g.globalAlpha = 0.55;
  for (const [i, j] of c.edges) line(g, c.nodes[i].x, c.nodes[i].y, c.nodes[j].x, c.nodes[j].y);
  g.restore();
  for (const m of c.mouths) {
    const x = m.x - Math.cos(m.ang) * 10;
    const y = m.y - Math.sin(m.ang) * 10;
    const light = g.createRadialGradient(x, y, 6, x, y, 170);
    light.addColorStop(0, "rgba(170,255,220,.5)");
    light.addColorStop(1, "rgba(170,255,220,0)");
    g.fillStyle = light;
    g.fillRect(x - 170, y - 170, 340, 340);
  }
  g.globalCompositeOperation = "source-over";
  trimMouths(g, c, 104);
  return cv;
}

function bakeRoof(c: Cave, theme: RockTheme): HTMLCanvasElement {
  const b = caveBox(c);
  const [cv, g] = surface(b.s, b.s, 1);
  g.translate(-b.x, -b.y);
  const rnd = mulberry32(c.id * 131 + Math.round(c.x));
  g.fillStyle = theme.rim;
  sweep(g, c, LAP);
  g.fill();
  g.fillStyle = theme.roof;
  sweep(g, c, LAP - 3);
  g.fill();
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = 0.55;
  speckle(g, { id: 0, kind: "cave", walls: [], x0: b.x, y0: b.y, x1: b.x + b.s, y1: b.y + b.s }, rnd, theme);
  g.globalAlpha = 0.3;
  g.fillStyle = "#000";
  sweep(g, c, -26);
  g.fill();
  g.globalAlpha = 0.8;
  g.strokeStyle = theme.glow;
  g.lineWidth = 5;
  g.lineCap = "round";
  g.setLineDash([4, 26]);
  for (const [i, j] of c.edges) line(g, c.nodes[i].x, c.nodes[i].y, c.nodes[j].x, c.nodes[j].y);
  g.setLineDash([]);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  trimMouths(g, c, 124);
  return cv;
}

/** 洞口标记：一道门槛灯加两枚朝里的箭头，白底，运行时染色。 */
function bakeMark(): HTMLCanvasElement {
  const [c, g] = surface(120, 220, 1);
  g.translate(60, 110);
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const [w, a] of [[15, 0.18], [8, 0.35], [3.5, 1]]) {
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.lineWidth = w;
    line(g, 0, -80, 0, 80);
    for (const x of [24, 42]) {
      g.beginPath();
      g.moveTo(x + 12, -17);
      g.lineTo(x, 0);
      g.lineTo(x + 12, 17);
      g.stroke();
    }
  }
  return c;
}

export class RockView {
  readonly ground = new Container();
  readonly roof = new Container();
  private rocks: RockSprite[] = [];
  private caves: CaveSprites[] = [];
  private theme = ROCK_THEMES[0];
  private baked: Texture[] = [];

  build(t: Terrain): void {
    for (const c of [...this.ground.removeChildren(), ...this.roof.removeChildren()]) c.destroy();
    for (const x of this.baked) x.destroy(true);
    this.baked = [];
    this.theme = ROCK_THEMES[t.chapter] || ROCK_THEMES[0];
    const place = (to: Container, tex: Texture, x: number, y: number, scale: number) => {
      this.baked.push(tex);
      const s = new Sprite(tex);
      s.position.set(x, y);
      s.scale.set(scale);
      to.addChild(s);
      return s;
    };
    const mark = Texture.from(bakeMark());
    this.caves = t.caves.map((cave) => {
      const b = caveBox(cave);
      return {
        cave,
        floor: place(this.ground, Texture.from(bakeFloor(cave, this.theme)), b.x, b.y, 1),
        roof: place(this.roof, Texture.from(bakeRoof(cave, this.theme)), b.x, b.y, 1),
        marks: cave.mouths.map((mouth) => {
          const s = new Sprite(mark);
          s.anchor.set(0.5);
          s.position.set(mouth.x, mouth.y);
          s.rotation = mouth.ang;
          s.blendMode = "add";
          return { mouth, sprite: s };
        }),
      };
    });
    this.baked.push(mark);
    for (const c of this.caves) for (const m of c.marks) this.roof.addChild(m.sprite);
    this.rocks = t.rocks.map((group) => ({
      group,
      sprite: place(this.ground, Texture.from(bakeRock(group, this.theme)), group.x0 - PAD, group.y0 - PAD, 1 / RES),
      alive: group.walls.filter(wallAlive).length,
    }));
  }

  sync(time: number, dt: number, win: TerrainWindow, roofAlpha: (c: Cave) => number): void {
    let rebuilt = false;
    for (const r of this.rocks) {
      const b = r.group;
      r.sprite.visible = b.x1 + PAD > win.x0 && b.x0 - PAD < win.x1 && b.y1 + PAD + RISE > win.y0 && b.y0 - PAD < win.y1;
      if (rebuilt || !r.sprite.visible) continue;
      const alive = b.walls.reduce((n, w) => n + (wallAlive(w) ? 1 : 0), 0);
      if (alive === r.alive) continue;
      // 每帧最多重烘一块，首领连着碾墙也不掉帧
      rebuilt = true;
      r.alive = alive;
      const old = r.sprite.texture;
      r.sprite.texture = Texture.from(bakeRock(b, this.theme));
      this.baked[this.baked.indexOf(old)] = r.sprite.texture;
      old.destroy(true);
    }
    for (const c of this.caves) {
      const q = c.cave;
      const on = q.x + q.reach + 40 > win.x0 && q.x - q.reach - 40 < win.x1 && q.y + q.reach + 40 > win.y0 && q.y - q.reach - 40 < win.y1;
      c.floor.visible = on;
      const want = roofAlpha(q);
      c.roof.alpha += (want - c.roof.alpha) * Math.min(1, dt * 11);
      c.roof.visible = on && c.roof.alpha > 0.01;
      const stage = caveStage(q);
      c.marks.forEach((m, i) => {
        m.sprite.visible = on && !q.ruined;
        const hot = m.mouth.plugged || q.target === i;
        m.sprite.tint = hot ? 0xff3355 : stage === "quiet" ? 0x6dffc4 : 0xffc23d;
        m.sprite.alpha = hot ? 0.55 + 0.45 * Math.sin(time * 14) : 0.7 + 0.25 * Math.sin(time * (stage === "quiet" ? 2.2 : 7) + i);
      });
    }
  }
}
