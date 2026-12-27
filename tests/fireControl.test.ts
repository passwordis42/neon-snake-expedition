import { describe, expect, it } from "vitest";
import { firstInSight, gunAngle, impactPoint, sightFor } from "../src/engine/fireControl";
import type { Game } from "../src/engine/Game";

const head = { x: 20, y: 50 };
const right = { x: 160, y: 55, r: 8 };
const left = { x: -5, y: 50, r: 10 };
const side = { x: 80, y: 106, r: 10 };
function game(angle: number | null = 0, distance: number | null = null) {
  return {
    run: { segs: [head], heading: Math.PI / 2 }, enemies: [left, side, right],
    manualAim: () => angle, manualAimDistance: () => distance, autoAttackEnabled: () => false,
  } as unknown as Game;
}

describe("独立火控", () => {
  it("没有瞄准输入时沿移动方向开火，测试场仍用自动靶", () => {
    expect(sightFor(game(null))).toEqual({ angle: Math.PI / 2, manual: false });
    expect(sightFor(Object.assign(game(), { range: {} }))).toBeNull();
  });

  it("跳过身后、侧面、已死亡和射程以外的目标，按正向深度选取第一只", () => {
    const close = { ...right, x: 115 };
    const foes = [right, side, left, close];
    expect(firstInSight(foes, head, 0, 180, 5)).toBe(close);
    expect(firstInSight([...foes.slice(0,3), { ...close, dead: true }], head, 0, 180, 5)).toBe(right);
    expect(firstInSight(foes, head, 0, 80, 5, 0.45)).toBeNull();
    expect(firstInSight(foes, head, Math.PI, 80, 5)).toBe(left);
  });

  it("不同蛇节汇聚到同一瞄点，触摸只取目标投影，鼠标使用真实距离", () => {
    const touch = sightFor(game())!, mouse = sightFor(game(0, 102))!;
    expect(touch.focus).toEqual({ x: 160, y: 50 });
    expect(mouse.focus).toEqual({ x: 122, y: 50 });
    expect(sightFor(game(Math.PI / 2))!.focus!.y).toBe(310);
    const gun = { x: 10, y: -100 };
    expect(gunAngle(gun, touch)).toBeCloseTo(Math.PI / 4);
    expect(impactPoint(gun, touch, gunAngle(gun, touch), 250).x).toBeCloseTo(160);
    expect(impactPoint(head, mouse, 0, 60).x).toBe(80);
    expect(gunAngle({ x: 165, y: 50 }, touch)).toBe(0);
  });
});
