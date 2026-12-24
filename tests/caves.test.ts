import { describe, expect, it } from "vitest";
import { BRACE, BULKY_ROOM, CAVE, PRESS, ROCK } from "../src/config/caves";
import { ARENA, MOVE } from "../src/config/movement";
import { FOE } from "../src/config/threat";
import { beyondMouth, breachPoints, caveAt, caveGap, caveStage, heatCaves, layoutRocks, openMouths, pickBombMouth, pickPressers, setPlug, type RockGroup } from "../src/gameplay/caves";
import { NavGrid } from "../src/gameplay/nav";
import { mulberry32 } from "../src/gameplay/r8";
import { PathTrail, sampleBody } from "../src/gameplay/path";
import { clearPath, emptyTerrain, layoutTerrain, openGround, pushOutOfWalls, restockTerrain, rockNear, wallAt, wallBetween, wallGap, type Terrain, type Wall } from "../src/gameplay/terrain";

const keep = [{ x: 1800, y: 1200, r: 210 }];
const terrains = Array.from({ length: 16 }, (_, s) => layoutTerrain(s % 4, mulberry32(s * 7 + 1), keep));

/** 两块岩体的最近距离，逐块按圆角矩形算。 */
function groupGap(a: RockGroup, b: RockGroup): number {
  let best = 1e9;
  for (const u of a.walls)
    for (const v of b.walls) {
      const q = Math.min(v.round || 0, v.w / 2, v.h / 2);
      const p = Math.min(u.round || 0, u.w / 2, u.h / 2);
      const dx = Math.max(0, v.x + q - (u.x + u.w - p), u.x + p - (v.x + v.w - q));
      const dy = Math.max(0, v.y + q - (u.y + u.h - p), u.y + p - (v.y + v.h - q));
      best = Math.min(best, Math.hypot(dx, dy) - p - q);
    }
  return best;
}

/** 以 20 像素网格找出蛇头能走到的所有位置。 */
function reachable(t: Terrain, r: number): Set<string> {
  const seen = new Set(["90,60"]);
  const queue: [number, number][] = [[90, 60]];
  for (let q = queue.pop(); q; q = queue.pop()) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [cx, cy] = [q[0] + dx, q[1] + dy];
      const k = `${cx},${cy}`;
      if (cx < 3 || cy < 3 || cx > 177 || cy > 117 || seen.has(k) || wallAt(t, cx * 20, cy * 20, r)) continue;
      seen.add(k);
      queue.push([cx, cy]);
    }
  }
  return seen;
}

