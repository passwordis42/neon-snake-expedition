import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import { rangeAccess } from "../src/gameplay/rangeAccess";
import { researchWeapon } from "../src/gameplay/arsenal";
import { TAIL_IDS } from "../src/gameplay/tail";
import { defaultSave } from "../src/save/migrate";

describe("测试场装备授权", () => {
  it("新档仅有五把主武器和双月尾刃，集齐配方不视为合成", () => {
    const save = defaultSave();
    const available = rangeAccess(save,false);
    expect(available.weapons).toEqual(["blaster","shotgun","tesla","mine","boomerang"]);
    expect(available.tails).toEqual(["blade"]);
    expect(available.supers).toEqual([]);
    save.evos.stormgun = true;
    expect(rangeAccess(save,false).supers).toEqual(["stormgun"]);
  });

  it("满足研发前提和持有武器点都不等于已研发，主武与尾武分别取已购清单", () => {
    const save = defaultSave();
    save.stats.bestWave = 9;
    save.weaponPoints = 1;
    expect(rangeAccess(save,false).base).toEqual(["blaster","shotgun","tesla","mine","boomerang"]);
    expect(researchWeapon(save,"laser")).toBe(true);
    save.tailResearch = ["hook","aegis"];
    const available = rangeAccess(save,false);
    expect(available.base).toContain("laser");
    expect(available.base).not.toContain("frost");
    expect(available.base).not.toContain("sniper");
    expect(available.tails).toEqual(["blade","hook"]);
  });

  it("开发者清单不改变下一次常规试用", () => {
    const save = defaultSave();
    const full = rangeAccess(save,true);
    expect(full.base).toEqual(BASE_WEAPON_IDS);
    expect(full.supers).toEqual(EVOS.map(e => e.to));
    expect(full.tails).toEqual(TAIL_IDS);
    expect(save).toEqual(defaultSave());
    expect(rangeAccess(save,false).weapons).toHaveLength(5);
  });
});
