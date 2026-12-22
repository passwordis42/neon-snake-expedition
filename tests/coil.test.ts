import { describe, expect, it } from "vitest";
import { coilDamage, detectCoil, insideCoil, shouldExecute } from "../src/gameplay/coil";

function ring(n: number, r: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  });
}

describe("盘绕绞杀", () => {
  it("至少 8 节且面积足够时判定闭合", () => {
    const body = ring(12, 120);
    body.push({ ...body[0] });
    const hit = detectCoil(body);
    expect(hit).not.toBeNull();
    expect(hit!.area).toBeGreaterThanOrEqual(22000);
    expect(hit!.segsInLoop).toBeGreaterThanOrEqual(8);
  });

  it("节数不足或面积过小不触发", () => {
    expect(detectCoil(ring(6, 40))).toBeNull();
    const small = ring(10, 20);
    small.push({ ...small[0] });
    expect(detectCoil(small)).toBeNull();
  });

  it("伤害与残血处决计算正确", () => {
    expect(coilDamage(8)).toBe(120 + 18 * 8);
    expect(shouldExecute(20, 100, false)).toBe(true);
    expect(shouldExecute(40, 100, false)).toBe(false);
    expect(shouldExecute(10, 100, true)).toBe(false);
  });

  it("圈内目标可被识别", () => {
    const body = ring(12, 120);
    body.push({ ...body[0] });
    const hit = detectCoil(body)!;
    expect(insideCoil(0, 0, hit)).toBe(true);
    expect(insideCoil(400, 0, hit)).toBe(false);
  });
});