describe("岩体布局", () => {
  it("不同岩体之间、岩体与场边都留得下掉头的通道", () => {
    expect(ROCK.lane).toBeGreaterThan((MOVE.dashSpeed / MOVE.dashTurnRate) * 2 + 44);
    for (const t of terrains.slice(0, 8)) {
      t.rocks.forEach((a, i) => {
        for (const b of t.rocks.slice(i + 1)) expect(groupGap(a, b), `第 ${t.chapter + 1} 章 岩体 ${a.id}-${b.id}`).toBeGreaterThanOrEqual(ROCK.lane);
        expect(Math.min(a.x0, a.y0, ARENA.width - a.x1, ARENA.height - a.y1), `第 ${t.chapter + 1} 章 岩体 ${a.id} 离场边`).toBeGreaterThanOrEqual(ROCK.lane + ARENA.margin);
      });
    }
  });

  it("中央补给站和教学地形四周没有岩体", () => {
    for (const t of terrains) for (const r of t.rocks) for (const w of r.walls) {
      const dx = Math.max(0, w.x - ARENA.width / 2, ARENA.width / 2 - w.x - w.w);
      const dy = Math.max(0, w.y - ARENA.height / 2, ARENA.height / 2 - w.y - w.h);
      expect(dx >= ROCK.plaza.hw || dy >= ROCK.plaza.hh, `第 ${t.chapter + 1} 章 岩体 ${r.id}`).toBe(true);
    }
  });

  it("场内没有走不进去的死区，也没有只进不出的口袋", () => {
    for (const t of terrains) {
      const seen = reachable(t, 23);
      let cut = 0;
      for (let cx = 3; cx <= 177; cx++) for (let cy = 3; cy <= 117; cy++) if (!wallAt(t, cx * 20, cy * 20, 23) && !seen.has(`${cx},${cy}`)) cut++;
      // 随机护墙之间可能夹出一两个格子，不允许成片
      expect(cut, `第 ${t.chapter + 1} 章`).toBeLessThan(8);
    }
  });

  it("每章两个以上山洞，每个洞至少两个互通的出口", () => {
    for (const t of terrains) {
      expect(t.caves.length).toBeGreaterThanOrEqual(2);
      for (const c of t.caves) {
        expect(c.mouths.length).toBeGreaterThanOrEqual(2);
        for (const m of c.mouths) {
          const out = { x: m.x + Math.cos(m.ang) * 90, y: m.y + Math.sin(m.ang) * 90 };
          expect(caveAt(t, m.x - Math.cos(m.ang) * 20, m.y - Math.sin(m.ang) * 20)).toBe(c);
          expect(caveAt(t, out.x, out.y)).toBeNull();
          expect(clearPath(t, m.x, m.y, out.x, out.y, 60), `第 ${t.chapter + 1} 章 洞 ${c.id} 的洞口被挡`).toBe(true);
        }
      }
    }
  });

  it("洞壁没有子弹能穿过的缝", () => {
    for (const t of terrains.slice(0, 4)) for (const c of t.caves) {
      const seen = new Set<string>();
      const queue = [[Math.round(c.nodes[1].x / 6), Math.round(c.nodes[1].y / 6)]];
      let worst = 0;
      for (let q = queue.pop(); q; q = queue.pop()) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [cx, cy] = [q[0] + dx, q[1] + dy];
          const k = `${cx},${cy}`;
          if (seen.has(k) || beyondMouth(c, cx * 6, cy * 6) || wallAt(t, cx * 6, cy * 6, 1) || worst > ROCK.r * 2) continue;
          seen.add(k);
          worst = Math.max(worst, caveGap(c, cx * 6, cy * 6));
          queue.push([cx, cy]);
        }
      }
      expect(worst, `第 ${t.chapter + 1} 章 洞 ${c.id}`).toBeLessThan(ROCK.r);
    }
  });

  it("40 节的长蛇按真实转弯速度能从任意洞口穿到另一个洞口，头不卡住", () => {
    for (const t of terrains.slice(0, 4)) for (const c of t.caves) {
      for (const from of c.mouths) for (const to of c.mouths) {
        if (from === to) continue;
        const trail = new PathTrail();
        let x = from.x + Math.cos(from.ang) * 160;
        let y = from.y + Math.sin(from.ang) * 160;
        let heading = from.ang + Math.PI;
        trail.reset(x, y);
        const route = shortest(c.nodes, c.edges, c.nodes.findIndex((n) => n.x === from.x && n.y === from.y), c.nodes.findIndex((n) => n.x === to.x && n.y === to.y));
        const pts = [...route.map((i) => c.nodes[i]), { x: to.x + Math.cos(to.ang) * 200, y: to.y + Math.sin(to.ang) * 200 }];
        let time = 0;
        let leg = 0;
        for (; leg < pts.length && time < 20; time += 1 / 60) {
          const p = pts[leg];
          const want = Math.atan2(p.y - y, p.x - x);
          const diff = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
          heading += Math.max(-MOVE.turnRate / 60, Math.min(MOVE.turnRate / 60, diff));
          const hit = pushOutOfWalls(t, x + (Math.cos(heading) * MOVE.baseSpeed) / 60, y + (Math.sin(heading) * MOVE.baseSpeed) / 60, 22);
          x = hit.x;
          y = hit.y;
          trail.push(x, y);
          if (Math.hypot(p.x - x, p.y - y) < 46) leg++;
        }
        expect(leg, `第 ${t.chapter + 1} 章 洞 ${c.id}`).toBe(pts.length);
        expect(time).toBeLessThan(8);
        const body = sampleBody(trail, ["head", ...Array.from({ length: 39 }, () => "normal" as const)]);
        for (const s of body) expect(pushOutOfWalls(t, s.x, s.y, 12).wall).toBeNull();
      }
    }
  });
});

