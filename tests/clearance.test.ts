import { describe, expect, it, vi } from "vitest";
import { recallStraggler } from "../src/engine/clearance";
import type { Game } from "../src/engine/Game";

function scene() {
  return {
    run: { segs: [{ x: 1000, y: 1000, radius: 22 }, { x: 1250, y: 1000, radius: 15 }] },
    terrain: { walls: [] },
    enemies: [
      { x: 2000, y: 1000, r: 18, hp: 29, slowT: 1, kx: 100 },
      { x: 2300, y: 1000, r: 18, hp: 12 },
    ],
    fxs: { ring: vi.fn() },
  } as unknown as Game;
}

describe("清场时召回落单敌人", () => {
  it("每次最多一只，保留血量和减速，避开蛇节并提供出场预警", () => {
    const g = scene();
    const [first, second] = g.enemies;
    recallStraggler(g);
    expect(Math.hypot(first.x - 1000, first.y - 1000)).toBeCloseTo(250);
    expect(Math.hypot(first.x - 1250, first.y - 1000)).toBeGreaterThan(50);
    expect(first).toMatchObject({ hp: 29, slowT: 1, kx: 0 });
    expect(first.armT).toBeGreaterThan(0);
    expect(second.x).toBe(2300);
    expect(g.fxs.ring).toHaveBeenCalledTimes(2);
  });

  it("不把怪拉进山洞，不移动已经在射程内的敌人或首领", () => {
    const g = scene();
    const [first, second] = g.enemies;
    const h = g.run!.segs[0];
    h.cover = true;
    recallStraggler(g);
    h.cover = false;
    first.x = 1210;
    second.boss = true;
    recallStraggler(g);
    expect(g.fxs.ring).not.toHaveBeenCalled();
  });
});
