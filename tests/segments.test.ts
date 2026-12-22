import { describe, expect, it } from "vitest";
import { applyAppleHeal, appleHealAmount, repairAll, type HealSeg } from "../src/gameplay/heal";
import { fuseNormals, heavySubgunMul, type FuseSeg } from "../src/gameplay/fusion";
import { scoreToGrow } from "../src/config/segments";
import { SEG, weaponMaxHp } from "../src/config/segments";

function seg(kind: HealSeg["kind"], hp: number, maxHp: number, paralyzed = false): HealSeg {
  return { kind, hp, maxHp, paralyzed };
}

describe("独立血量与回血", () => {
  it("苹果回复量随章节微增", () => {
    expect(appleHealAmount(0)).toBe(35);
    expect(appleHealAmount(2)).toBe(43);
  });

  it("回血优先级：蛇头、瘫痪武器、残血武器、重甲、普通", () => {
    const segs = [
      seg("head", 160, 180),
      seg("weapon", 0, 95, true),
      seg("weapon", 40, 95),
      seg("heavy", 100, 165),
      seg("normal", 10, 45),
    ];
    applyAppleHeal(segs, 35);
    expect(segs[0].hp).toBe(180);
    expect(segs[1].hp).toBe(15);
    expect(segs[1].paralyzed).toBe(true);
    applyAppleHeal(segs, 35);
    expect(segs[1].hp).toBeGreaterThanOrEqual(95 * 0.3);
    expect(segs[1].paralyzed).toBe(false);
  });

  it("究极节恢复到 35% 才重启", () => {
    const segs = [seg("head", 180, 180), seg("ultimate", 0, 220, true)];
    applyAppleHeal(segs, 70);
    expect(segs[1].hp).toBeCloseTo(70, 5);
    expect(segs[1].paralyzed).toBe(true);
    applyAppleHeal(segs, 10);
    expect(segs[1].paralyzed).toBe(false);
  });

  it("补给站可满血修复", () => {
    const segs = [seg("head", 10, 180), seg("weapon", 0, 95, true)];
    repairAll(segs);
    expect(segs.every((s) => s.hp === s.maxHp && !s.paralyzed)).toBe(true);
  });

  it("武器节血量公式", () => {
    expect(weaponMaxHp(1)).toBe(SEG.weapon.hp);
    expect(weaponMaxHp(5)).toBe(95 + 15 * 4);
  });
});

describe("成长与融合", () => {
  it("长节得分点曲线", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(scoreToGrow)).toEqual([4, 4, 5, 5, 6, 6, 7, 7]);
    expect([9, 10, 11, 12, 13, 14, 15, 16].map(scoreToGrow)).toEqual([8, 9, 10, 11, 12, 14, 16, 18]);
    expect(scoreToGrow(17)).toBe(Math.round(18 + (17 - 16) * 3.2));
    expect(scoreToGrow(29)).toBe(Math.round(56 + (29 - 28) * 5.5));
  });

  it("普通节满 12 时尾部 3 合 1 为重甲", () => {
    const segs: FuseSeg[] = [{ kind: "head", hp: 180, maxHp: 180, overclock: 0 }];
    for (let i = 0; i < 12; i++) segs.push({ kind: "normal", hp: 45, maxHp: 45, overclock: 0 });
    const next = fuseNormals(segs, 0);
    expect(next.filter((s) => s.kind === "normal").length).toBe(9);
    expect(next.filter((s) => s.kind === "heavy").length).toBe(1);
  });

  it("重甲满 6 后改为超频镀层", () => {
    const segs: FuseSeg[] = [{ kind: "head", hp: 180, maxHp: 180, overclock: 0 }];
    for (let i = 0; i < 6; i++) segs.push({ kind: "heavy", hp: 165, maxHp: 165, overclock: 0 });
    for (let i = 0; i < 12; i++) segs.push({ kind: "normal", hp: 45, maxHp: 45, overclock: 0 });
    const next = fuseNormals(segs, 0);
    expect(next.filter((s) => s.kind === "heavy").length).toBe(6);
    expect(next.some((s) => s.kind === "heavy" && s.overclock >= 1)).toBe(true);
    expect(heavySubgunMul(1)).toBeCloseTo(1.15, 5);
  });
});