function shortest(nodes: { x: number; y: number }[], edges: [number, number][], a: number, b: number): number[] {
  const prev = new Map<number, number>([[a, a]]);
  const queue = [a];
  for (let q = queue.shift(); q !== undefined; q = queue.shift()) {
    for (const [i, j] of edges) {
      const n = i === q ? j : j === q ? i : -1;
      if (n < 0 || prev.has(n)) continue;
      prev.set(n, q);
      queue.push(n);
    }
  }
  const out = [b];
  while (out[0] !== a) out.unshift(prev.get(out[0])!);
  return out;
}

describe("洞内停留", () => {
  const t = layoutTerrain(0, mulberry32(3), keep);
  const [a, b] = t.caves;

  it("待得越久越热，其他洞同步升温，出洞后冷却", () => {
    restockTerrain(t, 1, []);
    for (let i = 0; i < 60 * 4; i++) heatCaves(t.caves, a, 1 / 60);
    expect(a.heat).toBeCloseTo(4, 1);
    expect(b.heat).toBeCloseTo(4 * CAVE.share, 1);
    expect(caveStage(a)).toBe("alarm");
    for (let i = 0; i < 60 * 9; i++) heatCaves(t.caves, null, 1 / 60);
    expect(a.heat).toBe(0);
    expect(caveStage(a)).toBe("quiet");
  });

  it("只在还有两个出口时才堵洞口，且不压在蛇身上", () => {
    const m = b.mouths;
    const i = pickBombMouth(b, m[0].x, m[0].y, []);
    expect(i).toBe(0);
    expect(pickBombMouth(b, m[0].x, m[0].y, [m[0]])).not.toBe(0);
    setPlug(m[0], true);
    expect(wallAt(t, m[0].x, m[0].y, 4)?.plug).toBe(true);
    setPlug(m[1], true);
    expect(openMouths(b).length).toBe(1);
    expect(pickBombMouth(b, m[0].x, m[0].y, [])).toBe(-1);
    restockTerrain(t, 2, []);
    expect(openMouths(b).length).toBe(m.length);
    expect(m[0].plug.every((w) => w.hp === 0)).toBe(true);
  });

  it("首领震塌的洞壁裂出能掉头的缺口，剩下的断墙仍占四成以上", () => {
    for (const t of terrains.slice(0, 8)) for (const c of t.caves) {
      const at = `第 ${t.chapter + 1} 章 洞 ${c.id}`;
      const walls = t.rocks.find((r) => r.cave === c.id)!.walls;
      const points = breachPoints(c);
      const left = walls.filter((w) => points.every((p) => Math.hypot(w.x + w.w / 2 - p.x, w.y + w.h / 2 - p.y) >= CAVE.breachR));
      expect(points.length, at).toBeGreaterThanOrEqual(2);
      expect(left.length / walls.length, at).toBeGreaterThan(0.4);
      const open = { ...t, walls: left };
      expect(points.some((p) => !wallAt(open, p.x, p.y, 60)), at).toBe(true);
    }
  });

  it("首领战塌掉的洞不再算顶盖", () => {
    const mid = a.nodes.reduce((p, n) => (n.r > p.r ? n : p));
    expect(caveAt(t, mid.x, mid.y)).toBe(a);
    a.ruined = true;
    expect(caveAt(t, mid.x, mid.y)).toBeNull();
    restockTerrain(t, 3, []);
    expect(a.ruined).toBe(false);
  });
});

