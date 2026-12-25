import { describe, expect, it } from "vitest";
import { EVOS, type WeaponId } from "../src/config/weapons";
import { mulberry32 } from "../src/gameplay/r8";
import { applyReward, drawTraits, rollRewards } from "../src/gameplay/rewards";
import { superTraits } from "../src/gameplay/superTraits";
import { cardOdds } from "../src/gameplay/weaponMods";
import { inspectWeaponCard } from "../src/gameplay/r10";

const gun = (weaponId: WeaponId, id = 1) => ({ weaponId, id, weaponLv: 1, hp: 40, maxHp: 40 });
describe("自动分配升级与清场奖励", () => {
  it("任意种子下的升级与重抽均保底一把在场普通武器，不出现手动目标或终极单升", () => {
    const guns = [gun("blaster"),gun("tesla",2),gun("shotgun",3),gun("stormgun",4)];
    const targets = new Set();
    for (let i = 0; i < 500; i++) {
      const n = i%2 ? 3 : 4;
      const cards = rollRewards(guns, {}, i%6, n, i%3===1, mulberry32(i));
      expect(new Set(cards.map(c => c.key)).size).toBe(n);
      expect(cards.some(c => c.k === "wup")).toBe(true);
      expect(cards.some(c => c.k === "global")).toBe(true);
      expect(cards.some(c => c.k === "utility")).toBe(true);
      for (const c of cards) if (c.k === "wup") targets.add(c.weaponId);
    }
    expect([...targets].sort()).toEqual(["blaster","shotgun","tesla"]);
  });

  it("已凑齐的配方优先强化未达标材料，仍允许继续升十级以上武器，已有同款终极就恢复正常抽取", () => {
    const guns = [gun("blaster"),gun("shotgun",2),gun("tesla",3)];
    guns[0].weaponLv = guns[1].weaponLv = 10;
    const draft = (first: number) => {
      const values = [first, 0];
      return rollRewards(guns,{},0,4,true,()=>values.shift() ?? 0).map(c=>c.k === "wup" ? c.weaponId : c.k);
    };
    expect(draft(0.69)).toEqual(["tesla","blaster","global","utility"]);
    expect(draft(0.70)[0]).toBe("blaster");
    guns.push(gun("stormgun",4));
    expect(draft(0)[0]).toBe("blaster");
  });

  it("只带终极武器时保底不同的全体卡，满级属性不再占牌位", () => {
    const cards = rollRewards([gun("carrier")], {luck:5, magnet:4, armor:5, scholar:5}, 5, 4, false, () => 0);
    expect(cards.map(c => c.stat)).toEqual(["allDamage","allRate","allRange","gold"]);
    const r = { segs: [gun("carrier")], gold: 0, goldEarned: 0, perks: {} };
    const before = inspectWeaponCard({id:"carrier"});
    for (const card of cards) expect(applyReward(r,card)).toBe(true);
    const after = inspectWeaponCard({id:"carrier",perks:r.perks});
    expect(+after.dps).toBeGreaterThan(+before.dps);
    expect(+after.range).toBeGreaterThan(+before.range);
    expect(r).toMatchObject({ gold:8, goldEarned:8, perks:{allDamage:6,allRate:4,allRange:4} });
    expect(r.segs[0]).toEqual(gun("carrier"));
  });

  it("幸运、护甲和金币按实际品质生效，局内外幸运分开封顶", () => {
    const r = { segs:[gun("stormgun")], perks:{} as Record<string, number>, gold:0, goldEarned:0 };
    for (const [pick,stat] of [[0,"luck"],[0.5,"armor"],[0.25,"gold"]] as const) {
      const rolls = [0,0,0,0,pick,0.99];
      const c = rollRewards(r.segs,r.perks,0,3,true,()=>rolls.shift() ?? 0)[2];
      expect(c.stat).toBe(stat);
      expect(applyReward(r,c)).toBe(true);
    }
    expect(r.perks).toEqual({luck:4,armor:4});
    expect(r.gold).toBe(26);
    expect(cardOdds(5,true,6)).toEqual([0,40,46,14]);
    expect(cardOdds(0,false,r.perks.luck)).toEqual([47,29,19,5]);
  });

  it("八款终极各有五种独立特性，固定种子抽出三张互异专属卡", () => {
    const ids = new Set();
    for (const ev of EVOS) {
      const pool = superTraits(ev.to);
      expect(pool.length).toBeGreaterThanOrEqual(5);
      for (const t of pool) { expect(ids.has(t.id)).toBe(false); ids.add(t.id); }
      const seen = new Set();
      for(let seed=0;seed<30;seed++) {
        const choices = drawTraits(ev.to,mulberry32(seed));
        expect(new Set(choices).size).toBe(3);
        expect(drawTraits(ev.to,mulberry32(seed))).toEqual(choices);
        for(const t of choices) seen.add(t.id);
      }
      expect(seen.size).toBe(pool.length);
    }
    expect(ids.size).toBeGreaterThanOrEqual(40);
  });
});
