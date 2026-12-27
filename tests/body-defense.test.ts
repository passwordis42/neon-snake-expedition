import { describe, expect, it } from "vitest";
import { bodyDefense, syncBodyDefense } from "../src/gameplay/bodyDefense";
import { applyUpgrade, makeCard } from "../src/gameplay/weaponMods";
import { collectCopy } from "../src/gameplay/armament";
import { FUSION, heavyMaxHp, normalMaxHp, weaponMaxHp } from "../src/config/segments";
import { planFusionById } from "../src/gameplay/fusion";
import type { Seg } from "../src/engine/Game";

const levels = { bodyArmor:3, bodyShield:3, bodyHealth:3 };
const maxed = bodyDefense(15, levels);
describe("蛇身防御", ()=>{
  it("第一章无增量，第二章起按章节增加，上限为四章，三项可单独投资", ()=>{
    expect(bodyDefense(18,{})).toEqual({armor:0,hp:0,shield:0});
    expect([0,4,5,9,10,14,15,19,20,99].map(w => bodyDefense(w,levels))).toEqual(
      [0,0,1,1,2,2,3,3,3,3].map(k=>({armor:k?3:0,hp:12*k,shield:6*k}))
    );
    expect(bodyDefense(15,{bodyArmor:1})).toEqual({armor:1,hp:0,shield:0});
    expect(bodyDefense(15,{bodyHealth:2})).toEqual({armor:0,hp:24,shield:0});
    expect(bodyDefense(15,{bodyShield:2})).toEqual({armor:0,hp:0,shield:12});
  });

  it("跨章与旧档按当前生命和蓝盾比例增加，不影响蛇头，不重启停机节",()=>{
    const base={hp:40,maxHp:80,shield:5,shieldMax:20,hpLag:60};
    const head={...base,kind:"head" as const};
    const unit={...base,kind:"support" as const};
    const off={...base,kind:"ultimate" as const,hp:0,shield:0,paralyzed:true};
    const cells=[head,unit,off];
    for (const w of [5,10,10,15,15,25]) syncBodyDefense(cells,bodyDefense(w,levels));
    expect(head).toEqual({...base,kind:"head"});
    expect(unit).toMatchObject({hp:58,maxHp:116,shield:9.5,shieldMax:38,hpLag:87});
    expect(off).toMatchObject({maxHp:116,hp:0,shield:0,paralyzed:true});
  });

  it("改装升级和同型号合并保留天赋增量，释放的空节不丢失增量",()=>{
    const gun=(id:number)=>({id, kind:"weapon", weaponId:"blaster", weaponLv:1, grade:0,
      hp:weaponMaxHp(1),maxHp:weaponMaxHp(1),shield:5,shieldMax:5} as Seg);
    const a=gun(1), b=gun(2);
    syncBodyDefense([a,b],maxed);
    for(const s of [a,b]) expect(applyUpgrade(s,makeCard(s,"damage",0))).toBe(true);
    expect(a.maxHp).toBe(weaponMaxHp(2)+36);
    collectCopy([a,b],a,15);
    expect(a).toMatchObject({weaponLv:3,maxHp:weaponMaxHp(3)+36});
    expect(b).toMatchObject({kind:"normal",hp:normalMaxHp(15)+36,shieldMax:23});
  });

  it("重甲超频只叠加一次生命天赋",()=>{
    const cells=Array.from({length:FUSION.heavyCap+4},(_,id)=>({
      id,kind:id===0?"head" as const:id<=FUSION.heavyCap?"heavy" as const:"normal" as const,
      hp:heavyMaxHp(15),maxHp:heavyMaxHp(15),overclock:0,
    }));
    syncBodyDefense(cells,maxed);
    const plan=planFusionById(cells,15,true)!;
    const upgraded=plan.segs.find(s=>s.id===plan.overclockId)!;
    expect(upgraded).toMatchObject({hp:heavyMaxHp(15,1)+36,maxHp:heavyMaxHp(15,1)+36});
  });
});
