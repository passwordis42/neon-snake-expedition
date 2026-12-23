import { describe, expect, it } from "vitest";
import { HITSTOP, WEAPON_FEEL, feelOf, requestHitstop } from "../src/config/juice";
import { WEAPONS, type WeaponId } from "../src/config/weapons";

describe("武器手感", () => {
  it("每把武器都有独立配置，且没有两把手感完全相同", () => {
    const ids = Object.keys(WEAPONS) as WeaponId[];
    expect(Object.keys(WEAPON_FEEL).sort()).toEqual([...ids].sort());
    const sigs = ids.map((id) => {
      const f = WEAPON_FEEL[id];
      return [f.impact, f.muzzle, f.knock, f.hitstop, f.kick].join("|");
    });
    expect(new Set(sigs).size).toBe(ids.length);
  });

  it("每秒开火 5 次以上的武器不触发顿帧", () => {
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const cd = WEAPONS[id].cd;
      if (cd > 0 && cd < 0.2) expect(WEAPON_FEEL[id].hitstop).toBe(0);
    }
  });

  it("重武器击退大于轻武器，未知来源走默认手感", () => {
    expect(WEAPON_FEEL.sniper.knock).toBeGreaterThan(WEAPON_FEEL.blaster.knock * 3);
    expect(feelOf(undefined)).toBe(feelOf("unknown"));
  });

  it("顿帧受间隔限制：连续普通命中不会叠成卡顿，击杀级可以打断", () => {
    let c = { left: 0, gate: 0 };
    c = requestHitstop(c, 0.045);
    expect(c.left).toBeCloseTo(0.045);
    const spent = { left: 0, gate: HITSTOP.gap };
    expect(requestHitstop(spent, 0.045)).toBe(spent);
    expect(requestHitstop(spent, HITSTOP.eliteKill).left).toBeCloseTo(HITSTOP.eliteKill);
    expect(requestHitstop(spent, 5, true).left).toBe(HITSTOP.max);
  });
});
