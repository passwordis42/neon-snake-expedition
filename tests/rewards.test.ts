import { describe, expect, it } from "vitest";
import { EVOS, type WeaponId } from "../src/config/weapons";
import { mulberry32 } from "../src/gameplay/r8";
import { applyReward, drawTraits, rollRewards } from "../src/gameplay/rewards";
import { superTraits } from "../src/gameplay/superTraits";
import { cardOdds } from "../src/gameplay/weaponMods";
import { inspectWeaponCard } from "../src/gameplay/r10";

const gun = (weaponId: WeaponId, id = 1) => ({ weaponId, id, weaponLv: 1, hp: 40, maxHp: 40 });
describe("自动分配升级与清场奖励", () => {
  it("同池不放回，经验、清场和四选一均可出现整手同类，任一卡位无保底", () => {
    const guns = [gun("blaster"),gun("stormgun",2)];
    for (const wave of [false,true]) {
      for (const n of [3,4]) {
        const pure = new Set();
        const positions = Array.from({length:n},()=>new Set<string>());
        for (let i=0; i<3200; i++) {
          const cards = rollRewards(guns,{},i%6,n,wave,mulberry32(i));
          expect(new Set(cards.map(c => c.key)).size).toBe(n);
          if (i<20) expect(rollRewards(guns,{},i%6,n,wave,mulberry32(i))).toEqual(cards);
          if (cards.every(c=>c.k===cards[0].k)) pure.add(cards[0].k);
          cards.forEach((c,j)=>positions[j].add(c.k));
        }
        expect([...pure].sort()).toEqual(["global","utility","wup"]);
        expect(positions.every(s=>s.size===3)).toBe(true);
      }
    }
  });

  it("材料、传奇都无优先位，试装、终极与满级武器不进池，变种要求品质达标",()=>{
    const guns=[{...gun("blaster"),weaponLv:10},{...gun("shotgun",2),grade:3 as const},
      gun("tesla",3),gun("stormgun",4),{...gun("laser",5),trial:true}];
    const seen=new Set();
    for (let seed=0;seed<500;seed++) {
      const cards=rollRewards(guns,{},0,3,true,mulberry32(seed));
      seen.add(cards[0].k==="wup" ? cards[0].weaponId : cards[0].k);
      for(const card of cards) if (card.k==="wup") {
        expect(["2","3"]).toContain(card.id);
        if(card.stat==="variant") expect(card.tier).toBeGreaterThanOrEqual(2);
      }
    }
    expect([...seen].sort()).toEqual(["global","shotgun","tesla","utility"]);
  });

  it("只有终极或满级武器时仍给足有效卡，满级属性退出池子", () => {
    const picks = [0,0,0,0,0,0,.99,0];
    const cards = rollRewards([gun("carrier")], {luck:5, magnet:4, armor:5, scholar:5}, 5, 4, false, () => picks.shift()!);
    expect(cards.map(c => c.stat)).toEqual(["allDamage","allRate","allRange","gold"]);
    const sparse=rollRewards([{...gun("mine"),weaponLv:10}],{luck:5,magnet:4,armor:5,scholar:5},0,4,false,()=>0);
    expect(sparse.map(c=>c.stat)).toEqual(["allDamage","allRate","allArea","gold"]);
    const r = { segs: [gun("carrier")], gold: 0, goldEarned: 0, perks: {} };
    const before = inspectWeaponCard({id:"carrier"});
    for (const card of cards) expect(applyReward(r,card)).toBe(true);
    const after = inspectWeaponCard({id:"carrier",perks:r.perks});
    expect(+after.dps).toBeGreaterThan(+before.dps);
    expect(+after.range).toBeGreaterThan(+before.range);
    expect(r).toMatchObject({ gold:8, goldEarned:8, perks:{allDamage:6,allRate:2,allRange:4} });
    expect(r.segs[0]).toEqual(gun("carrier"));
  });

  it("同步齐射四档按实际百分点叠加，半个百分点在卡面和射速计算中均保留",()=>{
    const r={segs:[gun("stormgun")],gold:0,goldEarned:0,perks:{} as Record<string,number>};
    const base=inspectWeaponCard({id:"stormgun"}).interval;
    for (const [roll,amount] of [[0,2],[.6,3.5],[.9,5.5],[.99,8]] as const) {
      const draws=[.13,roll];
      const card=rollRewards(r.segs,r.perks,0,3,false,()=>draws.shift()??0)[0];
      expect(card).toMatchObject({stat:"allRate",amount,desc:`全体攻速 +${amount}%`});
      const prev=r.perks.allRate??0;
      expect(applyReward(r,card)).toBe(true);
      expect(r.perks.allRate).toBe(prev+amount);
      expect(inspectWeaponCard({id:"stormgun",perks:r.perks}).interval).toBeCloseTo(base/(1+r.perks.allRate/100),8);
    }
  });

  it("幸运、护甲和金币按实际品质生效，局内外幸运分开封顶", () => {
    const r = { segs:[gun("stormgun")], perks:{} as Record<string, number>, gold:0, goldEarned:0 };
    for (const [pick,stat] of [[.5,"luck"],[.7,"armor"],[.6,"gold"]] as const) {
      const rolls = [pick,0.99];
      const c = rollRewards(r.segs,r.perks,0,3,true,()=>rolls.shift() ?? 0)[0];
      expect(c.stat).toBe(stat);
      expect(applyReward(r,c)).toBe(true);
    }
    expect(r.perks).toEqual({luck:4,armor:4});
    expect(r.gold).toBe(26);
    expect(cardOdds(5,true,6)).toEqual([0,40,46,14]);
    expect(cardOdds(0,false,r.perks.luck)).toEqual([47,29,19,5]);
  });

  it("九款终极各有五种独立特性，固定种子抽出三张互异专属卡", () => {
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