describe("圆角墙与落位", () => {
  const stone: Wall = { id: 1, x: 100, y: 100, w: 80, h: 80, hp: 1, maxHp: 1, shakeT: 0, round: 40, indestructible: true };
  const t = { ...emptyTerrain(), walls: [stone] };

  it("圆石按圆形推开和遮挡", () => {
    expect(wallGap(stone, 140, 140)).toBe(-40);
    expect(wallAt(t, 104, 104)).toBeNull();
    const p = pushOutOfWalls(t, 120, 140, 20);
    expect(Math.hypot(p.x - 140, p.y - 140)).toBeCloseTo(60);
    expect(wallBetween(t, 90, 112, 112, 90)).toBeNull();
    expect(wallBetween(t, 90, 140, 200, 140)).toBe(stone);
    expect(clearPath(t, 0, 70, 300, 70, 20)).toBe(true);
    expect(clearPath(t, 0, 90, 300, 90, 20)).toBe(false);
  });

  it("落位点避开墙和山洞", () => {
    const full = layoutTerrain(1, mulberry32(5), keep);
    const n = full.caves[0].nodes[2];
    const p = openGround(full, n.x, n.y, 26);
    expect(caveAt(full, p.x, p.y)).toBeNull();
    expect(wallAt(full, p.x, p.y, 26)).toBeNull();
  });

  it("同一种子布局一致，不同种子会翻转", () => {
    const key = (s: number) => JSON.stringify(layoutRocks(2, mulberry32(s)).caves.map((c) => c.mouths.map((m) => [m.x, m.y])));
    expect(key(9)).toBe(key(9));
    expect(new Set(Array.from({ length: 12 }, (_, i) => key(i))).size).toBeGreaterThan(2);
  });
});

describe("掩护与寻路", () => {
  it("贴着岩面算掩护，离开就不算，护墙不算岩体", () => {
    const t = emptyTerrain();
    const wall = (x: number, solid: boolean): Wall => ({ id: x, x, y: 1000, w: 60, h: 300, hp: 100, maxHp: 100, shakeT: 0, indestructible: solid });
    t.walls = [wall(1000, true), wall(2000, false)];
    const pad = 14 + BRACE.gap;
    expect(rockNear(t, 1000 - pad + 2, 1150, pad)).toBe(true);
    expect(rockNear(t, 1000 - pad - 2, 1150, pad)).toBe(false);
    expect(rockNear(t, 1995, 1150, pad)).toBe(false);
  });

  it("重甲让出的缝容得下蛇头，最窄通道里也站得住", () => {
    const tankR = 24;
    const head = 22;
    expect(BULKY_ROOM - tankR).toBeGreaterThanOrEqual(head * 2);
    expect(BULKY_ROOM * 2).toBeLessThan(ROCK.lane);
  });

  it("岩边只放最近的几个敌人贴身，在位的不会被差不多远的顶掉", () => {
    const foes = Array.from({ length: 12 }, (_, i) => ({ id: i, x: 40 + i * 20, y: 0, r: 14 }));
    const first = pickPressers(foes, 0, 0, new Set());
    expect([...first]).toEqual([0, 1, 2, 3].slice(0, PRESS.max));
    foes[PRESS.max].x = foes[PRESS.max - 1].x - 5;
    expect(pickPressers(foes, 0, 0, first)).toEqual(first);
    foes[PRESS.max].x = 0;
    expect(pickPressers(foes, 0, 0, first).has(PRESS.max)).toBe(true);
  });

  it("等位的敌人站在扑击距离之外", () => {
    expect(PRESS.ring).toBeGreaterThan(Math.max(FOE.grunt.range, FOE.runner.range));
  });

  it("从任何空地出发都能沿流场走到目标", () => {
    for (const t of terrains.slice(0, 4)) {
      const nav = new NavGrid();
      nav.sync(t);
      const f = nav.field();
      nav.flood(f, 1800, 1200);
      for (const [sx, sy] of [[120, 120], [3480, 120], [120, 2280], [3480, 2280], [1800, 120], [1800, 2280], [120, 1200], [3480, 1200]]) {
        const p = openGround(t, sx, sy, 24);
        let { x, y } = p;
        let steps = 0;
        for (; steps < 400 && Math.hypot(x - 1800, y - 1200) > 90; steps++) {
          const n = nav.next(t, f, x, y, 14);
          if (!n) break;
          const d = Math.hypot(n.x - x, n.y - y) || 1;
          const q = pushOutOfWalls(t, x + ((n.x - x) / d) * Math.min(d, 24), y + ((n.y - y) / d) * Math.min(d, 24), 14);
          x = q.x;
          y = q.y;
        }
        expect(Math.hypot(x - 1800, y - 1200), `第 ${t.chapter + 1} 章 ${sx},${sy}`).toBeLessThanOrEqual(90);
      }
    }
  });
});
