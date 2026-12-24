import { describe, expect, it } from "vitest";
import { ENEMY } from "../src/config/enemies";
import { ARMORY, DIRECTOR, SQUADS, threatDmg, threatHp, weaponSlots, xpToLevel } from "../src/config/threat";
import { createDirector, pickSquad, squadSpots, tickDirector } from "../src/gameplay/director";
import { mulberry32, rollLevelDraft, type DraftSeg } from "../src/gameplay/r8";

describe("威胁曲线", () => {
  it("血量和伤害逐波上升，且第二章后加速", () => {
    for (let w = 1; w < 20; w++) {
      expect(threatHp(w)).toBeGreaterThan(threatHp(w - 1));
      expect(threatDmg(w)).toBeGreaterThan(threatDmg(w - 1));
    }
    expect(threatHp(15) - threatHp(14)).toBeGreaterThan(threatHp(4) - threatHp(3));
  });

  it("升级所需经验单调上升", () => {
    for (let l = 2; l < 60; l++) expect(xpToLevel(l)).toBeGreaterThan(xpToLevel(l - 1));
  });

  it("武器位随章节增加并封顶", () => {
    expect(weaponSlots(0)).toBe(ARMORY.base);
    expect(weaponSlots(5)).toBe(ARMORY.base + 1);
    expect(weaponSlots(4, 1)).toBe(ARMORY.base + 1);
    expect(weaponSlots(99, 2)).toBe(ARMORY.cap);
  });
});

describe("刷怪导演", () => {
  it("一轮节拍里高潮阶段恰好投放一支队伍，并留出喘息", () => {
    const s = createDirector();
    const dt = 0.05;
    const cycle = DIRECTOR.order.reduce((a, b) => a + DIRECTOR.beats[b].dur, 0) + DIRECTOR.beats.calm.dur;
    let squads = 0;
    let low = false;
    for (let t = 0; t < cycle - 0.2; t += dt) {
      const r = tickDirector(s, dt);
      if (r.squad) squads++;
      if (r.rate < 0.5) low = true;
    }
    expect(squads).toBe(1);
    expect(low).toBe(true);
  });

  it("只抽已解锁且不与上一支重复的队伍，成员都有定义", () => {
    const rng = mulberry32(7);
    let last = "";
    for (let i = 0; i < 200; i++) {
      const w = 2 + (i % 18);
      const q = pickSquad(w, last, rng);
      expect(q.from).toBeLessThanOrEqual(w);
      expect(q.id).not.toBe(last);
      last = q.id;
    }
    for (const q of SQUADS) for (const [type] of q.members) expect(ENEMY).toHaveProperty(type);
  });

  it("站位数量正确并离玩家足够远", () => {
    for (const f of ["ring", "wedge", "pincer", "line"] as const) {
      const spots = squadSpots(f, 7, 0.4, mulberry32(3));
      expect(spots).toHaveLength(7);
      for (const p of spots) expect(p.d).toBeGreaterThanOrEqual(DIRECTOR.squadDist[0] - 60);
    }
  });
});

describe("升级抽卡", () => {
  const segs: DraftSeg[] = [
    { id: 1, weaponId: "blaster", weaponLv: 1 },
    { id: 2, weaponId: "shotgun", weaponLv: 2 },
  ];

  it("升级只出现持有的武器", () => {
    for (let s = 0; s < 60; s++) {
      const cards = rollLevelDraft({ n: 3, segs, rng: mulberry32(s) });
      expect(cards).toHaveLength(3);
      expect(cards.every(c => c.k === "wup" && segs.some(s => s.weaponId === c.weaponId))).toBe(true);
    }
  });

  it("空背包不会退回新武器、被动或契约", () => {
    expect(rollLevelDraft({ n: 3, segs: [], rng: mulberry32(1) })).toEqual([]);
  });

  it("传奇明显少于普通", () => {
    const seen = [0, 0, 0, 0];
    for (let s = 0; s < 1500; s++) for (const c of rollLevelDraft({ n: 3, segs, rng: mulberry32(s) })) seen[c.tier]++;
    expect(seen[0]).toBeGreaterThan(seen[3] * 3);
    expect(seen[3]).toBeGreaterThan(0);
  });
});
