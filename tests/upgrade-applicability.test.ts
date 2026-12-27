import { expect, it } from "vitest";
import { BASE_WEAPON_IDS, type WeaponId } from "../src/config/weapons";
import { gunStats, rollGun } from "../src/gameplay/armament";
import { mulberry32 } from "../src/gameplay/r8";
import { rollRewards } from "../src/gameplay/rewards";
import { isSupplyCard, normalizeSupplyOffers } from "../src/gameplay/supply";
import { applyUpgrade, makeCard, rollLevelDraft, statsFor, weaponTuning } from "../src/gameplay/weaponMods";

const direct:WeaponId[]=["blaster","sniper","shotgun","kestrel"];
const gun=(weaponId:WeaponId,id=1)=>({weaponId,id,weaponLv:1,hp:40,maxHp:40,
  mods:{damage:0,rate:0,range:0,variant:4 as const,special:2}});

it("二十把基础武器按攻击方式过滤范围和射程，所有品质共用同一套规则",()=>{
  for (const id of BASE_WEAPON_IDS) {
    const area=!direct.includes(id);
    expect(statsFor(id).includes("area"),id).toBe(area);
    expect(statsFor(id).includes("range"),id).toBe(!["mine","shockwave","blade"].includes(id));
    for(const grade of [0,1,2,3] as const) {
      expect(gunStats(id,grade).includes("area"),id).toBe(area);
      expect(isSupplyCard({kind:"weapon",id,grade,stat:"area"}),id).toBe(area);
      const s=gun(id);
      expect(applyUpgrade(s,makeCard(s,"area",grade)),id).toBe(area);
    }
  }
});

it("二阶变种也不再抽到弹径，武器箱、商店与经验及清场的四选一都有效",()=>{
  for(const id of direct) {
    const s=gun(id);
    for(let i=0;i<100;i++) {
      const rng=mulberry32(i);
      const hand=rollLevelDraft({segs:[s],n:4,rng});
      expect(new Set(hand.map(c=>c.stat)).size).toBe(4);
      expect(hand.some(c=>c.stat==="area")).toBe(false);
      expect(rollGun(id,[],0,0,rng).stat).not.toBe("area");
      const cards=rollRewards([s],{},0,4,!!(i%2),rng);
      expect(new Set(cards.map(c=>c.key)).size).toBe(4);
      expect(cards.some(c=>c.stat==="area" || c.stat==="allArea")).toBe(false);
    }
  }
});

it("激光、穿透冰锥、连锁、爆炸、近战等可开启全体范围，包括满级和终极武器",()=>{
  const buffs=(id:WeaponId,trial=false)=>{
    const segs=[gun("blaster"),{...gun(id,2),weaponLv:10,trial}];
    const result=new Set();
    for (let i=0;i<100;i++) {
      const [c]=rollRewards(segs,{},0,4,false,()=>(i+.5)/100);
      if (c.k==="global") result.add(c.stat);
    }
    return result;
  };
  for (const id of ["laser","frost","tesla","missile","mine","swift","blade","zero","cluster"] as const)
    expect(buffs(id).has("allArea"),id).toBe(true);
  expect(buffs("laser",true).has("allArea")).toBe(false);
  expect(buffs("sniper")).toEqual(new Set(["allDamage","allRate","allRange"]));
});

it("旧货架的弹径改为同品质火力，已装的弹径照常生效，后续升级不清零",()=>{
  for(const id of direct) {
    const card={kind:"weapon" as const,id,grade:3 as const,stat:"area" as const,sold:true};
    expect(normalizeSupplyOffers([card])).toEqual([{...card,stat:"damage"}]);
    const s={...gun(id),mods:{...gun(id).mods,area:40}};
    expect(applyUpgrade(s,makeCard(s,"rate",0))).toBe(true);
    expect(s.mods.area).toBe(40);
    expect(weaponTuning(s).aoeMul).toBeCloseTo(1.4);
  }
});
