import { describe, expect, it } from "vitest";
import { baseWeaponSpread, evoWeaponSpread, endlessCapsHold, goldAtBossGates, shopPrice, simulateCampaign, simulateEndlessWave, simulateHeatCurve } from "../src/gameplay/balance";
import { adjacencyScore, applyFormationPreset, createEvent, heatMods, repairCostOf, routeExpectedGold, tickEmpStorm, tickOrbitalDrop } from "../src/gameplay/r4";
import { schoolBond } from "../src/config/weapons";
import { bountyHpMulFor, dualAffixAllowed, endlessHpMul, scaleDmgR5, scaleHpR5 } from "../src/gameplay/r5";
import { ENDLESS_SCALE, HEAT_FAIR, PERF_CAPS } from "../src/config/r5";
import { EVENT_RULES } from "../src/config/r4";
import { SNAKE_IDS } from "../src/config/snakes";
import { simulateSnakeCampaign, snakeBalanceReport } from "../src/gameplay/r6";
import { FUSION } from "../src/config/segments";
import { BOSSES, isBossWave, waveDuration } from "../src/config/campaign";
import { eliteChance } from "../src/config/r3";
import {
  campaignDmgScale,
  campaignHpScale,
  campaignShotIntervalMul,
  campaignSpdMul,
  campaignSpawnRate,
  enemyShotInterval,
} from "../src/gameplay/r5";

const DESIGN_CURVE = [
  { wave: 1, spawn: 0.8, count: 30, hp: 1.0, dmg: 1.0, spd: 1.0, shot: 1.0, elite: 0 },
  { wave: 2, spawn: 0.95, count: 40, hp: 1.2705, dmg: 1.0918, spd: 1.03, shot: 0.95, elite: 0 },
  { wave: 3, spawn: 1.1, count: 51, hp: 1.584, dmg: 1.1872, spd: 1.03, shot: 0.95, elite: 0.125 },
  { wave: 4, spawn: 1.3, count: 65, hp: 1.9435, dmg: 1.2862, spd: 1.03, shot: 0.95, elite: 0.14 },
  { wave: 5, spawn: 0.45, count: 24, hp: 2.352, dmg: 1.3888, spd: 1.03, shot: 0.95, elite: 0.155 },
  { wave: 6, spawn: 1.35, count: 53, hp: 2.7675, dmg: 1.4898, spd: 1.06, shot: 0.9, elite: 0.21 },
  { wave: 7, spawn: 1.5, count: 65, hp: 3.2256, dmg: 1.59392, spd: 1.06, shot: 0.9, elite: 0.225 },
  { wave: 8, spawn: 1.65, count: 78, hp: 3.7281, dmg: 1.70116, spd: 1.06, shot: 0.9, elite: 0.24 },
  { wave: 9, spawn: 1.8, count: 92, hp: 4.2768, dmg: 1.81152, spd: 1.06, shot: 0.9, elite: 0.255 },
  { wave: 10, spawn: 0.65, count: 36, hp: 4.8735, dmg: 1.925, spd: 1.06, shot: 0.9, elite: 0.27 },
  { wave: 11, spawn: 1.9, count: 76, hp: 5.48, dmg: 2.032, spd: 1.09, shot: 0.86, elite: 0.305 },
  { wave: 12, spawn: 2, count: 88, hp: 6.1299, dmg: 2.1414, spd: 1.09, shot: 0.86, elite: 0.32 },
  { wave: 13, spawn: 2.15, count: 103, hp: 6.8244, dmg: 2.2532, spd: 1.09, shot: 0.86, elite: 0.335 },
  { wave: 14, spawn: 2.3, count: 120, hp: 7.5647, dmg: 2.3674, spd: 1.09, shot: 0.86, elite: 0.34 },
  { wave: 15, spawn: 0.85, count: 47, hp: 8.352, dmg: 2.484, spd: 1.09, shot: 0.86, elite: 0.34 },
  { wave: 16, spawn: 2.4, count: 98, hp: 9.1875, dmg: 2.603, spd: 1.12, shot: 0.82, elite: 0.36 },
  { wave: 17, spawn: 2.55, count: 115, hp: 10.0724, dmg: 2.7244, spd: 1.12, shot: 0.82, elite: 0.36 },
  { wave: 18, spawn: 2.7, count: 132, hp: 11.0079, dmg: 2.8482, spd: 1.12, shot: 0.82, elite: 0.36 },
  { wave: 19, spawn: 2.85, count: 151, hp: 11.9952, dmg: 2.9744, spd: 1.12, shot: 0.82, elite: 0.36 },
  { wave: 20, spawn: 1, count: 55, hp: 13.0355, dmg: 3.103, spd: 1.12, shot: 0.82, elite: 0.36 },
] as const;

