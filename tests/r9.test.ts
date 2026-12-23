import { describe, expect, it } from "vitest";
import { EVENT_RULES, EVENTS } from "../src/config/r4";
import { COMBO } from "../src/config/r8";
import { WEAPONS, weaponSchool } from "../src/config/weapons";
import { adjacencyScore, applyFormationPreset, pairKey, pickTwoRoutes } from "../src/gameplay/r4";
import { bumpCombo, comboGoldMul, createComboState, tickCombo } from "../src/gameplay/r8";
import {
  abandonButtonLabel,
  applyEmpSurviveHeal,
  clickAbandon,
  comboGoldBonusPct,
  comboGoldLabel,
  createAbandonConfirm,
  newlyReadySkills,
  settleBuildSummary,
  skillReadyFlags,
  tickAbandonConfirm,
} from "../src/gameplay/r9";
import { resolveHotkey } from "../src/gameplay/r7";
import { snakeBalanceReport } from "../src/gameplay/r6";
import { mulberry32 } from "../src/gameplay/r8";

describe("R9 战区权重、Combo 经济、电磁风暴与五系配对", () => {
  it("低血或瘫痪时二选一保底维修区，满血健康时跳过维修区，抽样 200 次不重复", () => {
    for (let i = 0; i < 200; i++) {
      const rng = mulberry32(9000 + i * 17);
      const low = pickTwoRoutes(rng, { hpRatio: 0.42, hasParalyzed: false });
      expect(low[0]).not.toBe(low[1]);
      expect(low.includes("repair_zone")).toBe(true);
    }
    for (let i = 0; i < 200; i++) {
      const rng = mulberry32(12000 + i * 13);
      const para = pickTwoRoutes(rng, { hpRatio: 0.95, hasParalyzed: true });
      expect(para[0]).not.toBe(para[1]);
      expect(para.includes("repair_zone")).toBe(true);
    }
    for (let i = 0; i < 200; i++) {
      const rng = mulberry32(15000 + i * 19);
      const healthy = pickTwoRoutes(rng, { hpRatio: 0.96, hasParalyzed: false });
      expect(healthy[0]).not.toBe(healthy[1]);
      expect(healthy.includes("repair_zone")).toBe(false);
      expect(healthy.every((id) => id === "elite_zone" || id === "black_market_zone" || id === "rift_zone")).toBe(true);
    }
    const compat = pickTwoRoutes(() => 0.2);
    expect(compat[0]).not.toBe(compat[1]);
  });

  it("Combo 0/9/10/25/50 金币倍率与断连重置", () => {
    expect(comboGoldMul(0)).toBe(1);
    expect(comboGoldMul(9)).toBe(1);
    expect(comboGoldMul(10)).toBeCloseTo(1.05);
    expect(comboGoldMul(25)).toBeCloseTo(1.1);
    expect(comboGoldMul(50)).toBeCloseTo(1.15);
    expect(comboGoldBonusPct(0)).toBe(0);
    expect(comboGoldBonusPct(9)).toBe(0);
    expect(comboGoldLabel(10)).toBe("+5% 金币");
    expect(comboGoldLabel(25)).toBe("+10% 金币");
    expect(comboGoldLabel(50)).toBe("+15% 金币");
    let s = createComboState();
    s = bumpCombo(s, 10);
    expect(comboGoldMul(s.n)).toBeCloseTo(1.05);
    s = tickCombo(s, COMBO.window + 0.01);
    expect(s.n).toBe(0);
    expect(comboGoldMul(s.n)).toBe(1);
    expect(snakeBalanceReport().ratio).toBeLessThanOrEqual(1.25);
  });

  it("电磁风暴存活奖励 65 金并全蛇恢复 15% 生命", () => {
    expect(EVENT_RULES.empGold).toBe(65);
    expect(EVENT_RULES.empHeal).toBe(0.15);
    expect(EVENTS.emp_storm.desc).toContain("65");
    expect(EVENTS.emp_storm.desc).toContain("15%");
    const segs = [
      { hp: 50, maxHp: 100 },
      { hp: 20, maxHp: 80 },
    ];
    applyEmpSurviveHeal(segs, EVENT_RULES.empHeal);
    expect(segs[0].hp).toBeCloseTo(65);
    expect(segs[1].hp).toBeCloseTo(32);
    segs[0].hp = 95;
    applyEmpSurviveHeal(segs, EVENT_RULES.empHeal);
    expect(segs[0].hp).toBe(100);
  });

  it("霰弹/回旋镖/震荡波按新 5 系 school 配对，均衡推进提升邻接共鸣", () => {
    expect(WEAPONS.shotgun.school).toBe("kinetic");
    expect(WEAPONS.boomerang.school).toBe("pierce");
    expect(WEAPONS.shockwave.school).toBe("blast");
    expect(weaponSchool("shotgun")).toBe("kinetic");
    expect(pairKey("shotgun", "plasma")).toBe("school");
    expect(pairKey("boomerang", "laser")).toBe("school");
    expect(pairKey("shockwave", "missile")).toBe("school");
    expect(pairKey("shotgun", "boomerang")).toBe("");
    const raw = [
      { kind: "head" as const, weaponId: null },
      { kind: "weapon" as const, weaponId: "shotgun" as const },
      { kind: "weapon" as const, weaponId: "laser" as const },
      { kind: "weapon" as const, weaponId: "boomerang" as const },
      { kind: "weapon" as const, weaponId: "missile" as const },
      { kind: "weapon" as const, weaponId: "shockwave" as const },
      { kind: "weapon" as const, weaponId: "plasma" as const },
    ];
    const balanced = applyFormationPreset(raw, "balanced");
    expect(adjacencyScore(balanced)).toBeGreaterThan(adjacencyScore(raw));
    const ids = balanced.map((s) => s.weaponId);
    const paired = (a: string, b: string) => {
      const i = ids.indexOf(a as typeof ids[number]);
      const j = ids.indexOf(b as typeof ids[number]);
      return Math.abs(i - j) === 1;
    };
    expect(paired("shotgun", "plasma")).toBe(true);
    expect(paired("boomerang", "laser")).toBe(true);
    expect(paired("shockwave", "missile")).toBe(true);
  });

  it("暂停放弃二次确认 3 秒复位，结算 Enter 同蛇再来一局", () => {
    expect(abandonButtonLabel(false)).toBe("放弃本局返回机库");
    expect(abandonButtonLabel(true)).toBe("再次点击确认放弃本局");
    let st = createAbandonConfirm();
    const first = clickAbandon(st);
    expect(first.abandon).toBe(false);
    expect(first.state.armed).toBe(true);
    const second = clickAbandon(first.state);
    expect(second.abandon).toBe(true);
    st = tickAbandonConfirm(first.state, 3.01);
    expect(st.armed).toBe(false);
    expect(resolveHotkey("settle", "Enter")).toEqual({ type: "settleRetry" });
    expect(resolveHotkey("settle", "Escape")).toEqual({ type: "closeModal" });
  });

  it("技能就绪沿只在冷却结束瞬间触发，结算构筑速览含蛇、羁绊、芯片与 Combo", () => {
    const prev = skillReadyFlags({ qCd: 0.2, eCd: 0, ult: 80, energy: 90, energyMax: 100, dashLocked: false });
    const next = skillReadyFlags({ qCd: 0, eCd: 0, ult: 100, energy: 100, energyMax: 100, dashLocked: false });
    expect(newlyReadySkills(prev, next).sort()).toEqual(["dash", "q", "ult"]);
    const summary = settleBuildSummary({
      char: "neon",
      weaponIds: [null, "blaster", "plasma"],
      chips: ["ram_breaker"],
      maxCombo: 28,
      partsBroken: 4,
    });
    expect(summary.snakeName).toBe("霓虹零号机");
    expect(summary.bonds.some((b) => b.label.includes("动能"))).toBe(true);
    expect(summary.chipCount).toBe(1);
    expect(summary.maxCombo).toBe(28);
    expect(summary.partsBroken).toBe(4);
  });
});
