import { describe, expect, it } from "vitest";
import {
  BASE_WEAPON_IDS,
  EVOS,
  WEAPONS,
  WEAPON_SCHOOLS,
  computeSynergy,
  findEvolution,
  countSchool,
  schoolBond,
  schoolPieces,
  weaponCooldown,
  weaponDamage,
  weaponDps,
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
    const melee = computeSynergy(5, "flamer", "blade", "blade");
    expect(melee.overload).toBeCloseTo(0.24, 5);
  });

  it("14 把基础武器归入 5 大流派组", () => {
    const tags = new Set(BASE_WEAPON_IDS.map((id) => WEAPONS[id].tag));
    expect([...tags].sort()).toEqual([...WEAPON_SCHOOLS].sort());
    expect(WEAPONS.shotgun.tag).toBe("kinetic");
    expect(WEAPONS.boomerang.tag).toBe("pierce");
    expect(WEAPONS.shockwave.tag).toBe("blast");
    for (const school of WEAPON_SCHOOLS) {
      expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === school).length).toBeGreaterThanOrEqual(2);
    }
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "kinetic")).toHaveLength(3);
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "pierce")).toHaveLength(3);
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "element")).toHaveLength(3);
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "blast")).toHaveLength(3);
  });

  it("前期武器 DPS 与关键数值按平衡修正落地", () => {
    expect(WEAPONS.flamer.cd).toBe(0.15);
    expect(WEAPONS.shotgun.dmg).toBe(6.5);
    expect(WEAPONS.laser.dmg).toBe(36);
    expect(WEAPONS.frost.dmg).toBe(17);
    expect(WEAPONS.shockwave.dmg).toBe(34);
    expect(WEAPONS.boomerang.dmg).toBe(22);
    expect(weaponDps("flamer", 1)).toBeLessThan(4.5 / 0.11 * 2);
    expect(weaponDps("shotgun", 1)).toBeLessThan((6 * 8) / 0.95);
    expect(weaponDps("laser", 1)).toBeGreaterThan(28 / 1.35);
    expect(weaponDps("frost", 1)).toBeGreaterThan(12 / 0.88);
    expect(weaponDps("shockwave", 1)).toBeGreaterThan(24 / 1.9);
    expect(weaponDps("boomerang", 1)).toBeGreaterThan(18 / 1.18);
    const focus = ["blaster", "shotgun", "laser", "missile", "tesla", "flamer", "frost", "sniper", "boomerang", "poison", "plasma", "shockwave"].map((id) => weaponDps(id as typeof BASE_WEAPON_IDS[number], 1));
    const mid = [...focus].sort((a, b) => a - b)[Math.floor(focus.length / 2)];
    expect(Math.max(...focus) / mid).toBeLessThan(3.4);
  });

  it("究极武器毕业强度按修正值锁定", () => {
    expect(WEAPONS.stormgun.dmg).toBe(13);
    expect(WEAPONS.stormgun.cd).toBe(0.14);
    expect(WEAPONS.zero.dmg).toBe(96);
    expect(WEAPONS.zero.cd).toBe(1.3);
    expect(WEAPONS.plague.dmg).toBe(58);
    expect(WEAPONS.plague.cd).toBe(1.15);
  });

  it("同系羁绊在 2/4/6 档提升伤害或射速，究极按 2 件计", () => {
    expect(schoolBond(1).tier).toBe(0);
    expect(schoolBond(2).dmgMul).toBeCloseTo(1.08, 5);
    expect(schoolBond(4).cdMul).toBeCloseTo(0.92, 5);
    expect(schoolBond(6).dmgMul).toBeCloseTo(1.24, 5);
    expect(schoolPieces("stormgun")).toBe(2);
    expect(countSchool(["blaster", "shotgun", "stormgun"], "kinetic")).toBe(4);
  });
});
