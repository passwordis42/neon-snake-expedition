import { describe, expect, it } from "vitest";
import { RIFT, pocketDeadline, riftHold, tickPocketClock, tickPocketReturn, type PocketRun } from "../src/gameplay/pocketFlow";

function trial(): PocketRun {
  return { type: "trial", source: "combat", phase: "fight", wave: 6, waveT: 12, t: 1, timeLeft:RIFT.combat, won: false };
}

describe("裂隙出入", () => {
  it("只有连续圈内盘踞能进入，离圈或松手清零", () => {
    expect(riftHold(0, true, false, 5)).toBe(0);
    expect(riftHold(.6, false, true, .1)).toBe(0);
    expect(riftHold(.6, true, false, .1)).toBe(0);
    let hold = 0;
    for (let i = 0; i < 38; i++) hold = riftHold(hold, true, true, 1 / 60);
    expect(hold).toBeLessThan(RIFT.hold);
    expect(riftHold(hold, true, true, 1 / 60)).toBe(RIFT.hold);
  });

  it("到点或击败首领停止增援，仍有敌人时不开始返航", () => {
    const p = trial();
    expect(pocketDeadline(p, .99)).toBe(false);
    expect(pocketDeadline(p, 1)).toBe(true);
    p.t = 90;
    expect(pocketDeadline(p, 60)).toBe(true);
    p.type = "cursed";
    p.won = true;
    expect(pocketDeadline(p, 0)).toBe(true);
    expect(tickPocketReturn(p, false, 120)).toBe(false);
    expect(p.returnT).toBeUndefined();
  });

  it("清场后才开始完整的五秒拾取期，有新敌人则重新清场", () => {
    const p = trial();
    expect(tickPocketReturn(p, true, 120)).toBe(false);
    expect(p.returnT).toBe(5);
    expect(tickPocketReturn(p, true, 4.9)).toBe(false);
    expect(tickPocketReturn(p, false, .2)).toBe(false);
    expect(p.returnT).toBeUndefined();
    tickPocketReturn(p, true, .1);
    for (let i = 0; i < 299; i++) expect(tickPocketReturn(p, true, 1 / 60)).toBe(false);
    expect(tickPocketReturn(p, true, 1 / 60)).toBe(true);
  });

  it("战斗与清场共享完整 60 秒，撤退留 3 秒，最后一刻清场仍有 5 秒拾取", () => {
    const p = trial();
    for (let i = 0; i < 3599; i++) expect(tickPocketClock(p, 1/60)).toBe(false);
    expect(tickPocketClock(p, 1/60)).toBe(true);
    expect(p.timeLeft).toBe(0);
    p.retreat = "boss";
    expect(tickPocketReturn(p, true, .02)).toBe(false);
    expect(p.returnT).toBe(3);
    expect(tickPocketReturn(p, true, 2.99)).toBe(false);
    expect(tickPocketReturn(p, true, .01)).toBe(true);
    const q = trial();
    tickPocketClock(q, 59.9);
    tickPocketReturn(q,true,.01);
    expect(tickPocketClock(q,1)).toBe(false);
    expect(q.returnT).toBe(5);
    expect(q.timeLeft).toBeCloseTo(.1);
  });
});
