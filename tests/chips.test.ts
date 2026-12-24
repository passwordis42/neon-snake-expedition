import { describe, expect, it } from "vitest";
import { CHIP_IDS, CHIPS, availableChips, rollChipChoices, type ChipId } from "../src/config/chips";
import {
  applySynergyBoost,
  fusionThresholdOf,
  goldMulOf,
  magnetRadiusOf,
  ultRefundOf,
} from "../src/gameplay/chips";
import { fuseNormals, type FuseSeg } from "../src/gameplay/fusion";
import { absorbShield, beginHeadChipWave, grantHeadShield, lastStandRateOf, onHeadDamage, tickHeadChips } from "../src/gameplay/headChips";
import type { SegKind } from "../src/config/segments";
import { computeSynergy } from "../src/config/weapons";
import { ramDamage, ramEnergyCost, ramKnock } from "../src/gameplay/ram";
import { RAM } from "../src/config/movement";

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

  it("early_fuse 把融合阈值降到 6", () => {
    expect(fusionThresholdOf([])).toBe(9);
    expect(fusionThresholdOf(["early_fuse"])).toBe(6);
    const segs: FuseSeg[] = [{ kind: "head", hp: 180, maxHp: 180, overclock: 0 }];
    for (let i = 0; i < 6; i++) segs.push({ kind: "normal", hp: 45, maxHp: 45, overclock: 0 });
    const next = fuseNormals(segs, 0, false, fusionThresholdOf(["early_fuse"]));
    expect(next.filter((s) => s.kind === "normal").length).toBe(3);
    expect(next.filter((s) => s.kind === "heavy").length).toBe(1);
  });

  function withChips(...chips: ChipId[]) {
    const head = { kind: "head" as SegKind, hp: 180, maxHp: 180, invuln: 0, shield: 0, shieldMax: 0, overloadT: 0, lastStandUsed: false, counterCd: 0 };
    return { segs: [head], chips, qCd: 4, eCd: 1, nanobotT: 8 };
  }

  it("重甲护盾入手就生效，每波依据重甲节数重算，只保护蛇头", () => {
    const R = withChips("heavy_shield");
    const head = R.segs[0];
    grantHeadShield(R);
    expect(head.shield).toBe(30);
    expect(absorbShield(head, 25)).toBe(0);
    expect(head.shield).toBe(5);
    expect(absorbShield(head, 20)).toBe(15);
    expect(head.shield).toBe(0);
    const heavy = { ...head, kind: "heavy" as const };
    R.segs.push(heavy);
    beginHeadChipWave(R);
    expect(head.shield).toBe(40);
    expect(heavy.shield).toBe(0);
    R.segs.push({...heavy}, {...heavy}, {...heavy});
    beginHeadChipWave(R);
    expect(head.shield).toBe(60);
    expect(head.shieldMax).toBe(60);
  });

  it("濒死过载每波仅抵挡一次致命伤，保留 1 血并限时无敌和提高射速", () => {
    const R = withChips("last_stand");
    const head = R.segs[0];
    head.hp = 1;
    expect(onHeadDamage(R).saved).toBe(false);
    head.hp = -50;
    expect(onHeadDamage(R).saved).toBe(true);
    expect(head.hp).toBe(1);
    expect(head.invuln).toBe(1.5);
    expect(lastStandRateOf(head)).toBe(1.45);
    tickHeadChips(R, 3);
    expect(lastStandRateOf(head)).toBe(1);
    head.hp = 0;
    expect(onHeadDamage(R).saved).toBe(false);
    beginHeadChipWave(R);
    expect(onHeadDamage(R).saved).toBe(true);
  });

  it("纳米修复每 8 秒修复 12 点蛇头生命，不溢出、不复活", () => {
    const R = withChips("auto_nanobot");
    const head = R.segs[0];
    head.hp = 165;
    for (let i = 0; i < 479; i++) expect(tickHeadChips(R, 1 / 60)).toBe(0);
    expect(tickHeadChips(R, 1 / 60)).toBe(12);
    expect(head.hp).toBe(177);
    expect(tickHeadChips(R, 8)).toBe(3);
    expect(head.hp).toBe(180);
    head.hp = 0;
    expect(tickHeadChips(R, 8)).toBe(0);
    expect(head.hp).toBe(0);
  });

  it("反应装甲每 3 秒最多触发一次，快速重启降低两个技能的剩余冷却且不低于零", () => {
    const R = withChips("explode_normal", "quick_reboot");
    expect(onHeadDamage(R)).toEqual({ saved: false, counter: true, reboot: true });
    expect([R.qCd, R.eCd]).toEqual([2.5, 0]);
    tickHeadChips(R, 2);
    expect(onHeadDamage(R).counter).toBe(false);
    tickHeadChips(R, 1);
    expect(onHeadDamage(R).counter).toBe(true);
    expect([R.qCd, R.eCd]).toEqual([0, 0]);
    expect(onHeadDamage(R).reboot).toBe(false);
  });

  it("没有防御芯片时不获得额外效果", () => {
    const R = withChips();
    const head = R.segs[0];
    beginHeadChipWave(R);
    expect(absorbShield(head, 10)).toBe(10);
    head.hp = 90;
    expect(tickHeadChips(R, 8)).toBe(0);
    head.hp = 0;
    expect(onHeadDamage(R)).toEqual({ saved: false, counter: false, reboot: false });
    expect(head.hp).toBe(0);
  });

  it("ram_breaker 提高撞击伤害与击退，并让撞击能耗减半", () => {
    const base = { wave: 0, dmgMul: 1, perk: 0, protocolAdd: 0, dailyMul: 1 };
    expect(ramDamage({ ...base, chips: [] })).toBe(RAM.baseDamage);
    expect(ramDamage({ ...base, chips: ["ram_breaker"] })).toBeCloseTo(RAM.baseDamage * 1.5, 5);
    expect(ramKnock(["ram_breaker"])).toBeCloseTo(RAM.knock * 1.4, 5);
    expect(ramEnergyCost(true, ["ram_breaker"])).toBeCloseTo(RAM.energyHeavy / 2, 5);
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
