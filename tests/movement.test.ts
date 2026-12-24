import { describe, expect, it } from "vitest";
import { MOVE } from "../src/config/movement";
import { applyDashEnergy, canDash, currentSpeed, minTurnRadius, mouseAimHeading, nextDashLock, selfCollisionDamage, steerHeading, turnOmega } from "../src/gameplay/movement";
import { PathTrail, followOffsets, sampleBody } from "../src/gameplay/path";
import { TRAIL } from "../src/config/movement";

describe("自由移动", () => {
  it("最小转弯半径约为 38 px", () => {
    expect(minTurnRadius()).toBeCloseTo(MOVE.baseSpeed / MOVE.turnRate, 5);
    expect(minTurnRadius()).toBeGreaterThan(37);
    expect(minTurnRadius()).toBeLessThan(40);
  });

  it("转向受角速度限制，不能零帧折返", () => {
    const next = steerHeading(0, Math.PI / 2, 1 / 60);
    expect(Math.abs(next)).toBeLessThan(0.2);
    expect(Math.abs(next)).toBeCloseTo(MOVE.turnRate / 60, 5);
  });

  it("冲刺角速度提升且最小转弯半径保持稳定", () => {
    expect(MOVE.dashTurnRate).toBeCloseTo(9.1, 5);
    expect(minTurnRadius(MOVE.dashSpeed, MOVE.dashTurnRate)).toBeGreaterThan(45);
    expect(minTurnRadius(MOVE.dashSpeed, MOVE.dashTurnRate)).toBeLessThan(52);
    expect(turnOmega(true, 0, 0.2)).toBeCloseTo(9.1, 5);
  });

  it("夹角大于 90 度时给予 1.25 倍急转加成", () => {
    expect(turnOmega(false, 0, Math.PI)).toBeCloseTo(MOVE.turnRate * 1.25, 5);
    const next = steerHeading(0, Math.PI, 1 / 60, turnOmega(false, 0, Math.PI));
    expect(Math.abs(next)).toBeCloseTo((MOVE.turnRate * 1.25) / 60, 5);
  });

  it("冲刺能量耗空后须回到 8 点才能再次冲刺", () => {
    expect(nextDashLock(0, false)).toBe(true);
    expect(canDash(4, true, true)).toBe(false);
    expect(canDash(7.9, true, true)).toBe(false);
    expect(nextDashLock(8, true)).toBe(false);
    expect(canDash(8, false, true)).toBe(true);
  });

  it("鼠标指向在蛇头 28 px 死区内不改朝向", () => {
    expect(mouseAimHeading(100, 100, 110, 100)).toBeNull();
    expect(mouseAimHeading(100, 100, 140, 100)).toBeCloseTo(0, 5);
  });

  it("冲刺速度与耗能恢复符合策划案", () => {
    expect(currentSpeed(false, 100)).toBe(240);
    expect(currentSpeed(true, 50)).toBe(450);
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
