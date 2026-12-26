import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, isAirborne } from "../src/config/weapons";
import { BRANCHES, BRANCH_SHORT, branchHudLabel, branchShortName, branchesFor } from "../src/config/branches";
import { applyBranches, branchedCooldown, branchedDamage, needsBranch } from "../src/gameplay/branches";

describe("武器特化分支", () => {
  it("原有 14 种地面武器均保留 Lv3 与 Lv5 双选项", () => {
    const ground = BASE_WEAPON_IDS.filter(id => !isAirborne(id));
    expect(ground).toHaveLength(14);
    for (const id of ground) {
      expect(branchesFor(id, 3)).toHaveLength(2);
      expect(branchesFor(id, 5)).toHaveLength(2);
    }
    expect(BRANCHES).toHaveLength(56);
  });

  it("脉冲枪穿透与分裂分支数值生效", () => {
    const pierce = applyBranches("blaster_pierce");
    expect(pierce.pierce).toBe(2);
    const split = applyBranches("blaster_split");
    expect(split.split).toBe(2);
  });

  it("射程与暴击分支数值生效", () => {
    expect(applyBranches(undefined, "blaster_range").rangeMul).toBeCloseTo(1.35, 5);
    const crit = applyBranches(undefined, "blaster_crit");
    expect(crit.critRate).toBeCloseTo(0.2, 5);
    expect(crit.critDmg).toBeCloseTo(0.5, 5);
  });

  it("冷却与伤害分支会改写最终数值", () => {
    expect(branchedCooldown("shotgun", 5, undefined, "shotgun_rapid")).toBeCloseTo(branchedCooldown("shotgun", 5) / 1.125, 5);
    expect(branchedDamage("shotgun", 5, undefined, "shotgun_power")).toBeCloseTo(branchedDamage("shotgun", 5) * 1.35, 5);
  });

  it("范围与减速分支可叠加记录", () => {
    const mods = applyBranches("frost_slow", "frost_range");
    expect(mods.slow).toBeGreaterThan(0);
    expect(mods.rangeMul).toBeCloseTo(1.35, 5);
  });

  it("升级跨过 3 或 5 且尚未选择时需要弹窗", () => {
    expect(needsBranch(2, 3, 3)).toBe(true);
    expect(needsBranch(2, 3, 3, "blaster_pierce")).toBe(false);
    expect(needsBranch(4, 5, 5)).toBe(true);
    expect(needsBranch(3, 4, 5)).toBe(false);
  });

  it("底栏分支角标使用中文简称，不截取内部 ID", () => {
    expect(BRANCHES.every((b) => BRANCH_SHORT[b.id] && /^[\u4e00-\u9fff]{2}$/.test(BRANCH_SHORT[b.id]))).toBe(true);
    expect(branchShortName("blaster_pierce")).toBe("穿甲");
    expect(branchHudLabel("blaster_pierce")).toBe("穿甲");
    expect(branchHudLabel("blaster_pierce", "blaster_range")).toBe("远距");
    expect(branchShortName("blaster_pierce")).not.toBe("ce");
    expect(branchHudLabel("blaster_pierce")).not.toMatch(/[A-Za-z0-9_]/);
  });
});
