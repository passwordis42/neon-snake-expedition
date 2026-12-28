import { mulberry32 } from "../gameplay/r8";
import { openGround } from "../gameplay/terrain";
import type { Enemy, Game } from "./Game";

const CHANCE = 0.006;
const MAX_TRAILS = 16;
type Point = { x: number; y: number; gem: boolean };

export class CoinMagnet {
  // 每日挑战按日期复现。独立随机序列不改变暴击、金币或芯片的判定。
  roll: () => number;
  private sweep?: { start: number; terrain: Game["terrain"]; points: Point[] };

  constructor(seed = Date.now()) {
    this.roll = mulberry32(seed ^ 0x4d41474e);
  }

  drop(g: Game, e: Enemy): void {
    const r = g.run;
    if (!r || g.range || g.touchTutorial.active || r.magnetWave === r.wave ||
        e.boss || e.noLoot || e.part || e.clone || e.splitChild || !(e.xp || e.gold)) return;
    if (this.roll() >= CHANCE || g.pickups.some(p => p.kind === "magnet")) return;
    r.magnetWave = r.wave;
    // 避开原地的金币和零件，飞行敌人阵亡时也要落在可拾取的位置。
    const spot = openGround(g.terrain, e.x - 34, e.y, 25);
    g.pickups.push({ ...spot, kind: "magnet", v: 1 });
  }

  collect(g: Game): void {
    const r = g.run!, head = r.segs[0], before = r.gold;
    const items = g.pickups.filter(p => p.kind === "coin" || p.kind === "gem");
    g.pickups = g.pickups.filter(p => p.kind !== "coin" && p.kind !== "gem");
    // 金币逐枚倒序结算（含侧路、小数和被动）。经验最后一次结算，保证选卡读到完整余额与长度。
    let parts = 0;
    for (let i = items.length - 1; i >= 0; i--) {
      const p = items[i];
      if (p.kind === "gem") parts += p.v;
      else g.collect(p);
    }
    const xp = parts ? g.collectGem(parts) : 0;
    this.sweep = undefined;
    if (!g.settings.reduceMotion && items.length) {
      const n = Math.min(MAX_TRAILS, items.length);
      const points = Array.from({ length: n }, (_, i) => {
        const item = items[Math.floor(i * items.length / n)];
        const dx = item.x - head.x, dy = item.y - head.y;
        const k = Math.min(1, 370 / Math.max(1, Math.hypot(dx, dy) * g.zoom));
        return { x: head.x + k * dx, y: head.y + k * dy, gem: item.kind === "gem" };
      });
      this.sweep = { start: r.runT, terrain: g.terrain, points };
      g.fxs.ring(head.x, head.y, 0xffda59, 78, 24, .32, .8);
    }
    g.audio.pick();
    const summary = [xp && `+${Number(xp.toFixed(2))} 经验`, r.gold > before && `+${r.gold - before} 金币`].filter(Boolean);
    g.showBanner(`全场磁铁 · ${summary.join(" · ") || "暂无经验球和金币"}`);
  }

  draw(g: Game): void {
    if (!this.sweep || !g.run) return;
    const t = g.run.runT - this.sweep.start;
    if (g.terrain !== this.sweep.terrain || g.settings.reduceMotion || t >= .52) {
      this.sweep = undefined;
      return;
    }
    const h = g.run.segs[0];
    for (const [i, point] of this.sweep.points.entries()) {
      const u = Math.max(0, (t - (i % 4) * .04) / .4);
      if (u >= 1) continue;
      const dx = point.x - h.x, dy = point.y - h.y;
      const k = 1 - u * u, arc = Math.sin(u * Math.PI) * .08;
      const x = h.x + dx * k - dy * arc, y = h.y + dy * k + dx * arc;
      const fade = Math.min(1, (1 - u) * 4);
      g.fxs.draw("streak", "over", x, y, Math.atan2(dy, dx), 40 * u, 4, point.gem ? 0x59e5ff : 0xffd244, .65 * fade);
      g.sprites.put("magnetSweep" + i, point.gem ? "pickups/gem" : "pickups/coin", x, y, u * 3, 17, fade, true);
    }
  }
}
