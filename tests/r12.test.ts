import { describe, expect, it } from "vitest";
import { MOVE } from "../src/config/movement";
import { createCoil, tickCoil } from "../src/gameplay/coil";
import { GRAZE } from "../src/config/r11";
import { PROTOCOLS } from "../src/config/r12";
import { parseSettings } from "../src/gameplay/settings";
import { SAVE_KEY_V3, loadAndMigrate, parseV3 } from "../src/save/migrate";
import { tryGraze } from "../src/gameplay/r11";
import { turnOmega } from "../src/gameplay/movement";
import {
  WeatherPool,
  activeProtocol,
  additiveMul,
  applyTurnFeel,
  bossReticleTargets,
  dashRegenWithProtocol,
  grazeUltCapOf,
  headHpWithProtocol,
  lowHpWarnActive,
  parseProtocolId,
  protocolBalanceReport,
  protocolDmgMul,
  protocolOf,
  protocolRateMul,
  r12SnakeProtocolReport,
  shopRerollWithProtocol,
  topWeaponShares,
  turnFeelPreservesCombat,
  turnOmegaMul,
  weatherBudget,
  weatherKindOf,
} from "../src/gameplay/r12";

class Mem {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

describe("R12 核心协议、天气、战报与手感", () => {
  it("四套协议正负数值精确，每日挑战强制标准协议", () => {
    expect(PROTOCOLS.standard.dmgAdd).toBe(0);
    expect(PROTOCOLS.standard.rateAdd).toBe(0);
    expect(PROTOCOLS.rush.ramDmgAdd).toBe(0.6);
    expect(PROTOCOLS.rush.dashRegenAdd).toBe(0.15);
    expect(PROTOCOLS.rush.rateAdd).toBe(-0.1);
    expect(PROTOCOLS.firepower.dmgAdd).toBe(0.15);
    expect(PROTOCOLS.firepower.critAdd).toBe(0.05);
    expect(PROTOCOLS.firepower.headHpAdd).toBe(-0.15);
    expect(PROTOCOLS.firepower.dashRegenAdd).toBe(-0.1);
    expect(PROTOCOLS.tactical.coilRegenAdd).toBe(0.15);
    expect(PROTOCOLS.tactical.shopRerollAdd).toBe(-0.2);
    expect(PROTOCOLS.tactical.grazeUltCap).toBe(45);
    expect(PROTOCOLS.tactical.dmgAdd).toBe(-0.1);

    expect(headHpWithProtocol(180, protocolOf("firepower"))).toBe(153);
    expect(dashRegenWithProtocol(MOVE.dashRegen, protocolOf("firepower"))).toBeCloseTo(MOVE.dashRegen * 0.9);
    const coil = createCoil(), tactical = createCoil();
    coil.hp = tactical.hp = 0;
    tickCoil(coil, false, 1);
    tickCoil(tactical, false, 1, 8, false, 1 + protocolOf("tactical").coilRegenAdd);
    expect(tactical.hp).toBeCloseTo(coil.hp * 1.15);
    expect(shopRerollWithProtocol(40, protocolOf("tactical"))).toBe(32);
    expect(grazeUltCapOf(protocolOf("tactical"))).toBe(45);
    expect(grazeUltCapOf(protocolOf("standard"))).toBe(37.5);

    expect(activeProtocol("rush", true).id).toBe("standard");
    expect(activeProtocol("firepower", false).id).toBe("firepower");
    expect(parseProtocolId("nope")).toBe("standard");
    expect(parseProtocolId(undefined)).toBe("standard");
  });

  it("协议伤害与射速对蛇被动、芯片走加算，旧档缺字段回落标准协议", () => {
    expect(additiveMul(1.18, 0.15)).toBeCloseTo(1.33);
    expect(1.18 * 1.15).toBeGreaterThan(additiveMul(1.18, 0.15));
    expect(protocolDmgMul(1.1, protocolOf("firepower"), 0.12, 0.04)).toBeCloseTo(1.1 + 0.15 + 0.12 + 0.04);
    expect(protocolRateMul(1.1, protocolOf("rush"), 0.18, 0.05)).toBeCloseTo(1.1 - 0.1 + 0.18 + 0.05);

    const storage = new Mem();
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ version: 3, souls: 21, meta: {}, chars: { neon: true }, char: "neon", sound: true, stats: {}, evos: {} }));
    const migrated = loadAndMigrate(storage);
    expect(migrated.selectedProtocol).toBe("standard");
    expect(parseV3({ version: 3, selectedProtocol: "tactical" }).selectedProtocol).toBe("tactical");
    expect(parseV3({ version: 3, selectedProtocol: "removed_protocol" }).selectedProtocol).toBe("standard");
  });

  it("四章天气对象池固定容量，低动效降采样 25% 且可静默", () => {
    expect(weatherKindOf(0)).toBe("rain");
    expect(weatherKindOf(1)).toBe("ember");
    expect(weatherKindOf(2)).toBe("frost");
    expect(weatherKindOf(3)).toBe("void");
    expect(weatherBudget(false)).toBe(96);
    expect(weatherBudget(true)).toBe(24);
    expect(weatherBudget(true, true)).toBe(0);

    const pool = new WeatherPool(96);
    const slotsRef = pool.slots;
    pool.reset(0, false);
    expect(pool.alive).toBe(96);
    expect(pool.kind).toBe("rain");
    pool.tick(0.16, 1800, 1200, 1280, 720, 1);
    expect(pool.slots).toBe(slotsRef);
    expect(pool.alive).toBe(96);

    pool.reset(1, true);
    expect(pool.kind).toBe("ember");
    expect(pool.budget).toBe(24);
    expect(pool.alive).toBe(24);
    pool.tick(0.2, 1800, 1200, 1280, 720, 1);
    expect(pool.alive).toBe(24);

    pool.reset(3, true, true);
    expect(pool.budget).toBe(0);
    expect(pool.alive).toBe(0);
  });

  it("武器伤害 Top 3 占比、转向手感与弱点准星/低血量判定", () => {
    const top = topWeaponShares({ blaster: 50, tesla: 30, ram: 15, subgun: 5, frost: 0 }, 3);
    expect(top).toHaveLength(3);
    expect(top[0].id).toBe("blaster");
    expect(top[0].pct).toBeCloseTo(0.5);
    expect(top[1].id).toBe("tesla");
    expect(top[2].id).toBe("ram");
    expect(top.reduce((a, r) => a + r.pct, 0)).toBeCloseTo(0.95);

    expect(turnOmegaMul("standard")).toBe(1);
    expect(turnOmegaMul("agile")).toBeGreaterThanOrEqual(1.25);
    expect(turnOmegaMul("agile")).toBeLessThanOrEqual(1.3);
    expect(applyTurnFeel(turnOmega(false, 0, 1), "agile")).toBeCloseTo(turnOmega(false, 0, 1) * 1.28);
    expect(turnFeelPreservesCombat()).toBe(true);
    expect(MOVE.baseSpeed).toBe(216);
    expect(GRAZE.edgeDist).toBe(28);
    expect(parseSettings({ turnFeel: "agile", reduceMotion: true }).turnFeel).toBe("agile");
    expect(parseSettings({}).reduceMotion).toBe(false);

    expect(lowHpWarnActive(24, 100, false)).toBe(true);
    expect(lowHpWarnActive(25, 100, false)).toBe(false);
    expect(lowHpWarnActive(10, 100, true)).toBe(true);

    const parts = [
      { x: 100, y: 100, broken: false, part: "turret" },
      { x: 140, y: 100, broken: true, part: "valve" },
      { x: 9000, y: 100, broken: false, part: "eye" },
    ];
    const vis = bossReticleTargets(parts, 100, 100, 1280, 720, 1);
    expect(vis).toHaveLength(1);
    expect(vis[0].x).toBe(100);
    expect(bossReticleTargets([{ x: 100, y: 100, broken: true, part: "turret" }], 100, 100, 1280, 720, 1)).toHaveLength(0);
  });

  it("战术协议擦弹上限 45%，4 协议收益差 <= 1.15 且 5 蛇组合 <= 1.25", () => {
    const threats = [{ gap: 10, grazed: false, mark: () => undefined }];
    const cap = tryGraze(
      { headX: 0, headY: 0, headR: 12, invuln: 0, cooldown: 0, waveUlt: 37.5, dashing: false },
      threats,
      grazeUltCapOf(protocolOf("tactical")),
    );
    expect(cap.triggered).toBe(true);
    expect(cap.ultGain).toBe(7.5);
    expect(cap.waveUlt).toBe(45);

    const proto = protocolBalanceReport();
    expect(proto.rows).toHaveLength(4);
    expect(proto.ratio).toBeLessThanOrEqual(1.15);
    const combo = r12SnakeProtocolReport();
    expect(combo.rows).toHaveLength(20);
    expect(combo.snakeRatio).toBeLessThanOrEqual(1.25);
    expect(combo.comboRatio).toBeLessThanOrEqual(1.25);
  });
});
