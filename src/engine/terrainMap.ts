/** 小地图的地形底层：画在离屏画布上，半秒检查一次，没变化就不重画。 */

import { ROCK_THEMES } from "../config/caves";
import { ARENA } from "../config/movement";
import { wallAlive, type Terrain } from "../gameplay/terrain";

const EVERY = 0.5;

export class TerrainMap {
  private readonly canvas = document.createElement("canvas");
  private terrain: Terrain | null = null;
  private at = -1;
  private sig = "";

  layer(t: Terrain, w: number, h: number, time: number): HTMLCanvasElement {
    const same = t === this.terrain && this.canvas.width === w && this.canvas.height === h;
    if (same && time - this.at < EVERY && time >= this.at) return this.canvas;
    this.at = time;
    const sig = this.signature(t);
    if (same && sig === this.sig) return this.canvas;
    this.terrain = t;
    this.sig = sig;
    this.paint(t, w, h);
    return this.canvas;
  }

  private signature(t: Terrain): string {
    let ash = 0;
    let walls = 0;
    for (const g of t.tufts) if (g.state === "ash") ash++;
    for (const w of t.walls) if (wallAlive(w)) walls++;
    return `${ash}:${walls}:${t.caves.map((c) => (c.ruined ? "r" : c.mouths.map((m) => (m.plugged ? 1 : 0)).join(""))).join()}`;
  }

  private paint(t: Terrain, w: number, h: number): void {
    const c = this.canvas;
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    const theme = ROCK_THEMES[t.chapter] || ROCK_THEMES[0];
    const kx = w / ARENA.width;
    const ky = h / ARENA.height;
    g.fillStyle = "#17506b";
    for (const p of t.pools) for (const b of p.blobs) g.fillRect((b.x - b.r * 0.9) * kx, (b.y - b.r * 0.9) * ky, b.r * 1.8 * kx, b.r * 1.8 * ky);
    g.fillStyle = "#1c4a3c";
    for (const q of t.tufts) if (q.state !== "ash") g.fillRect(q.x * kx, q.y * ky, 1.4, 1.4);
    g.lineCap = "round";
    for (const cave of t.caves) {
      if (cave.ruined) continue;
      g.strokeStyle = "#4b3f86";
      for (const [i, j] of cave.edges) {
        const a = cave.nodes[i];
        const b = cave.nodes[j];
        g.lineWidth = (a.r + b.r) * kx;
        g.beginPath();
        g.moveTo(a.x * kx, a.y * ky);
        g.lineTo(b.x * kx, b.y * ky);
        g.stroke();
      }
    }
    for (const q of t.walls) {
      if (!wallAlive(q)) continue;
      g.fillStyle = q.indestructible ? theme.map : "#66728f";
      g.fillRect(q.x * kx, q.y * ky, Math.max(1, q.w * kx), Math.max(1, q.h * ky));
    }
    for (const cave of t.caves) if (!cave.ruined) for (const m of cave.mouths) {
      g.fillStyle = m.plugged ? "#ff3355" : "#6dffc4";
      g.beginPath();
      g.arc(m.x * kx, m.y * ky, 2.2, 0, 7);
      g.fill();
    }
  }
}
