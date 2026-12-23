import { describe, expect, it } from "vitest";
import { ARENA } from "../src/config/movement";
import { BARREL, GRASS, WALL, WATER } from "../src/config/terrain";
import { mulberry32 } from "../src/gameplay/r8";
import { emptyTerrain, grassAt, ignite, layoutTerrain, poolAt, poolField, pushOutOfWalls, restockTerrain, slamDamage, tickGrass, wallBetween, wetMul, type Wall } from "../src/gameplay/terrain";

const wall = (x: number, y: number, w = 88, h = 42): Wall => ({ id: 1, x, y, w, h, hp: 100, maxHp: 100, shakeT: 0 });
const keep = [{ x: 1800, y: 1200, r: 200 }];

describe("可交互地形", () => {
  it("四章布局都生成四种地形，且同一种子结果一致", () => {
    for (let ch = 0; ch < 4; ch++) {
      const a = layoutTerrain(ch, mulberry32(7 + ch), keep);
      const b = layoutTerrain(ch, mulberry32(7 + ch), keep);
      expect(a.pools.length).toBeGreaterThanOrEqual(3);
      expect(a.tufts.length).toBeGreaterThan(60);
      expect(a.walls.length).toBeGreaterThan(20);
      expect(a.barrels.length).toBeGreaterThan(5);
      expect(JSON.stringify(b.walls)).toBe(JSON.stringify(a.walls));
    }
  });

  it("墙和罐子都在场内，且不压住中央补给站", () => {
    for (let s = 0; s < 20; s++) {
      const t = layoutTerrain(s % 4, mulberry32(s + 1), keep);
      for (const w of t.walls) {
        expect(w.x).toBeGreaterThan(ARENA.margin);
        expect(w.x + w.w).toBeLessThan(ARENA.width - ARENA.margin);
        expect(w.y + w.h).toBeLessThan(ARENA.height - ARENA.margin);
        expect(Math.hypot(w.x + w.w / 2 - 1800, w.y + w.h / 2 - 1200)).toBeGreaterThan(150);
      }
      expect(poolAt(t, 1800, 1200)).toBeNull();
    }
  });

  it("水面中心在场内、远处在场外，判定与场强一致", () => {
    const t = layoutTerrain(0, mulberry32(3), keep);
    const p = t.pools[0];
    expect(poolAt(t, p.blobs[0].x, p.blobs[0].y)).toBe(p);
    expect(poolField(p, p.x + p.reach * 2, p.y)).toBeLessThan(1);
  });

  it("圆从任意侧都会被推出墙体，压在正中心也不例外", () => {
    const t = { ...emptyTerrain(), walls: [wall(100, 100)] };
    for (const [x, y] of [[95, 120], [144, 95], [192, 121], [144, 121], [98, 98]]) {
      const p = pushOutOfWalls(t, x, y, 14);
      expect(p.wall).not.toBeNull();
      expect(pushOutOfWalls(t, p.x, p.y, 13.9).wall).toBeNull();
    }
    expect(pushOutOfWalls(t, 300, 300, 14).wall).toBeNull();
  });

  it("墙挡视线，碎掉后不再遮挡", () => {
    const w = wall(100, 100);
    const t = { ...emptyTerrain(), walls: [w] };
    expect(wallBetween(t, 50, 120, 300, 120)).toBe(w);
    expect(wallBetween(t, 50, 300, 300, 300)).toBeNull();
    w.hp = 0;
    expect(wallBetween(t, 50, 120, 300, 120)).toBeNull();
  });

  it("草会蔓延燃烧、变成灰烬，再重新长出来", () => {
    const t = layoutTerrain(1, mulberry32(5), keep);
    const g = t.tufts[0];
    expect(grassAt(t, g.x, g.y)).toBe(g);
    expect(ignite(t, g.x, g.y, 10)).toBe(1);
    for (let i = 0; i < 60; i++) tickGrass(t, 1 / 60);
    expect(t.tufts.filter((x) => x.state === "burning").length).toBeGreaterThan(3);
    for (let i = 0; i < 60 * 12; i++) tickGrass(t, 1 / 60);
    expect(g.state).toBe("ash");
    for (let i = 0; i < 60 * GRASS.regrowT * 1.5; i++) tickGrass(t, 1 / 60);
    expect(g.state).toBe("alive");
  });

  it("潮湿放大电击、削弱火焰；撞墙伤害只在高速时触发", () => {
    expect(wetMul(true, "tesla")).toBe(WATER.shockMul);
    expect(wetMul(true, "flamer")).toBe(WATER.fireMul);
    expect(wetMul(false, "tesla")).toBe(1);
    expect(slamDamage(WALL.slamSpeed - 1, 100, 5)).toBe(0);
    expect(slamDamage(600, 100, 5)).toBeGreaterThan(slamDamage(300, 100, 5));
  });

  it("每波补货，但不会把墙刷在蛇身上", () => {
    const w = wall(100, 100);
    const t = { ...emptyTerrain(), walls: [w], barrels: [{ id: 1, x: 500, y: 500, hp: 0, fuse: 0, mine: true, dead: true }] };
    w.hp = 0;
    restockTerrain(t, 3, [{ x: 140, y: 120 }]);
    expect(w.hp).toBe(0);
    expect(t.barrels[0].dead).toBe(false);
    expect(t.barrels[0].hp).toBe(BARREL.hp);
    restockTerrain(t, 3, []);
    expect(w.hp).toBe(WALL.hp + WALL.hpPerWave * 3);
  });
});
