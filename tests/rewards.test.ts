import { describe, expect, it } from "vitest";
import { EVOS, type WeaponId } from "../src/config/weapons";
import { mulberry32 } from "../src/gameplay/r8";
import { applyReward, drawTraits, rewardItems, rollRewards, type BonusCard } from "../src/gameplay/rewards";
import { superTraits } from "../src/gameplay/superTraits";
import { cardOdds } from "../src/gameplay/weaponMods";
import { inspectWeaponCard } from "../src/gameplay/r10";

const gun = (weaponId: WeaponId, id = 1) => ({ weaponId, id, weaponLv: 1, hp: 40, maxHp: 40 });
// 固定品质，扫过首抽区间寻找指定卡，数值测试不依赖候选池中每张卡的具体位置。
function bonus(r: { segs: ReturnType<typeof gun>[]; perks: Record<string, number> },
  stat: BonusCard["stat"], roll:number, clear=false, wave=0) {
  for (let i=0; i<100; i++) {
    const rolls = [(i+0.5)/100, roll];
    const [card] = rollRewards(r.segs,r.perks,0,3,clear,()=>rolls.shift() ?? 0,wave);
    if (card.k !== "wup" && card.stat===stat) return card;
  }
  throw new Error("奖励池中未找到 " + stat);
}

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
        // 全体卡仅四种，四张全中是极小概率事件，另扫固定分位验证确实可能出现。
        for (let i=0; i<100; i++) {
          const cards = rollRewards(guns,{},0,n,wave,()=>(i+0.5)/100);
          if (cards.every(c=>c.k===cards[0].k)) pure.add(cards[0].k);
        }
        expect([...pure].sort()).toEqual(["global","utility","wup"]);
        expect(positions.every(s=>s.size===3)).toBe(true);
      }
    }
  });

  it("普通品质首抽的单件总权重随枪数按平方根增长，射程和范围降至常规词条的六成", () => {
    for (const count of [1,4,9]) {
      const guns=Array.from({length:count},(_,i)=>gun("blaster",i+1));
      const n=2000;
      let weapon=0, utility=0, size=0;
      for (let i=0; i<n; i++) {
        const rolls=[(i+0.5)/n,0];
        const [card]=rollRewards(guns,{},0,3,false,()=>rolls.shift() ?? 0);
        if (card.k==="wup") weapon++;
        if (card.k==="utility") utility++;
        if (["range","area","allRange","allArea"].includes(card.stat)) size++;
      }
      const units=1.75*Math.sqrt(count);
      // 单件有伤害、攻速、专属和两个尺寸词条，全体无专属，另有 14 张功能卡。
      const total=4.2*units+3.2+14;
      expect(weapon/n).toBeCloseTo(4.2*units/total,2);
      expect(utility/n).toBeCloseTo(14/total,2);
      expect(size/n).toBeCloseTo(1.2*(units+1)/total,2);
    }
  });

  it("新增机动、修复、护盾和战后卡均能从经验及清场抽到，临近上限只记实际增量", () => {
    const head={...gun("carrier"), hp:12, hpLag:18, shield:6, shieldMax:35};
    const r={segs:[head], perks:{hull:32,reservoir:27,safety:25,agile:4} as Record<string,number>,gold:0,goldEarned:0};
    for (const [stat,amount] of [["cruise",3],["hull",4],["reservoir",3],["nanoflow",35],
      ["repairYield",35],["recharge",26],["salvage",5],["safety",5]] as const) {
      const card=bonus(r,stat,.995);
      expect(card).toMatchObject({k:"utility",amount,tier:3});
      expect(bonus(r,stat,.995,true)).toEqual(card);
      const before=r.perks[stat] ?? 0;
      expect(applyReward(r,card)).toBe(true);
      expect(r.perks[stat]).toBe(before+amount);
    }
    expect(head).toMatchObject({hp:16,maxHp:44,hpLag:22,shield:9,shieldMax:38});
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
    const capped = {luck:5, magnet:4, armor:5, scholar:5, agile:2, cruise:9, hull:36, reservoir:30,
      nanoflow:80, repairYield:60, recharge:60, salvage:8, safety:30, ultpower:2};
    const picks = [0,0,0,0,0,0,.99,0];
    const cards = rollRewards([gun("carrier")], capped, 5, 4, false, () => picks.shift()!);
    expect(cards.map(c => c.stat)).toEqual(["allDamage","allRate","allRange","gold"]);
    const sparse=rollRewards([{...gun("mine"),weaponLv:10}],capped,0,4,false,()=>0);
    expect(sparse.map(c=>c.stat)).toEqual(["allDamage","allRate","allArea","gold"]);
    const r = { segs: [gun("carrier")], gold: 0, goldEarned: 0, perks: {} };
    const before = inspectWeaponCard({id:"carrier"});
    for (const card of cards) expect(applyReward(r,card)).toBe(true);
    const after = inspectWeaponCard({id:"carrier",perks:r.perks});
    expect(+after.dps).toBeGreaterThan(+before.dps);
    expect(+after.range).toBeGreaterThan(+before.range);
    expect(r).toMatchObject({ gold:8, goldEarned:8, perks:{allDamage:6,allRate:1.6,allRange:4} });
    expect(r.segs[0]).toEqual(gun("carrier"));
  });

  it("超载核心从升级与清场进入同一计数，满两级不再抽到，也不能重复领",()=>{
    const r={segs:[gun("blaster")],gold:0,goldEarned:0,perks:{} as Record<string,number>};
    const first=bonus(r,"ultpower",0);
    expect(applyReward(r,first)).toBe(true);
    const second=bonus(r,"ultpower",.99,true);
    expect(applyReward(r,second)).toBe(true);
    expect(applyReward(r,second)).toBe(false);
    expect(r.perks.ultpower).toBe(2);
    expect(rewardItems(r.perks)).toMatchObject([{id:"ultpower",badge:"+100%",description:"大招伤害 +100%，每颗苹果额外充能 +3%"}]);
    for(const clear of [false,true]) for (let seed=0; seed<100; seed++) {
      expect(rollRewards(r.segs,r.perks,0,4,clear,mulberry32(seed)).some(c=>c.stat==="ultpower")).toBe(false);
    }
  });

  it("同步齐射四档按实际百分点叠加，小数在卡面和射速计算中均保留",()=>{
    const r={segs:[gun("stormgun")],gold:0,goldEarned:0,perks:{} as Record<string,number>};
    const base=inspectWeaponCard({id:"stormgun"}).interval;
    for (const [roll,amount] of [[0,1.6],[.8,2.8],[.975,4.4],[.995,6.4]] as const) {
      const card=bonus(r,"allRate",roll);
      expect(card).toMatchObject({stat:"allRate",amount,desc:`全体攻速 +${amount}%`});
      const prev=r.perks.allRate??0;
      expect(applyReward(r,card)).toBe(true);
      expect(r.perks.allRate).toBeCloseTo(prev+amount,8);
      expect(inspectWeaponCard({id:"stormgun",perks:r.perks}).interval).toBeCloseTo(base/(1+r.perks.allRate/100),8);
    }
  });

  it("幸运、护甲和金币按实际品质生效，局内外幸运分开封顶", () => {
    const r = { segs:[gun("stormgun")], perks:{} as Record<string, number>, gold:0, goldEarned:0 };
    for (const stat of ["luck","armor","gold"] as const) {
      const c=bonus(r,stat,0.995,true);
      expect(c.tier).toBe(3);
      expect(applyReward(r,c)).toBe(true);
    }
    expect(r.perks).toEqual({luck:4,armor:4});
    expect(r.gold).toBe(26);
    expect(cardOdds(5,true,6)).toEqual([51,34,12,3]);
    expect(cardOdds(0,false,r.perks.luck)).toEqual([66,28,4.6,1.4]);
    expect(bonus(r,"luck",0.995,true,15)).toMatchObject({
      amount:1, desc:"幸运 +1 · 本章史诗及以上 +2 个百分点",
    });
  });

  it("十二款终极各有五种独立特性，固定种子抽出三张互异专属卡", () => {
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
