import { describe, expect, it } from "vitest";
import { openingCore, bodyCell, recharge, fullyCharge, SHIELD_DELAY, SHIELD_REFILL } from "../src/gameplay/segmentShields";
import { absorbShield, grantHeadShield } from "../src/gameplay/headChips";
import { applyAppleHeal } from "../src/gameplay/heal";
import { relayRate } from "../src/gameplay/support";

describe("核心和分段护盾", () => {
  it("出击已计入第一把武器的护盾，蛇头扩盾不会连带放大每节身体", () => {
    expect(openingCore(30)).toMatchObject({ hp:30, maxHp:30, shield:10, shieldMax:10, armor:10, weaponShield:10 });
    expect(openingCore(55,25)).toMatchObject({ hp:55, maxHp:55, shield:35 });
    expect(bodyCell()).toEqual({ shield:5, shieldMax:5 });
    expect(bodyCell(true)).toEqual({ shield:8, shieldMax:8 });
  });

  it("每节只吸收自己的伤害，破盾只结算溢出量，核心芯片不叠加也不篡改身体容量", () => {
    const core = { kind: "head" as const, ...openingCore(90,80), invuln: 0 };
    const cell = { kind: "normal" as const, ...bodyCell(false,25), hp: 45, maxHp: 45, invuln: 0 };
    expect(absorbShield(cell, 7)).toBe(0);
    expect(cell.shield).toBe(23);
    expect(absorbShield(cell, 33)).toBe(10);
    expect(cell.shield).toBe(0);
    expect(core.shield).toBe(90);
    const run = { segs: [core, cell], chips: ["heavy_shield"] as const, nanobotT: 0, energy: 100 };
    grantHeadShield(run);
    grantHeadShield(run);
    expect(core.shield).toBe(120);
    expect(core.coreCapacity).toBe(90);
    expect(cell.shieldMax).toBe(30);
    expect(cell.shield).toBe(0);
  });

  it("每节独立等待 6 秒，跨过等待点只算多出的帧时间，6 秒充满且不溢出", () => {
    expect(SHIELD_DELAY).toBe(6);
    expect(SHIELD_REFILL).toBe(6);
    const fresh = { kind: "weapon" as const, shield: 0, shieldMax: 30, shieldDelay: SHIELD_DELAY, shieldFlash: 0.35 };
    const older = { ...fresh, shieldDelay: 1 };
    for (const s of [fresh, older]) recharge(s, 2);
    expect(fresh).toMatchObject({ shield: 0, shieldDelay: 4, shieldFlash: 0 });
    expect(older).toMatchObject({ shield: 5, shieldDelay: 0, shieldFlash: 0 });
    recharge(fresh, 4);
    expect(fresh.shield).toBe(0);
    recharge(fresh, 0.5);
    expect(fresh.shield).toBeCloseTo(2.5);
    recharge(fresh, 5.5);
    expect(fresh.shield).toBe(30);
    recharge(older, 100);
    expect(older.shield).toBe(30);
  });

  it.each(["weapon", "support", "ultimate"] as const)("%s 离线时不回盾，修复达标后才重启", kind => {
    const core = { kind: "head" as const, ...openingCore(90,80), paralyzed: false };
    const unit = { kind, hp: 0, maxHp: 100, shield: 0, shieldMax: 30, shieldDelay: 4, paralyzed: true };
    core.shield = 10;
    fullyCharge([core, unit]);
    expect(core.shield).toBe(90);
    recharge(unit, 20);
    expect(unit.shield).toBe(0);
    const threshold = kind === "ultimate" ? 35 : 30;
    applyAppleHeal([core, unit], threshold - 1);
    expect(unit.paralyzed).toBe(true);
    applyAppleHeal([core, unit], 1);
    expect(unit.paralyzed).toBe(false);
    expect(unit.shield).toBe(0);
    recharge(unit, 3);
    expect(unit.shield).toBe(15);
  });

  it("离线的火控加速器不强化相邻炮塔，苹果重启后恢复加成", () => {
    const gun = { kind: "weapon" as const, weaponId: "blaster" as const, hp: 95, maxHp: 95, paralyzed: false };
    const relay = { kind: "support" as const, support: "relay" as const, weaponId: null, hp: 0, maxHp: 45, paralyzed: true };
    expect(relayRate([gun, relay], 0)).toBe(1);
    applyAppleHeal([{ kind: "head", hp: 90, maxHp: 90, paralyzed: false }, gun, relay], 35);
    expect(relayRate([gun, relay], 0)).toBe(1.12);
  });
});
