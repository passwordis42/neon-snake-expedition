/** 敌人寻路：低分辨率代价网格加流场，一次扩散供所有敌人共用。只含纯逻辑。 */

import { ARENA } from "../config/movement";
import { caveAt } from "./caves";
import { clamp } from "./math";
import { clearPath, wallAlive, wallGap, type Terrain } from "./terrain";

const CELL = 40;
const COLS = Math.ceil(ARENA.width / CELL);
const ROWS = Math.ceil(ARENA.height / CELL);
const FAR = 65535;
/** 离墙多近算不可走、贴墙、靠墙；贴墙格代价高但仍可走，卡进去的敌人才出得来 */
const HARD = 9;
const TIGHT = 26;
const LOOSE = 48;
const DIRS: readonly (readonly [number, number, number])[] = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];

const col = (x: number) => clamp(Math.floor(x / CELL), 0, COLS - 1);
const row = (y: number) => clamp(Math.floor(y / CELL), 0, ROWS - 1);

export type Field = Uint16Array;

export class NavGrid {
  /** 0 不可走，其余是每格代价倍率 */
  private cost = new Uint8Array(COLS * ROWS);
  private walls: unknown = null;
  private sig = -1;
  private buckets: number[][] = [];

  field(): Field {
    return new Uint16Array(COLS * ROWS).fill(FAR);
  }

  /** 墙碎了、补了或换了场地才重建。 */
  sync(t: Terrain): void {
    let sig = 0;
    for (let i = 0; i < t.walls.length; i++) if (wallAlive(t.walls[i])) sig = (sig * 31 + i + 1) | 0;
    for (const c of t.caves) sig = (sig * 31 + (c.ruined ? 2 : 1)) | 0;
    if (this.walls === t.walls && sig === this.sig) return;
    this.walls = t.walls;
    this.sig = sig;
    this.cost.fill(1);
    for (const w of t.walls) {
      if (!wallAlive(w)) continue;
      for (let cx = col(w.x - LOOSE); cx <= col(w.x + w.w + LOOSE); cx++)
        for (let cy = row(w.y - LOOSE); cy <= row(w.y + w.h + LOOSE); cy++) {
          const k = cy * COLS + cx;
          if (!this.cost[k]) continue;
          const gap = wallGap(w, (cx + 0.5) * CELL, (cy + 0.5) * CELL);
          if (gap < HARD) this.cost[k] = 0;
          else if (gap < TIGHT) this.cost[k] = Math.max(this.cost[k], 6);
          else if (gap < LOOSE) this.cost[k] = Math.max(this.cost[k], 2);
        }
    }
    // 不追人时尽量不从洞里抄近路，免得藏在顶盖下偷袭
    for (const c of t.caves)
      for (let cx = col(c.x - c.reach); cx <= col(c.x + c.reach); cx++)
        for (let cy = row(c.y - c.reach); cy <= row(c.y + c.reach); cy++) {
          const k = cy * COLS + cx;
          if (this.cost[k] && caveAt(t, (cx + 0.5) * CELL, (cy + 0.5) * CELL) === c) this.cost[k] = Math.max(this.cost[k], 3);
        }
  }

  /** 从目标向外扩散出距离场，桶队列比堆快。 */
  flood(out: Field, tx: number, ty: number): void {
    out.fill(FAR);
    const start = this.nearestOpen(col(tx), row(ty));
    if (start < 0) return;
    const { cost, buckets } = this;
    for (const b of buckets) b.length = 0;
    out[start] = 0;
    if (!buckets.length) buckets.push([]);
    buckets[0].push(start);
    for (let d = 0; d < buckets.length; d++) {
      const list = buckets[d];
      for (let q = 0; q < list.length; q++) {
        const k = list[q];
        if (out[k] !== d) continue;
        const cx = k % COLS;
        const cy = (k - cx) / COLS;
        for (const [dx, dy, step] of DIRS) {
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
          const n = y * COLS + x;
          if (!cost[n] || (dx && dy && (!cost[cy * COLS + x] || !cost[y * COLS + cx]))) continue;
          const nd = d + step * cost[n];
          if (nd >= out[n] || nd >= FAR) continue;
          out[n] = nd;
          while (buckets.length <= nd) buckets.push([]);
          buckets[nd].push(n);
        }
      }
    }
  }

  private nearestOpen(cx: number, cy: number): number {
    for (let r = 0; r < 6; r++)
      for (let x = cx - r; x <= cx + r; x++)
        for (let y = cy - r; y <= cy + r; y++)
          if (x >= 0 && y >= 0 && x < COLS && y < ROWS && Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r && this.cost[y * COLS + x]) return y * COLS + x;
    return -1;
  }

  /** 沿流场往下走几格，返回最远一个能直线走到的格心。 */
  next(t: Terrain, f: Field, x: number, y: number, r: number): { x: number; y: number } | null {
    let k = this.nearestOpen(col(x), row(y));
    if (k < 0 || f[k] === FAR) return null;
    let best: { x: number; y: number } | null = null;
    for (let i = 0; i < 4; i++) {
      const cx = k % COLS;
      const cy = (k - cx) / COLS;
      let low = f[k];
      let to = -1;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const n = ny * COLS + nx;
        if (dx && dy && (!this.cost[cy * COLS + nx] || !this.cost[ny * COLS + cx])) continue;
        if (f[n] < low) {
          low = f[n];
          to = n;
        }
      }
      if (to < 0) break;
      const p = { x: ((to % COLS) + 0.5) * CELL, y: (Math.floor(to / COLS) + 0.5) * CELL };
      if (best && !clearPath(t, x, y, p.x, p.y, r)) break;
      best = p;
      k = to;
    }
    return best;
  }

  distance(f: Field, x: number, y: number): number {
    const k = this.nearestOpen(col(x), row(y));
    return k < 0 ? FAR : f[k];
  }
}
