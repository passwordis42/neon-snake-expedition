import { describe, expect, it } from "vitest";
import { MOVE } from "../src/config/movement";
import {
  BOUNTY,
  GRAZE,
  MAGNETIC_FIELD,
  MIRROR_SHIELD,
  OVERDRIVE,
  R11_MUTATOR_IDS,
  SPLIT_CORE,
  TRAIT_CAP,
} from "../src/config/r11";
import {
  assignEliteTraits,
  bountyReward,
  bumpBounty,
  canSplitCore,
  collectGrazeThreats,
  createBounty,
  exclusiveTraits,
  grazeDashEnergy,
  inMagneticField,
  magneticSlowMul,
  mirrorShieldMul,
  overdriveActive,
  overdriveCritAdd,
  overdriveSpdMul,
  r11MutatorBudget,
  r11SnakeBalanceReport,
  shouldStartBounty,
  splitCoreSpawn,
  tickBounty,
  traitCapOf,
  tryGraze,
} from "../src/gameplay/r11";
import { snakeBalanceReport } from "../src/gameplay/r6";
import { mulberry32 } from "../src/gameplay/r8";

describe("R11 精英突变、赏金合约、擦弹与平衡", () => {
  it("章节分档、常规最多 1 词条、Heat7 最多 2 词条且家族互斥", () => {
    expect(r11MutatorBudget(0, 0)).toBe(0);
    expect(r11MutatorBudget(4, 0)).toBe(0);
    expect(r11MutatorBudget(5, 0)).toBe(1);
    expect(r11MutatorBudget(14, 0)).toBe(1);
    expect(r11MutatorBudget(15, 0)).toBe(1);
    expect(r11MutatorBudget(19, 0)).toBe(1);
    expect(traitCapOf(0)).toBe(TRAIT_CAP.normal);
    expect(traitCapOf(6)).toBe(1);
    expect(traitCapOf(7)).toBe(2);

    for (let i = 0; i < 80; i++) {
      const rng = mulberry32(1100 + i * 9);
      const ch1 = assignEliteTraits({ wave: 2, heat: 0, elite: true, rng });
      expect(ch1.r11).toHaveLength(0);
      expect(ch1.all.length).toBeLessThanOrEqual(1);
      expect(exclusiveTraits(ch1.all)).toBe(true);

      const ch1h7 = assignEliteTraits({ wave: 3, heat: 7, elite: true, rng: mulberry32(2200 + i) });
      expect(ch1h7.r11).toHaveLength(0);
      expect(ch1h7.all.length).toBeLessThanOrEqual(2);
      expect(ch1h7.all.length).toBeGreaterThanOrEqual(1);
      expect(exclusiveTraits(ch1h7.all)).toBe(true);

      const ch2 = assignEliteTraits({ wave: 7, heat: 0, elite: true, rng: mulberry32(3300 + i) });
      expect(ch2.r11).toHaveLength(1);
      expect(ch2.all.length).toBe(1);
      expect(R11_MUTATOR_IDS).toContain(ch2.r11[0]);

      const ch4 = assignEliteTraits({ wave: 16, heat: 0, elite: true, rng: mulberry32(4400 + i) });
      expect(ch4.all.length).toBe(1);
      expect(ch4.r11.length).toBe(1);

      const ch4h7 = assignEliteTraits({ wave: 18, heat: 7, elite: true, rng: mulberry32(5500 + i) });
      expect(ch4h7.all.length).toBeGreaterThanOrEqual(1);
      expect(ch4h7.all.length).toBeLessThanOrEqual(2);
      expect(exclusiveTraits(ch4h7.all)).toBe(true);
      expect(ch4h7.all.length).toBeLessThanOrEqual(TRAIT_CAP.heat7);
    }

    expect(exclusiveTraits(["elite_shield", "mirror_shield"])).toBe(false);
    expect(exclusiveTraits(["elite_frenzy", "overdrive_frenzy"])).toBe(false);
    expect(exclusiveTraits(["elite_split", "split_core"])).toBe(false);
    expect(exclusiveTraits(["magnetic_field", "mirror_shield"])).toBe(true);
    expect(assignEliteTraits({ wave: 8, heat: 10, elite: false }).all).toHaveLength(0);
  });

  it("四种突变词条结算：减速、镜盾、分裂与狂暴过载", () => {
    expect(MAGNETIC_FIELD.radius).toBe(130);
    expect(MAGNETIC_FIELD.duration).toBe(2.5);
    expect(inMagneticField(0, 0, 100, 0)).toBe(true);
    expect(inMagneticField(0, 0, 140, 0)).toBe(false);
    expect(magneticSlowMul(true, false)).toBeCloseTo(0.75);
    expect(magneticSlowMul(true, true)).toBe(1);
    expect(magneticSlowMul(false, false)).toBe(1);

    expect(mirrorShieldMul({ enemyAng: 0, fromX: 12, fromY: 0, ex: 0, ey: 0 })).toBeCloseTo(1 - MIRROR_SHIELD.frontDr);
    expect(mirrorShieldMul({ enemyAng: 0, fromX: -12, fromY: 0, ex: 0, ey: 0 })).toBeCloseTo(MIRROR_SHIELD.breakMul);
    expect(mirrorShieldMul({ enemyAng: 0, fromX: 12, fromY: 0, ex: 0, ey: 0, ram: true })).toBeCloseTo(1.6);

    const spawned = splitCoreSpawn({ hp: 80, maxHp: 80, spd: 90, r: 18, x: 40, y: 50 });
    expect(SPLIT_CORE.count).toBe(2);
    expect(spawned.offsets).toHaveLength(2);
    expect(spawned.gold).toBe(0);
    expect(spawned.xp).toBe(0);
    expect(spawned.splitChild).toBe(true);
    expect(canSplitCore({ mutators: ["split_core"] })).toBe(true);
    expect(canSplitCore({ mutators: ["split_core"], splitChild: true })).toBe(false);

    expect(overdriveActive(35, 100)).toBe(true);
    expect(overdriveActive(36, 100)).toBe(false);
    expect(overdriveSpdMul(20, 100)).toBeCloseTo(OVERDRIVE.spdMul);
    expect(overdriveCritAdd(20, 100)).toBeCloseTo(OVERDRIVE.critAdd);
    expect(overdriveSpdMul(80, 100)).toBe(1);
  });

  it("赏金合约 20 秒计时、达成奖励区间，并与 R4 事件错峰且每章保底", () => {
    expect(BOUNTY.duration).toBe(20);
    const b = createBounty(1, () => 0);
    expect(b.max).toBe(20);
    expect(b).toMatchObject({gold: 6, souls: 30});
    expect(bountyReward(() => 0.5)).toEqual({gold: 8, souls: 40});
    expect(bountyReward(() => 0.999)).toEqual({gold: 10, souls: 50});
    const mid = tickBounty(b, 5);
    expect(mid.t).toBeCloseTo(15);
    const fail = tickBounty({ ...b, progress: 1 }, 20);
    expect(fail.failed).toBe(true);
    expect(fail.done).toBe(false);
    let ram = createBounty(2, () => 0);
    ram = { ...ram, id: "ram_kill_5", goal: 5, progress: 0 };
    ram = bumpBounty(ram, "ram_kill_5", 5);
    expect(ram.done).toBe(true);
    expect(bumpBounty(ram, "elite_hunter", 2).progress).toBe(5);

    expect(shouldStartBounty({ wave: 1, chapterDone: false, eventTriggered: false, eventTried: true, alreadyActive: false, bossWave: false })).toBe(true);
    expect(shouldStartBounty({ wave: 1, chapterDone: false, eventTriggered: true, eventTried: true, alreadyActive: false, bossWave: false })).toBe(false);
    expect(shouldStartBounty({ wave: 1, chapterDone: false, eventTriggered: false, eventTried: false, alreadyActive: false, bossWave: false })).toBe(false);
    expect(shouldStartBounty({ wave: 0, chapterDone: false, eventTriggered: false, eventTried: true, alreadyActive: false, bossWave: false })).toBe(false);
    expect(shouldStartBounty({ wave: 4, chapterDone: false, eventTriggered: false, eventTried: true, alreadyActive: false, bossWave: true })).toBe(false);
    expect(shouldStartBounty({ wave: 4, chapterDone: false, eventTriggered: false, eventTried: true, alreadyActive: false, bossWave: false })).toBe(true);
    expect(shouldStartBounty({ wave: 3, chapterDone: true, eventTriggered: false, eventTried: true, alreadyActive: false, bossWave: false })).toBe(false);
  });

  it("擦弹冷却、单弹一次、无敌帧屏蔽与单波大招 37.5% 上限", () => {
    expect(GRAZE.cooldown).toBe(0.6);
    expect(GRAZE.dashCdCut).toBe(0.35);
    expect(GRAZE.ultGain).toBe(9);
    expect(GRAZE.waveUltCap).toBe(37.5);
    expect(grazeDashEnergy()).toBeCloseTo(MOVE.dashRegen * 0.35);

    const bullet = { enemy: true, grazed: false, x: 30, y: 0, r: 6 };
    const threats = collectGrazeThreats(0, 0, 12, [bullet], []);
    const first = tryGraze(
      { headX: 0, headY: 0, headR: 12, invuln: 0, cooldown: 0, waveUlt: 0, dashing: false },
      threats,
    );
    expect(first.triggered).toBe(true);
    expect(first.ultGain).toBe(9);
    expect(first.cooldown).toBe(0.6);
    expect(bullet.grazed).toBe(true);

    const again = tryGraze(
      { headX: 0, headY: 0, headR: 12, invuln: 0, cooldown: 0, waveUlt: first.waveUlt, dashing: false },
      collectGrazeThreats(0, 0, 12, [bullet], []),
    );
    expect(again.triggered).toBe(false);

    const inv = tryGraze(
      { headX: 0, headY: 0, headR: 12, invuln: 0.2, cooldown: 0, waveUlt: 0, dashing: false },
      collectGrazeThreats(0, 0, 12, [{ enemy: true, x: 30, y: 0, r: 6 }], []),
    );
    expect(inv.triggered).toBe(false);

    const cd = tryGraze(
      { headX: 0, headY: 0, headR: 12, invuln: 0, cooldown: 0.2, waveUlt: 0, dashing: false },
      collectGrazeThreats(0, 0, 12, [{ enemy: true, x: 30, y: 0, r: 6 }], []),
    );
    expect(cd.triggered).toBe(false);

    let waveUlt = 0;
    for (let i = 0; i < 8; i++) {
      const b = { enemy: true, grazed: false, x: 30, y: 0, r: 6 };
      const r = tryGraze(
        { headX: 0, headY: 0, headR: 12, invuln: 0, cooldown: 0, waveUlt, dashing: false },
        collectGrazeThreats(0, 0, 12, [b], []),
      );
      expect(r.triggered).toBe(true);
      waveUlt = r.waveUlt;
    }
    expect(waveUlt).toBe(37.5);
    const cap = tryGraze(
      { headX: 0, headY: 0, headR: 12, invuln: 0, cooldown: 0, waveUlt, dashing: false },
      collectGrazeThreats(0, 0, 12, [{ enemy: true, x: 30, y: 0, r: 6 }], []),
    );
    expect(cap.triggered).toBe(true);
    expect(cap.ultGain).toBe(0);
    expect(cap.waveUlt).toBe(37.5);
  });

  it("5 蛇 20 波在突变压力下通关强度差保持 <= 1.25 倍", () => {
    const base = snakeBalanceReport();
    expect(base.ratio).toBeLessThanOrEqual(1.25);
    const report = r11SnakeBalanceReport();
    expect(report.rows).toHaveLength(5);
    expect(report.ratio).toBeLessThanOrEqual(1.25);
    expect(report.baseline).toBeLessThanOrEqual(1.25);
    for (const row of report.rows) expect(row.power).toBeGreaterThan(0);
  });
});
