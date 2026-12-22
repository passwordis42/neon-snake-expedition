import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, WEAPONS, countSchool, schoolBond } from "../src/config/weapons";
import { HEAT_LEVELS, ROUTES, EVENTS, PRESETS } from "../src/config/r4";
import { applyFormationPreset, clampHeat, heatMods, shopPriceOf, unlockedHeat } from "../src/gameplay/r4";
import { eliteChance } from "../src/config/r3";
import { appleHealAmount } from "../src/gameplay/heal";
import { R34_ICONS } from "../src/ui/r34-icons";

describe("R4 热度、羁绊与 UI 资源", () => {
  it("Heat 1-10 修正按档叠加", () => {
    expect(HEAT_LEVELS).toHaveLength(11);
    expect(heatMods(1).shotSpd).toBe(1.2);
    expect(heatMods(2).bossHp).toBe(1.25);
    expect(heatMods(3).appleHeal).toBe(0.85);
    expect(heatMods(3).appleInterval).toBe(1.15);
    expect(heatMods(4).eliteStartWave).toBe(2);
    expect(eliteChance(1, 4)).toBeGreaterThan(0);
    expect(eliteChance(1, 0)).toBe(0);
    expect(heatMods(6).hazardFreq).toBe(1.35);
    expect(heatMods(8).shopCost).toBe(1.35);
    expect(heatMods(9).bossP2Ratio).toBe(0.65);
    expect(heatMods(10).headInvuln).toBe(0.34);
    expect(appleHealAmount(0, 3)).toBeCloseTo(appleHealAmount(0, 0) * 0.85, 5);
    expect(clampHeat(99)).toBe(10);
    expect(unlockedHeat(0, 0, true)).toBe(10);
  });

  it("路线、事件、预设与 24 枚 v3.3 图标齐全", () => {
    expect(Object.keys(ROUTES)).toHaveLength(4);
    expect(Object.keys(EVENTS)).toHaveLength(5);
    expect(Object.keys(PRESETS)).toHaveLength(3);
    expect(Object.keys(R34_ICONS)).toHaveLength(24);
    expect(shopPriceOf(3, 0, true)).toBeLessThan(shopPriceOf(3, 0, false));
  });

  it("前锋与远程预设会改变站位，羁绊按 2/4/6 结算", () => {
    const segs = [
      { kind: "head" as const, weaponId: null },
      { kind: "weapon" as const, weaponId: "sniper" as const },
      { kind: "heavy" as const, weaponId: null },
      { kind: "weapon" as const, weaponId: "flamer" as const },
      { kind: "weapon" as const, weaponId: "blade" as const },
    ];
    const vanguard = applyFormationPreset(segs, "vanguard");
    expect(["flamer", "blade"]).toContain(vanguard[1].weaponId);
    const sniper = applyFormationPreset(segs, "sniper");
    expect(sniper[1].kind).toBe("heavy");
    expect(countSchool(["blaster", "plasma"], "kinetic")).toBe(2);
    expect(schoolBond(2).dmgMul).toBeGreaterThan(1);
    expect(BASE_WEAPON_IDS.every((id) => WEAPONS[id].tag)).toBe(true);
  });
});
