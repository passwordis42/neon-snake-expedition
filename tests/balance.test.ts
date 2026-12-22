import { describe, expect, it } from "vitest";
import { baseWeaponSpread, evoWeaponSpread, endlessCapsHold, goldAtBossGates, shopPrice, simulateCampaign, simulateEndlessWave, simulateHeatCurve } from "../src/gameplay/balance";
import { adjacencyScore, applyFormationPreset, createEvent, heatMods, pickTwoRoutes, repairCostOf, routeExpectedGold, tickEmpStorm, tickOrbitalDrop } from "../src/gameplay/r4";
import { schoolBond } from "../src/config/weapons";
import { bountyHpMulFor, dualAffixAllowed, endlessHpMul, scaleDmgR5, scaleHpR5 } from "../src/gameplay/r5";
import { ENDLESS_SCALE, HEAT_FAIR, PERF_CAPS } from "../src/config/r5";
import { EVENT_RULES } from "../src/config/r4";
import { SNAKE_IDS } from "../src/config/snakes";
import { simulateSnakeCampaign, snakeBalanceReport } from "../src/gameplay/r6";
import { FUSION } from "../src/config/segments";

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
    expect(heatMods(3).appleHeal).toBe(0.85);
    expect(heatMods(3).appleInterval).toBe(1.15);
    for (const row of h10) expect(row.appleCover).toBeGreaterThanOrEqual(0.45);
  });

  it("Wave 21-35 无尽缩放遵守策划公式与 60fps 硬上限", () => {
    expect(endlessHpMul(19)).toBe(1);
    const w21 = simulateEndlessWave(21);
    expect(w21.k).toBe(1);
    expect(w21.hpMul).toBeCloseTo((1 + 0.16 * 1) * Math.pow(1.045, 1), 8);
    const w35 = simulateEndlessWave(35);
    expect(w35.hpMul).toBeCloseTo((1 + 0.16 * 15) * Math.pow(1.045, 15), 8);
    expect(scaleHpR5(20)).toBeCloseTo(scaleHpR5(19) * w21.hpMul, 6);
    for (let w = 21; w <= 35; w++) {
      const s = simulateEndlessWave(w);
      expect(s.spdMul).toBeLessThanOrEqual(ENDLESS_SCALE.spdCap);
      expect(s.shotMul).toBeLessThanOrEqual(ENDLESS_SCALE.shotCap);
      expect(s.dmgMul).toBeLessThanOrEqual(ENDLESS_SCALE.dmgCap);
    }
    expect(scaleDmgR5(80)).toBeLessThanOrEqual(3.5);
    expect(PERF_CAPS.enemies).toBe(65);
    expect(PERF_CAPS.enemyBullets).toBe(220);
    expect(PERF_CAPS.particles).toBe(180);
    expect(endlessCapsHold(21, 35)).toBe(true);
  });

  it("Heat 6-10 收益递进且公平护栏生效", () => {
    const h6 = simulateHeatCurve(6);
    const h10 = simulateHeatCurve(10);
    expect(h10[10].ttk).toBeGreaterThan(h6[10].ttk);
    expect(heatMods(6).hazardFreq).toBe(1.35);
    expect(heatMods(8).shopCost).toBe(1.35);
    expect(repairCostOf(100, 8)).toBe(Math.max(8, Math.round(100 * 0.35 * 1.2)));
    expect(repairCostOf(100, 8)).toBeLessThan(repairCostOf(100, 0) * 1.21);
    expect(HEAT_FAIR.heat7DualEliteCap).toBe(3);
    expect(dualAffixAllowed("charger", "elite_frenzy", "elite_gravity", 7, 0)).toBe(false);
    expect(dualAffixAllowed("charger", "elite_frenzy", "elite_gravity", 7, 3)).toBe(false);
    expect(dualAffixAllowed("grunt", "elite_frenzy", "elite_split", 7, 3)).toBe(false);
    expect(dualAffixAllowed("grunt", "elite_frenzy", "elite_split", 7, 2)).toBe(true);
    expect(HEAT_FAIR.heat9ClearRadius).toBe(220);
    expect(HEAT_FAIR.heat9Warn).toBe(1);
    expect(bountyHpMulFor(0)).toBe(3.2);
    expect(bountyHpMulFor(3)).toBe(3.2);
    expect(bountyHpMulFor(4)).toBe(4.5);
    expect(EVENT_RULES.bountyHpMul).toBe(4.5);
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

  it("5 条机甲蛇前 1-3 波、6-12 波与 20 波终局强度极差不超过 1.25 倍", () => {
    expect(FUSION.normalThreshold).toBe(9);
    const report = snakeBalanceReport();
    for (const id of SNAKE_IDS) {
      const waves = simulateSnakeCampaign(id);
      for (const w of waves.slice(0, 3)) expect(w.ttk).toBeLessThan(14);
      const mid = waves.slice(5, 12);
      expect(mid.every((w) => w.gold > 0)).toBe(true);
      expect(waves[6].fused).toBe(true);
    }
    const golds = SNAKE_IDS.map((id) => simulateSnakeCampaign(id).slice(5, 12).reduce((a, w) => a + w.gold, 0));
    expect(Math.max(...golds) / Math.min(...golds)).toBeLessThanOrEqual(1.35);
    expect(report.ratio).toBeLessThanOrEqual(1.25);
  });
});
