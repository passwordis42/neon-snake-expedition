import {describe,expect,it} from "vitest";
import {BASE_WEAPON_IDS,type WeaponId} from "../src/config/weapons";
import type {Seg} from "../src/engine/Game";
import {cardMod,collectCopy,grantMod,rollGun} from "../src/gameplay/armament";
import {mulberry32} from "../src/gameplay/r8";
import {rollRewards} from "../src/gameplay/rewards";
import {isSupplyCard} from "../src/gameplay/supply";
import {applyUpgrade,makeCard,modSummary,type Tier} from "../src/gameplay/weaponMods";

function gun(weaponId:WeaponId,id:number,grade:Tier,special:number) {
  return {id,kind:"weapon",weaponId,weaponLv:10,hp:50,maxHp:50,grade,
    mods:{damage:0,rate:0,range:0,special}} as Seg;
}

describe("基础武器品质和专属改装分开成长",()=>{
  it.each(BASE_WEAPON_IDS)("%s 合成传奇保留变种与两阶专属，之后可继续升至三阶",id=>{
    for (const grade of [0,1,2] as const) {
      const g=gun(id,1,grade,2);
      expect(applyUpgrade(g,makeCard(g,"special",3))).toBe(false);
      expect(modSummary(g)).toContain("2/2");
    }
    const a=gun(id,1,2,1),b=gun(id,2,2,1);
    b.mods!.variant=4;
    expect(collectCopy([a,b],a,1)).toEqual([b]);
    expect(a).toMatchObject({grade:3,weaponLv:19,mods:{special:2,variant:4}});
    expect(modSummary(a)).toContain("2/3");
    const pool=[gun(id,3,0,0),gun("stormgun",4,3,0),{...gun(id,5,3,0),trial:true},a];
    for(let n=0;n<12;n++) {
      const cards=rollRewards(pool,{},0,n%2?3:4,true,mulberry32(n));
      expect(cards[0]).toMatchObject({id:"1",weaponId:id,stat:"special"});
      expect(cards[0].name).toContain("3/3");
      expect(cards.map(c=>c.k)).toEqual(expect.arrayContaining(["global","utility"]));
    }
    expect(applyUpgrade(a,makeCard(a,"special",0))).toBe(true);
    expect(a).toMatchObject({grade:3,weaponLv:20,mods:{special:3,variant:4}});
    expect(applyUpgrade(a,makeCard(a,"special",3))).toBe(false);
    expect(rollRewards([a],{},0,3,true,()=>0).some(c=>c.stat==="special")).toBe(false);
  });

  it("商店以目标蛇节判断上限，词条不能越级或覆盖已有变种",()=>{
    const low=gun("laser",1,1,2),high=gun("laser",2,3,2);
    const draw=(grade:Tier)=>Array.from({length:100},(_,i)=>
      rollGun("laser",[low,high],0,0,()=>i/100,undefined,grade));
    const cards=draw(3),spec=cards.find(c=>c.stat==="special")!,variant=cards.find(c=>c.stat==="variant")!;
    expect(cards.every(isSupplyCard)).toBe(true);
    expect(isSupplyCard({...variant,grade:1})).toBe(false);
    expect(draw(1).some(c=>c.stat==="special"||c.stat==="variant")).toBe(false);
    expect(cardMod(spec,low).stat).toBe("damage");
    expect(cardMod(spec,high).name).toContain("3/3");
    expect(grantMod(high,spec,false)).toBe(true);
    expect(grantMod(high,variant,false)).toBe(true);
    expect(high.mods).toMatchObject({special:3,variant:4});
    expect(cardMod(variant,high).stat).toBe("damage");
    expect(draw(3).some(c=>c.stat==="special"||c.stat==="variant")).toBe(false);
  });
});
