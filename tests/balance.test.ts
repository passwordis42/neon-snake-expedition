import { describe, expect, it } from "vitest";
import { baseWeaponSpread, evoWeaponSpread, goldAtBossGates, shopPrice, simulateCampaign, simulateHeatCurve } from "../src/gameplay/balance";
import { adjacencyScore, applyFormationPreset, createEvent, heatMods, pickTwoRoutes, routeExpectedGold, tickEmpStorm, tickOrbitalDrop } from "../src/gameplay/r4";
import { schoolBond } from "../src/config/weapons";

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

  it("Heat 0 / 5 / 10 曲线递进且高压仍可推进", () => {
    const h0 = simulateHeatCurve(0);
    const h5 = simulateHeatCurve(5);
    const h10 = simulateHeatCurve(10);
    expect(heatMods(0).enemyHp).toBe(1);
    expect(heatMods(5).enemyHp).toBe(1.3);
    expect(heatMods(10).enemyDmg).toBe(1.2);
    expect(h5[8].ttk).toBeGreaterThan(h0[8].ttk);
    expect(h10[8].ttk).toBeGreaterThan(h5[8].ttk);
    expect(h10[4].ttk).toBeLessThan(90);
    expect(schoolBond(2).tier).toBe(2);
  });

  it("均衡推进比随机阵型触发更高邻接共鸣", () => {
    const raw = [
      { kind: "head" as const, weaponId: null },
      { kind: "weapon" as const, weaponId: "frost" as const },
      { kind: "weapon" as const, weaponId: "sniper" as const },
      { kind: "heavy" as const, weaponId: null },
      { kind: "weapon" as const, weaponId: "tesla" as const },
      { kind: "weapon" as const, weaponId: "flamer" as const },
      { kind: "weapon" as const, weaponId: "poison" as const },
    ];
    const balanced = applyFormationPreset(raw, "balanced");
    const shuffled = [raw[0], raw[2], raw[3], raw[5], raw[1], raw[6], raw[4]];
    expect(adjacencyScore(balanced)).toBeGreaterThan(adjacencyScore(shuffled));
    expect(applyFormationPreset(raw, "vanguard")[1].weaponId).toBeTruthy();
    expect(applyFormationPreset(raw, "sniper").some((s) => s.kind === "heavy")).toBe(true);
  });

  it("4 类战区路线收益期望可区分，5 类突发事件状态机可推进", () => {
    const [a, b] = pickTwoRoutes(() => 0.2);
    expect(a).not.toBe(b);
    expect(routeExpectedGold("elite_zone", 40)).toBeGreaterThan(routeExpectedGold("repair_zone", 40));
    const drop = tickOrbitalDrop(createEvent("orbital_drop", 100, 100, 26), 100, 100, 4);
    expect(drop.done).toBe(true);
    const emp = tickEmpStorm(createEvent("emp_storm", 0, 0), 40, 40, 18);
    expect(emp.ev.done).toBe(true);
    expect(createEvent("energy_surge", 0, 0).max).toBe(12);
    expect(createEvent("bounty_hunter", 0, 0).max).toBe(25);
    expect(createEvent("medic_convoy", 0, 0).max).toBe(20);
  });
});
