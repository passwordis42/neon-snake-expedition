import { describe, expect, it } from "vitest";
import { CHIP_IDS, CHIPS, availableChips, rollChipChoices } from "../src/config/chips";
import {
  absorbShield,
  applySynergyBoost,
  coilCooldownOf,
  coilMinAreaOf,
  fusionThresholdOf,
  goldMulOf,
  grantHeavyShields,
  magnetRadiusOf,
  restartRatioOf,
  tryLastStand,
  ultRefundOf,
} from "../src/gameplay/chips";
import { fuseNormals, type FuseSeg } from "../src/gameplay/fusion";
import { applyAppleHeal, type HealSeg } from "../src/gameplay/heal";
import { computeSynergy } from "../src/config/weapons";
import { COIL } from "../src/config/movement";

describe("机甲核心芯片", () => {
  it("正好 18 枚且 ID 唯一", () => {
    expect(CHIP_IDS).toHaveLength(18);
    expect(new Set(CHIP_IDS).size).toBe(18);
    for (const id of CHIP_IDS) expect(CHIPS[id].id).toBe(id);
  });

  it("不重复抽取已拥有芯片", () => {
    const owned = CHIP_IDS.slice(0, 16);
    const left = availableChips(owned);
    expect(left).toEqual(["synergy_boost", "ult_refund"]);
    expect(rollChipChoices(owned, 3, () => 0)).toHaveLength(2);
  });

  it("early_fuse 把融合阈值降到 9", () => {
    expect(fusionThresholdOf([])).toBe(12);
    expect(fusionThresholdOf(["early_fuse"])).toBe(9);
    const segs: FuseSeg[] = [{ kind: "head", hp: 180, maxHp: 180, overclock: 0 }];
    for (let i = 0; i < 9; i++) segs.push({ kind: "normal", hp: 45, maxHp: 45, overclock: 0 });
    const next = fuseNormals(segs, 0, false, fusionThresholdOf(["early_fuse"]));
    expect(next.filter((s) => s.kind === "normal").length).toBe(6);
    expect(next.filter((s) => s.kind === "heavy").length).toBe(1);
  });

  it("quick_reboot 降低瘫痪重启阈值", () => {
    expect(restartRatioOf("weapon", [])).toBe(0.3);
    expect(restartRatioOf("ultimate", [])).toBe(0.35);
    expect(restartRatioOf("weapon", ["quick_reboot"])).toBe(0.15);
    expect(restartRatioOf("ultimate", ["quick_reboot"])).toBe(0.2);
    const segs: HealSeg[] = [
      { kind: "head", hp: 180, maxHp: 180, paralyzed: false },
      { kind: "weapon", hp: 0, maxHp: 95, paralyzed: true },
    ];
    applyAppleHeal(segs, 15, { weapon: 0.15, ultimate: 0.2 });
    expect(segs[1].hp).toBeGreaterThanOrEqual(95 * 0.15);
    expect(segs[1].paralyzed).toBe(false);
  });

  it("last_stand 每波每节只触发一次过载", () => {
    const seg = { kind: "weapon" as const, hp: 0, paralyzed: false, lastStandUsed: false, overloadT: 0 };
    expect(tryLastStand(seg, ["last_stand"])).toBe(true);
    expect(seg.hp).toBe(1);
    expect(seg.overloadT).toBe(3);
    seg.hp = 0;
    expect(tryLastStand(seg, ["last_stand"])).toBe(false);
  });

  it("heavy_shield 给重甲节 60 点护盾并可吸收伤害", () => {
    const segs = [
      { kind: "head" as const, hp: 180, shield: 0 },
      { kind: "heavy" as const, hp: 165, shield: 0 },
    ];
    grantHeavyShields(segs, ["heavy_shield"]);
    expect(segs[1].shield).toBe(60);
    expect(absorbShield(segs[1], 25)).toBe(0);
    expect(segs[1].shield).toBe(35);
    expect(absorbShield(segs[1], 50)).toBe(15);
    expect(segs[1].shield).toBe(0);
  });

  it("coil_cd 降低冷却与面积门槛", () => {
    expect(coilCooldownOf([])).toBe(COIL.cooldown);
    expect(coilCooldownOf(["coil_cd"])).toBeCloseTo(COIL.cooldown * 0.65, 5);
    expect(coilMinAreaOf(["coil_cd"])).toBeCloseTo(COIL.minArea * 0.8, 5);
  });

  it("ult_refund 返还 20% 大招充能", () => {
    expect(ultRefundOf([])).toBe(0);
    expect(ultRefundOf(["ult_refund"])).toBe(20);
  });

  it("synergy_boost 将共鸣数值提升 50%", () => {
    const base = computeSynergy(5, "tesla", "frost", "tesla");
    const boosted = applySynergyBoost(base, ["synergy_boost"]);
    expect(boosted.overload).toBeCloseTo(Math.min(0.36, base.overload * 1.5), 5);
    expect(boosted.cdMul).toBeLessThan(base.cdMul);
    const front = applySynergyBoost(computeSynergy(1, "flamer", null, "shotgun"), ["synergy_boost"]);
    expect(front.dmgMul).toBeCloseTo(1 + 0.15 * 1.5, 5);
  });

  it("bounty_magnet 提升吸附半径与金币", () => {
    expect(magnetRadiusOf(90, ["bounty_magnet"])).toBeCloseTo(135, 5);
    expect(goldMulOf(["bounty_magnet"])).toBeCloseTo(1.2, 5);
  });
});
