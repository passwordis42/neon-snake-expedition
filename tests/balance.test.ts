import { describe, expect, it } from "vitest";
import { baseWeaponSpread, evoWeaponSpread, goldAtBossGates, shopPrice, simulateCampaign } from "../src/gameplay/balance";

describe("1-20 波平衡压测", () => {
  it("14 把基础武器 DPS 极差不超过 1.8 倍", () => {
    const spread = baseWeaponSpread();
    expect(spread.ratio).toBeLessThanOrEqual(1.8);
  });

  it("7 把究极武器 DPS 极差不超过 1.7 倍", () => {
    const spread = evoWeaponSpread();
    expect(spread.ratio).toBeLessThanOrEqual(1.7);
  });

  it("常规波击杀时间健康，前期不暴毙、中后期不严重刮痧", () => {
    const waves = simulateCampaign();
    for (const w of waves) {
      if (w.boss) {
        expect(w.ttk).toBeLessThan(w.duration * 1.85);
        continue;
      }
      expect(w.ttk).toBeGreaterThan(3.5);
      if (w.wave <= 3) expect(w.ttk).toBeLessThan(14);
      if (w.wave >= 12 && w.wave <= 18) expect(w.ttk).toBeLessThan(24);
    }
  });

  it("苹果回复覆盖单波预期战损，Boss 节点金币足够成型", () => {
    const waves = simulateCampaign();
    for (const w of waves) {
      expect(w.heal).toBeGreaterThan(w.expectedLoss * 0.55);
    }
    const gold = goldAtBossGates();
    expect(gold[5]).toBeGreaterThan(shopPrice(4) * 2);
    expect(gold[10]).toBeGreaterThan(shopPrice(9) * 3);
    expect(gold[15]).toBeGreaterThan(shopPrice(14) * 3);
    expect(gold[20]).toBeGreaterThan(shopPrice(19) * 3);
  });
});
