import { describe, expect, it } from "vitest";
import { RAM } from "../src/config/movement";
import { KNOCK, addKnock, decayKnock, knockResist, ramDamage, ramEnergyCost, ramResultText } from "../src/gameplay/ram";
import { parseV3 } from "../src/save/migrate";

describe("冲刺撞击", () => {
  it("伤害随波次、强化、协议与每日词条增长", () => {
    const base = { wave: 0, dmgMul: 1, perk: 0, protocolAdd: 0, dailyMul: 1, chips: [] };
    expect(ramDamage({ ...base, wave: 10 })).toBe(RAM.baseDamage + RAM.damagePerWave * 10);
    expect(ramDamage({ ...base, perk: 2 })).toBeCloseTo(RAM.baseDamage * 2.2, 5);
    expect(ramDamage({ ...base, protocolAdd: 0.6, dailyMul: 1.6 })).toBeCloseTo(RAM.baseDamage * 1.6 * 1.6, 5);
  });

  it("重型目标更费能量，也更推不动，首领完全不吃击退", () => {
    expect(ramEnergyCost(true, [])).toBeGreaterThan(ramEnergyCost(false, []));
    const of = (type: string, elite = false, boss = false) => knockResist({ type, elite, boss });
    expect(of("tank")).toBeLessThan(of("grunt"));
    expect(of("grunt", true)).toBeLessThan(of("grunt"));
    expect(of("grunt", true, true)).toBe(0);
  });

  it("击退叠加有上限，并在 1 秒内衰减到静止", () => {
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 6; i++) v = addKnock(v, 0, 500);
    expect(Math.hypot(v.x, v.y)).toBeLessThanOrEqual(KNOCK.max + 1e-6);
    for (let i = 0; i < 60; i++) v = decayKnock(v, 1 / 60);
    expect(v).toEqual({ x: 0, y: 0 });
  });

  it("撞中数量不够时不播报", () => {
    expect(ramResultText(2, 2)).toBe("");
    expect(ramResultText(4, 3)).toBe("撞飞 4 个 · 击破 3");
  });

  it("旧存档里已移除的芯片与协议会被清掉", () => {
    const data = parseV3({ version: 3, selectedProtocol: "coil", chipsOwned: { coil_cd: true, last_stand: true } });
    expect(data.selectedProtocol).toBe("standard");
    expect(data.chipsOwned).toEqual({ last_stand: true });
  });
});
