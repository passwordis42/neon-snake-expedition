import { describe, expect, it } from "vitest";
import { addChill, blizzard, chillSpeed, tickChill, type ChillState } from "../src/gameplay/chill";
import { makeCard, applyUpgrade, modSummary, statsFor, rollLevelDraft } from "../src/gameplay/weaponMods";
import { cardMod, grantMod } from "../src/gameplay/armament";
import type { Seg } from "../src/engine/Game";

describe("寒霜积累",()=>{
  it("冻结前逐层减速，冻结时不能续控，刚解冻时有短暂抗性",()=>{
    const e:ChillState={freezeT:0};
    for(let i=1;i<=3;i++) {
      expect(addChill(e,1,.6)).toBe(false);
      expect(chillSpeed(e)).toBeCloseTo(1-i*.12);
      tickChill(e,.9);
    }
    expect(addChill(e,1,.6)).toBe(true);
    expect(e.chill).toBe(0);
    expect(chillSpeed(e)).toBe(0);
    tickChill(e,.5);
    expect(addChill(e,1,1.5)).toBe(false);
    expect(e.freezeT).toBeCloseTo(.1);
    tickChill(e,.1);
    for(let i=0;i<10;i++) addChill(e,2,.6);
    expect(chillSpeed(e)).toBe(1);
    tickChill(e,.56);
    addChill(e,2,.6);
    expect(e.chill).toBe(2);
  });
  it("中断命中后逐层回暖，单击上限两层，首领保持行动",()=>{
    const e:ChillState={freezeT:0,boss:true};
    addChill(e,1000,1.5);
    expect(chillSpeed(e)).toBeCloseTo(.9);
    tickChill(e,2.4);
    expect(e.chill).toBe(1);
    tickChill(e,.6);
    expect(chillSpeed(e)).toBe(1);
    addChill(e,2,1.5);
    addChill(e,2,1.5);
    expect(e.freezeT).toBeCloseTo(.45);
    expect(chillSpeed(e)).toBe(.8);
  });
  it("冰封大招按战斗时间连续四脉冲叠满，暂停不推进",()=>{
    const e:ChillState={freezeT:0};
    blizzard(e);
    tickChill(e,0);
    expect(e.chill).toBe(1);
    tickChill(e,.49);
    expect(e.chill).toBe(3);
    expect(e.freezeT).toBe(0);
    tickChill(e,.11);
    expect(e.freezeT).toBe(5);
  });
  it("同批补给中的目标武器提前叠满时，预览与购买同步转为加伤",()=>{
    const s={id:6,weaponLv:1,weaponId:"frost",grade:1,hp:40,maxHp:40} as Seg;
    const card={kind:"weapon",id:"frost",grade:1,stat:"chillRate"} as const;
    expect(cardMod(card,s).stat).toBe("chillRate");
    s.mods={damage:0,rate:0,range:0,chillRate:100};
    expect(cardMod(card,s).stat).toBe("damage");
    expect(grantMod(s,card,false)).toBe(true);
    expect(s.mods.damage).toBeGreaterThan(0);
    expect(s.mods.chillRate).toBe(100);
  });
  it("凝霜只给冰霜射线，矢量推进只给飞行基础武器，改装随武器保留",()=>{
    expect(statsFor("kestrel")).toContain("flightSpeed");
    expect(statsFor("swift")).toContain("flightSpeed");
    expect(statsFor("frost")).toContain("chillRate");
    expect(statsFor("frost")).not.toContain("flightSpeed");
    expect(statsFor("laser")).not.toContain("chillRate");
    expect(statsFor("carrier")).not.toContain("flightSpeed");
    const s={id:3,weaponLv:1,weaponId:"frost",hp:40,maxHp:40} as Seg;
    expect(applyUpgrade(s,makeCard(s,"flightSpeed",3))).toBe(false);
    expect(applyUpgrade(s,makeCard(s,"chillRate",0))).toBe(true);
    expect(makeCard(s,"chillRate",3).desc).toContain("+65%");
    expect(applyUpgrade(s,makeCard(s,"chillRate",3))).toBe(true);
    expect(applyUpgrade(s,makeCard(s,"chillRate",3))).toBe(false);
    expect(applyUpgrade(s,makeCard(s,"damage",2))).toBe(true);
    expect(modSummary(s)).toContain("寒霜积累 +100%");
    expect(rollLevelDraft({segs:[s],n:4,rng:()=>.98}).some(c=>c.stat==="chillRate")).toBe(false);
  });
});
