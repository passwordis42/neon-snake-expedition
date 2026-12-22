import { describe, expect, it } from "vitest";
import {
  BASE_WEAPON_IDS,
  EVOS,
  WEAPONS,
  computeSynergy,
  findEvolution,
  weaponCooldown,
  weaponDamage,
} from "../src/config/weapons";

describe("武器与合体", () => {
  it("包含 14 种基础武器与 7 种究极配方", () => {
    expect(BASE_WEAPON_IDS).toHaveLength(14);
    expect(EVOS).toHaveLength(7);
    for (const id of BASE_WEAPON_IDS) expect(WEAPONS[id].evo).toBeFalsy();
    for (const ev of EVOS) expect(WEAPONS[ev.to].evo).toBe(true);
  });

  it("Lv1 到 Lv5 每级伤害 +28%、冷却按 -6% 成长", () => {
    expect(weaponDamage("blaster", 1)).toBe(14);
    expect(weaponDamage("blaster", 2)).toBeCloseTo(14 * 1.28, 5);
    expect(weaponCooldown("blaster", 2)).toBeCloseTo(0.52 * 0.94, 5);
  });

  it("主武器 Lv5 加搭档可合体", () => {
    const ev = findEvolution([
      { id: "blaster", lv: 5 },
      { id: "tesla", lv: 1 },
    ]);
    expect(ev?.to).toBe("stormgun");
    expect(findEvolution([{ id: "blaster", lv: 4 }, { id: "tesla", lv: 1 }])).toBeNull();
  });

  it("前中尾站位与邻接共鸣", () => {
    const front = computeSynergy(1, "flamer", null, "shotgun");
    expect(front.dmgMul).toBeCloseTo(1.15, 5);
    expect(front.armor).toBe(1);
    const mid = computeSynergy(5, "tesla", "frost", "tesla");
    expect(mid.cdMul).toBeLessThan(0.9);
    expect(mid.superconduct).toBe(true);
    expect(mid.overload).toBeGreaterThan(0);
    const rear = computeSynergy(8, "sniper", "missile", null);
    expect(rear.rangeMul).toBeCloseTo(1.2, 5);
    expect(rear.dmgMul).toBeCloseTo(1.18, 5);
    const boom = computeSynergy(8, "flamer", "poison", null);
    expect(boom.detonate).toBe(true);
  });
});
