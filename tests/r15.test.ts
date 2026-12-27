import { describe, expect, it } from "vitest";
import { EVOS } from "../src/config/weapons";
import { applyFusionPlan, planFusionById } from "../src/gameplay/fusion";
import {
  advancePlanShots,
  applyShopReroll,
  branchOptionsOrSkip,
  campaignClearBonus,
  contactDue,
  dailyRank,
  dailyStreams,
  eliteRouteDeliverable,
  enemyDisplayWidth,
  furnacePlan,
  plansMatch,
  pocketExitPlan,
  prunePendingBranches,
  shopRerollQuote,
  simulateContactDamage,
  starPlan,
} from "../src/gameplay/r15";
import { protocolOf } from "../src/gameplay/r12";
import type { SegKind } from "../src/config/segments";

describe("R15 流程与资产", () => {
  it("合体后失效的 Lv5 分支会被丢掉，究极武器没有分支选项", () => {
    const pending = prunePendingBranches(
      [{ id: 2, weaponId: "stormgun", kind: "ultimate" }],
      [{ segId: 2, slot: 5 }],
    );
    expect(pending).toEqual([]);
    expect(branchOptionsOrSkip("stormgun", 5)).toEqual([]);
  });

  it("12 组配方两种取得顺序都不会留下空分支", () => {
    for (const ev of EVOS) {
      for (const order of [
        [ev.a, ev.b],
        [ev.b, ev.a],
      ] as const) {
        const segs = [
          { id: 1, weaponId: order[0], kind: "weapon" },
          { id: 2, weaponId: ev.to, kind: "ultimate" },
        ];
        const pruned = prunePendingBranches(segs, [
          { segId: 1, slot: 5 },
          { segId: 2, slot: 5 },
        ]);
        expect(pruned.every((j) => branchOptionsOrSkip(segs.find((s) => s.id === j.segId)?.weaponId, j.slot).length > 0)).toBe(true);
        expect(pruned.some((j) => j.segId === 2)).toBe(false);
      }
    }
  });

  it("三合一按蛇节编号删除，交错摆放保留武器身份", () => {
    const segs: { id: number; kind: SegKind; hp: number; maxHp: number; overclock: number }[] = [
      { id: 1, kind: "head", hp: 180, maxHp: 180, overclock: 0 },
      { id: 2, kind: "normal", hp: 45, maxHp: 45, overclock: 0 },
      { id: 3, kind: "weapon", hp: 95, maxHp: 95, overclock: 0 },
      { id: 4, kind: "normal", hp: 40, maxHp: 45, overclock: 0 },
      { id: 5, kind: "normal", hp: 45, maxHp: 45, overclock: 0 },
    ];
    const plan = planFusionById(segs, 0, true)!;
    expect(plan.consumedIds.sort()).toEqual([2, 4, 5]);
    const next = applyFusionPlan(segs, plan, () => ({ id: 9, kind: "heavy", hp: 165, maxHp: 165, overclock: 0 }), 0);
    expect(next.map((s) => s.id)).toEqual([1, 9, 3]);
    expect(next.find((s) => s.id === 3)?.kind).toBe("weapon");
  });

  it("波间裂隙返回开战，战中传送门恢复原波", () => {
    expect(pocketExitPlan({ type: "treasure", t: 0, won: true, source: "wave", wave: 1, waveT: 38, phase: "rest" })).toEqual({
      phase: "rest",
      restoreWave: false,
      startWave: true,
    });
    expect(pocketExitPlan({ type: "orchard", t: 0, won: false, source: "combat", wave: 3, waveT: 12, phase: "fight" }).restoreWave).toBe(true);
  });

  it("战术协议刷新报价与扣款一致，余额 4 可以刷新一次", () => {
    const quote = shopRerollQuote({ heat: 0, paidCount: 0, free: 0, protocol: protocolOf("tactical") });
    expect(quote.cost).toBe(4);
    const paid = applyShopReroll({ gold: 100, free: 0, paidCount: 0, quote });
    expect(paid.gold).toBe(96);
    expect(applyShopReroll({ gold: 4, free: 0, paidCount: 0, quote }).ok).toBe(true);
  });

  it("接触伤害在 30/60/120 Hz 下差距不超过 5%", () => {
    const a = simulateContactDamage(30, 1, 16);
    const b = simulateContactDamage(60, 1, 16);
    const c = simulateContactDamage(120, 1, 16);
    const max = Math.max(a, b, c);
    const min = Math.min(a, b, c);
    expect((max - min) / max).toBeLessThanOrEqual(0.05);
    expect(contactDue(0, 0.35)).toBe(true);
  });

  it("热度 0 第二波精英路线当前无法按双倍精英率兑现", () => {
    expect(eliteRouteDeliverable(1, 0)).toBe(false);
    expect(eliteRouteDeliverable(3, 0)).toBe(true);
  });

  it("熔炉与深渊预警方向和发射计划一一对应", () => {
    const furnace = furnacePlan(false, 0, 0, 0.3);
    const fire = furnacePlan(false, 0, 0, 0.3);
    expect(plansMatch(furnace, fire)).toBe(true);
    expect(furnace.count).toBe(10);
    expect(furnacePlan(true, 0, 0, 0).count).toBe(14);
    const star = starPlan(false, 10, 10, 0.2);
    const moved = advancePlanShots(star, 0.25);
    expect(moved).toHaveLength(star.count);
    moved.forEach((p, i) => expect(p.dir).toBeCloseTo(star.dirs[i], 6));
  });

  it("敌人显示宽度按碰撞直径缩放", () => {
    expect(enemyDisplayWidth("grunt", 14)).toBe(37);
    expect(enemyDisplayWidth("tank", 24)).toBe(63);
  });

  it("每日随机流可复现，排名先比通波再比累计分", () => {
    const a = dailyStreams("2026-12-23");
    const b = dailyStreams("2026-12-23");
    expect(a.timedCrate()).toBe(b.timedCrate());
    for (let i = 0; i < 10; i++) a.timedCrate();
    expect(a.spawn()).toBe(b.spawn());
    expect(a.loot()).toBe(b.loot());
    expect(a.shop()).toBe(b.shop());
    expect(dailyRank({ wave: 3, score: 10, time: 40 }, { wave: 2, score: 99, time: 10 })).toBeLessThan(0);
  });

  it("无尽开局未通关战役时不发战役通关奖", () => {
    expect(
      campaignClearBonus(
        { campaignCleared: false, endless: true, endlessWaves: 0, claimedCampaign: false, claimedEndless: false },
        false,
      ),
    ).toBe(0);
  });
});
