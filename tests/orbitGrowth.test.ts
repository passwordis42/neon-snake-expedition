import { describe, expect, it } from "vitest";
import type { Seg } from "../src/engine/Game";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import { cardMod, collectCopy, grantMod, gunStats, rollGun } from "../src/gameplay/armament";
import { inspectWeaponCard, inspectWeaponHtml } from "../src/gameplay/r10";
import { mulberry32 } from "../src/gameplay/r8";
import { rollRewards } from "../src/gameplay/rewards";
import { isSupplyCard } from "../src/gameplay/supply";
import { applyUpgrade, makeCard, modSummary, rollLevelDraft, statsFor } from "../src/gameplay/weaponMods";

function mount(id=1) {
  return {id, kind:"weapon",weaponId:"blade", grade:0, weaponLv:1,hp:95,maxHp:95} as Seg;
}

describe("回旋刃外环扩径",()=>{
  it("取代回旋刃的射程选项，混合强化池、武器箱与货架都能抽到，其他武器不出现",()=>{
    for (const id of [...BASE_WEAPON_IDS,...EVOS.map(e=>e.to)]) {
      expect(statsFor(id).includes("orbit")).toBe(id==="blade");
      expect(gunStats(id,3).includes("orbit")).toBe(id==="blade");
    }
    expect(statsFor("blade")).not.toContain("range");
    const s=mount();
    const rng=mulberry32(935);
    const draw=()=>Array.from({length:75},()=>[
      ...rollRewards([s],{},0,3,true,rng),
      ...rollLevelDraft({segs:[s],n:3,rng}),
      rollGun("blade",[s],0,0,rng),
    ].map(c=>c.stat));
    const rolls=draw();
    for (const [start,end] of [[0,3],[3,6],[6,7]]) expect(rolls.flatMap(r=>r.slice(start,end))).toContain("orbit");
    const fake={...s,weaponId:"boomerang"} as Seg;
    expect(applyUpgrade(fake,makeCard(fake,"orbit",3))).toBe(false);
    expect(applyUpgrade(s,makeCard(s,"range",0))).toBe(false);
    expect(applyUpgrade({...s,weaponId:"thousand"},makeCard({...s,weaponId:"thousand"},"orbit",3))).toBe(false);
  });

  it("四档卡按基础外圈直径加成，独立于刃宽、射程和变种",()=>{
    for(const tier of [0,1,2,3] as const){
      const s=mount();
      const card={kind:"weapon",id:"blade",grade:tier,stat:"orbit"} as const;
      const amount=[15,25,35,50][tier];
      expect(isSupplyCard(card)).toBe(true);
      expect(cardMod(card,s).desc).toContain("外圈直径 +"+amount+"%");
      expect(grantMod(s,card,true)).toBe(true);
      expect(modSummary(s)).toBe("外圈直径 +"+amount+"%");
      expect(s.mods).toMatchObject({area:0, range:0, orbit:amount});
      const detail={id:"blade" as const,mods:s.mods};
      expect(inspectWeaponCard(detail)).toMatchObject({range:String(Math.round(156*(1+amount/100))),area:"20"});
      expect(inspectWeaponHtml(detail)).toContain("外圈直径");
    }
    const info=inspectWeaponCard({id:"blade",mods:{damage:0,rate:0,range:25,orbit:50,variant:4,area:50},perks:{allRange:20}});
    expect(info).toMatchObject({range:"351",area:"30"});
  });

  it("可多次选择，临近上限只显示剩余额度，叠满后停止发卡，三合一也不能突破",()=>{
    const s=mount();
    for(const tier of [3,2] as const) expect(applyUpgrade(s,makeCard(s,"orbit",tier))).toBe(true);
    const card=makeCard(s,"orbit",3);
    expect(card.desc).toContain("+15%");
    expect(applyUpgrade(s,card)).toBe(true);
    expect(applyUpgrade(s,makeCard(s,"orbit",3))).toBe(false);
    expect(s.mods!.orbit).toBe(100);
    const rng=mulberry32(935);
    for(let i=0;i<100;i++){
      expect(rollRewards([s],{},0,4,true,rng).some(c=>c.stat==="orbit")).toBe(false);
      expect(rollLevelDraft({segs:[s],n:4,rng}).some(c=>c.stat==="orbit")).toBe(false);
      expect(rollGun("blade",[s],0,0,rng).stat).not.toBe("orbit");
    }
    const peer=mount(2);
    expect(applyUpgrade(peer,makeCard(peer,"orbit",2))).toBe(true);
    collectCopy([s,peer],s,3);
    expect(s.grade).toBe(1);
    expect(s.mods!.orbit).toBe(100);
  });
});