describe("1-20 波平衡压测", () => {
  it("14 把基础武器 DPS 极差不超过 1.8 倍", () => {
    const spread = baseWeaponSpread();
    expect(spread.ratio).toBeLessThanOrEqual(1.8);
  });

  it("持续开火的终极武器预估 DPS 极差不超过 1.7 倍，御刃天枢按贴敌完整连斩单测", () => {
    const spread = evoWeaponSpread();
    // 天枢需飞抵并接触目标，贴敌时的连斩峰值单列，防止用飞行时间压低武器面板。
    const { valkyrie, ...others } = spread.values;
    const cycle = Object.values(others);
    expect(Math.max(...cycle) / Math.min(...cycle)).toBeLessThanOrEqual(1.7);
    expect(valkyrie).toBeGreaterThan(800);
    expect(valkyrie).toBeLessThan(1000);
  });

  it("常规波击杀时间健康，前期不暴毙、中后期不严重刮痧", () => {
    const waves = simulateCampaign();
    for (const w of waves) {
      if (w.boss) {
        expect(w.ttk).toBeLessThan(w.duration * 2.2);
        continue;
      }
      expect(w.ttk).toBeGreaterThan(3.5);
      if (w.wave <= 3) expect(w.ttk).toBeLessThan(14);
      if (w.wave >= 12 && w.wave <= 18) expect(w.ttk).toBeLessThan(48);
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
    expect(h10[4].ttk).toBeLessThan(110);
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
    expect(routeExpectedGold("rift_zone", 40)).toBeGreaterThan(routeExpectedGold("black_market_zone", 40));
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

describe("逐波难度曲线定稿", () => {
  it("1-1 教学关的基础数值与射击冷却符合新版节奏", () => {
    expect(campaignSpawnRate(0)).toBeCloseTo(0.8, 8);
    expect(scaleHpR5(0)).toBeCloseTo(1, 8);
    expect(scaleDmgR5(0)).toBeCloseTo(1, 8);
    expect(campaignSpdMul(0)).toBe(1);
    expect(campaignShotIntervalMul(0)).toBe(1);
    expect(enemyShotInterval("shooter", 0)).toBeCloseTo(2.6, 8);
    expect(enemyShotInterval("sniperE", 0)).toBeCloseTo(3.4, 8);
    expect(eliteChance(0)).toBe(0);
    expect(eliteChance(1)).toBe(0);
    expect(campaignHpScale(0)).toBe(1);
    expect(campaignDmgScale(0)).toBe(1);
  });

  it("1-1 到 4-5 逐波血量、伤害、刷怪速率和精英比例对齐策划表", () => {
    for (const row of DESIGN_CURVE) {
      const idx = row.wave - 1;
      const spawn = campaignSpawnRate(idx);
      const hp = scaleHpR5(idx);
      const dmg = scaleDmgR5(idx);
      const elite = eliteChance(idx);
      const spawned = spawn * waveDuration(idx);
      expect(spawn, `wave ${row.wave} spawn`).toBeCloseTo(row.spawn, 2);
      expect(hp, `wave ${row.wave} hp`).toBeCloseTo(row.hp, 2);
      expect(dmg, `wave ${row.wave} dmg`).toBeCloseTo(row.dmg, 2);
      expect(campaignSpdMul(idx), `wave ${row.wave} spd`).toBeCloseTo(row.spd, 5);
      expect(campaignShotIntervalMul(idx), `wave ${row.wave} shot`).toBeCloseTo(row.shot, 5);
      expect(elite, `wave ${row.wave} elite`).toBeCloseTo(row.elite, 5);
      expect(Math.abs(Math.round(spawned) - row.count), `wave ${row.wave} count ${spawned}`).toBeLessThanOrEqual(1);
      expect(isBossWave(idx)).toBe(row.wave % 5 === 0);
    }
    expect(enemyShotInterval("shooter", 1)).toBeCloseTo(2.6 * 0.95, 8);
    expect(enemyShotInterval("sniperE", 19)).toBeCloseTo(3.4 * 0.82, 8);
  });

  it("四大首领血量等于 3500 / 9720 / 21750 / 40300", () => {
    expect(BOSSES[0].hp).toBe(3500);
    expect(BOSSES[1].hp).toBe(9720);
    expect(BOSSES[2].hp).toBe(21750);
    expect(BOSSES[3].hp).toBe(40300);
    expect(BOSSES[0].hp).toBe(Math.round(2800 * 1.25));
    expect(BOSSES[1].hp).toBe(Math.round(7200 * 1.35));
    expect(BOSSES[2].hp).toBe(Math.round(15000 * 1.45));
    expect(BOSSES[3].hp).toBe(Math.round(26000 * 1.55));
  });

  it("Heat 5 血量 ×1.3 与 Heat 4 精英 +0.10 仍叠在新曲线上", () => {
    expect(heatMods(5).enemyHp).toBe(1.3);
    expect(heatMods(4).eliteRateAdd).toBe(0.1);
    const wave = 10;
    expect(scaleHpR5(wave) * heatMods(5).enemyHp).toBeCloseTo(scaleHpR5(wave) * 1.3, 8);
    expect(eliteChance(wave, 4)).toBeCloseTo(eliteChance(wave, 0) + 0.1, 8);
    expect(eliteChance(1, 4)).toBeGreaterThan(0);
    expect(eliteChance(1, 0)).toBe(0);
    expect(heatMods(0).enemyHp).toBe(1);
    expect(heatMods(5).enemyHp).toBe(1.3);
  });

  it("无尽第 1 波基数等于新的 4-5，第 1/5/10/15/20 波血量倍率吻合参考值", () => {
    expect(scaleHpR5(20)).toBeCloseTo(scaleHpR5(19) * endlessHpMul(20), 8);
    expect(scaleDmgR5(20)).toBeCloseTo(Math.min(3.5, scaleDmgR5(19) * 1.07), 8);
    const refs = [
      { endlessWave: 1, hp: 15.8 },
      { endlessWave: 5, hp: 29.2 },
      { endlessWave: 10, hp: 52.6 },
      { endlessWave: 15, hp: 85.8 },
      { endlessWave: 20, hp: 132 },
    ];
    for (const row of refs) {
      const idx = 19 + row.endlessWave;
      expect(scaleHpR5(idx), `endless ${row.endlessWave}`).toBeCloseTo(row.hp, 1);
    }
    expect(ENDLESS_SCALE.spdCap).toBe(1.45);
    expect(ENDLESS_SCALE.shotCap).toBe(1.45);
    expect(PERF_CAPS.enemies).toBe(65);
  });
});
