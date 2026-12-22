import { describe, expect, it } from "vitest";
import { MOVE } from "../src/config/movement";
import { applyDashEnergy, currentSpeed, minTurnRadius, selfCollisionDamage, steerHeading } from "../src/gameplay/movement";
import { PathTrail, followOffsets, sampleBody } from "../src/gameplay/path";
import { TRAIL } from "../src/config/movement";

describe("自由移动", () => {
  it("最小转弯半径约为 38 px", () => {
    expect(minTurnRadius()).toBeCloseTo(MOVE.baseSpeed / MOVE.turnRate, 5);
    expect(minTurnRadius()).toBeGreaterThan(37);
    expect(minTurnRadius()).toBeLessThan(40);
  });

  it("转向受角速度限制，不能零帧折返", () => {
    const next = steerHeading(0, Math.PI, 1 / 60);
    expect(Math.abs(next)).toBeLessThan(0.2);
    expect(Math.abs(next)).toBeCloseTo(MOVE.turnRate / 60, 5);
  });

  it("冲刺速度与耗能恢复符合策划案", () => {
    expect(currentSpeed(false, 100)).toBe(240);
    expect(currentSpeed(true, 50)).toBe(390);
    expect(applyDashEnergy(100, true, 1)).toBe(68);
    expect(applyDashEnergy(50, false, 1)).toBe(68);
  });

  it("自撞不扣血", () => {
    expect(selfCollisionDamage()).toBe(0);
  });
});

describe("弧长尾随采样", () => {
  it("首节 34、其余 28、究极 36", () => {
    const offs = followOffsets(["head", "normal", "weapon", "ultimate"]);
    expect(offs[1]).toBe(TRAIL.firstGap);
    expect(offs[2] - offs[1]).toBe(TRAIL.bodyGap);
    expect(offs[3] - offs[2]).toBe(TRAIL.ultimateGap);
  });

  it("沿历史路径采样且不拉断", () => {
    const trail = new PathTrail();
    trail.reset(0, 0);
    for (let i = 1; i <= 40; i++) trail.push(i * 10, 0);
    const body = sampleBody(trail, ["head", "normal", "normal"]);
    expect(body[0].x).toBeCloseTo(400, 0);
    expect(body[1].x).toBeCloseTo(400 - 34, 0);
    expect(body[2].x).toBeCloseTo(400 - 34 - 28, 0);
  });
});
