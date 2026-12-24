import { describe, expect, it } from "vitest";
import { chooseDrop } from "../src/gameplay/chipKit";
import type { ChipId } from "../src/config/chips";
import { branchesFor } from "../src/config/branches";
import { COMBO, PART_BREAK } from "../src/config/r8";
import {
  bossPartVulnMul,
  bumpCombo,
  comboGoldMul,
  comboMagnetMul,
  createComboState,
  grantChapterFreeRefresh,
  isChapterFirstShop,
  mulberry32,
  rollLevelDraft,
  shopRerollCost,
  shopRerollLabel,
  tickCombo,
  uniqueDraftIds,
} from "../src/gameplay/r8";

describe("R8 抽卡去重、连击、破甲与章节首刷", () => {
  it("升级三选一 1000 次蒙特卡洛卡片 id 严格唯一", () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const rng = mulberry32(seed * 9973);
      const cards = rollLevelDraft({
        n: 3,
        segs: [
          { id: 1, weaponId: null, weaponLv: 1 },
          { id: 2, weaponId: "shotgun", weaponLv: 1 },
          { id: 3, weaponId: "blaster", weaponLv: 2 },
        ],
        rng,
      });
      const ids = cards.map((c) => c.key);
      expect(cards).toHaveLength(3);
      expect(new Set(ids).size).toBe(ids.length);
      expect(uniqueDraftIds(cards)).toBe(true);
      const weapons = cards.map((c) => c.weaponId);
      expect(new Set(weapons).size).toBe(2);
    }
  });

  it("芯片与分支候选同样保持唯一", () => {
    for (let i = 0; i < 80; i++) {
      const rng = mulberry32(1000 + i);
      const chips: ChipId[] = [];
      for (let j = 0; j < 3; j++) chips.push(chooseDrop({chips:["ram_breaker"], segs:[]}, chips, false, rng).id);
      expect(chips).not.toContain("ram_breaker");
      expect(new Set(chips).size).toBe(chips.length);
    }
    const branches = branchesFor("shotgun", 3);
    expect(new Set(branches.map((b) => b.id)).size).toBe(branches.length);
  });

  it("Combo 3.5 秒窗口内叠加，超时清零，满 10 层磁吸 15%，金币按 10/25/50 档结算", () => {
    let s = createComboState();
    s = bumpCombo(s, 1);
    s = bumpCombo(s, 2);
    expect(s.n).toBe(3);
    expect(s.t).toBe(COMBO.window);
    s = tickCombo(s, 3.4);
    expect(s.n).toBe(3);
    s = tickCombo(s, 0.2);
    expect(s.n).toBe(0);
    expect(comboMagnetMul(9)).toBe(1);
    expect(comboMagnetMul(10)).toBeCloseTo(1.15);
    expect(comboGoldMul(9)).toBe(1);
    expect(comboGoldMul(10)).toBeCloseTo(1.05);
    expect(comboGoldMul(25)).toBeCloseTo(1.1);
    expect(comboGoldMul(50)).toBeCloseTo(1.15);
  });

  it("Boss 部位破甲后易伤倍率为 1.25", () => {
    expect(bossPartVulnMul(false)).toBe(1);
    expect(bossPartVulnMul(true)).toBe(PART_BREAK.vulnMul);
    expect(PART_BREAK.hitstop).toBe(0.05);
    expect(PART_BREAK.banner).toContain("易伤 +25%");
  });

  it("新章节首个补给站赠送 1 次免费刷新，用完后恢复递增价", () => {
    expect(isChapterFirstShop(5)).toBe(true);
    expect(isChapterFirstShop(10)).toBe(true);
    expect(isChapterFirstShop(15)).toBe(true);
    expect(isChapterFirstShop(4)).toBe(false);
    const first = grantChapterFreeRefresh(5, 0, -1);
    expect(first.free).toBe(1);
    expect(first.grantedWave).toBe(5);
    const again = grantChapterFreeRefresh(5, 0, 5);
    expect(again.free).toBe(0);
    const next = grantChapterFreeRefresh(10, 0, 5);
    expect(next.free).toBe(1);
    expect(shopRerollLabel(1, false, 15)).toBe("免费刷新 (1)");
    expect(shopRerollCost(0, 0)).toBe(15);
    expect(shopRerollCost(0, 1)).toBe(20);
    expect(shopRerollCost(0, 2)).toBe(25);
  });
});
