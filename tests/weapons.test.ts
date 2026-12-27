import { describe, expect, it } from "vitest";
import {
  BASE_WEAPON_IDS,
  EVOS,
  WEAPONS,
  WEAPON_SCHOOLS,
  computeSynergy,
  findEvolution,
  triadProgress,
  ingredients,
  countSchool,
  schoolBond,
  schoolPieces,
  weaponCooldown,
  weaponDamage,
  weaponDps,
} from "../src/config/weapons";

describe("武器与合体", () => {
  it("包含 20 种基础武器与 12 种究极配方", () => {
    expect(BASE_WEAPON_IDS).toHaveLength(20);
    expect(EVOS).toHaveLength(12);
    expect(new Set(EVOS.map(ev => ev.to)).size).toBe(12);
    const routes = BASE_WEAPON_IDS.map(id => EVOS.filter(ev => ingredients(ev).includes(id)).length);
    expect(routes.filter(n => n === 2)).toHaveLength(16);
    expect(routes.filter(n => n === 1)).toHaveLength(4);
    for (const id of BASE_WEAPON_IDS) expect(WEAPONS[id].evo).toBeFalsy();
    for (const ev of EVOS) expect(WEAPONS[ev.to].evo).toBe(true);
  });

  it("每级基础伤害 +5%，攻速由抽牌强化", () => {
    expect(weaponDamage("blaster", 1)).toBe(14);
    expect(weaponDamage("blaster", 2)).toBeCloseTo(14 * 1.05, 5);
    expect(weaponCooldown("blaster", 2)).toBeCloseTo(0.52 / 0.85, 5);
  });

  it("每套只认三种固定武器，齐套立即生效，三把都达到10级才允许合体", () => {
    expect(new Set(EVOS.flatMap(ingredients))).toEqual(new Set(BASE_WEAPON_IDS));
    expect(new Set(EVOS.map((ev) => ev.a)).size).toBe(12);
    for (const ev of EVOS) {
      const parts = ingredients(ev);
      expect(new Set(parts).size).toBe(3);
      const owned = parts.map((id) => ({ id, lv: 10 }));
      const progress = triadProgress(owned.map((w) => ({ ...w, lv: 1 }))).find((p) => p.ev === ev);
      expect(progress).toMatchObject({ active: true, ready: false });
      expect(findEvolution([...owned].reverse())).toBe(ev);
      expect(findEvolution([...owned, { id: ev.to, lv: 10 }])).toBeNull();
      for (const id of parts) {
        const other = owned.filter((w) => w.id !== id);
        expect(findEvolution(other)).toBeNull();
        expect(findEvolution([...other, { id, lv: 9 }])).toBeNull();
        expect(findEvolution([...other, other[0]])).toBeNull();
        const trial = [...other, { id, lv: 10, trial: true }];
        expect(triadProgress(trial).some((p) => p.active)).toBe(false);
      }
    }
  });

  it("共享材料的配方允许选择目标，消耗后不能重复合成", () => {
    const owned = [...BASE_WEAPON_IDS].map((id) => ({ id, lv: 10 }));
    expect(findEvolution(owned, "zero")?.to).toBe("zero");
    expect(findEvolution(owned, "stormgun")?.to).toBe("stormgun");
    const remaining = owned.filter((w) => !ingredients(findEvolution(owned, "zero")!).includes(w.id));
    expect(findEvolution(remaining, "stormgun")).toBeNull();
    expect(findEvolution(remaining, "plague")?.to).toBe("plague");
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
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "kinetic")).toHaveLength(4);
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "pierce")).toHaveLength(3);
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "element")).toHaveLength(4);
    expect(BASE_WEAPON_IDS.filter((id) => WEAPONS[id].tag === "blast")).toHaveLength(4);
  });

  it("前期武器 DPS 与关键数值按平衡修正落地", () => {
    expect(WEAPONS.flamer.cd).toBeCloseTo(0.15 / 0.8, 6);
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

  it("超级武器的估算每秒伤害高于三件10级基础材料的总和", () => {
    for (const ev of EVOS) {
      const total = ingredients(ev).reduce((sum, id) => sum + weaponDps(id, 10), 0);
      expect(weaponDps(ev.to, 1), ev.to).toBeGreaterThan(total);
    }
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
