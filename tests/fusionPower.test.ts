import { describe, expect, it } from "vitest";
import { EVOS, FUSION_LEVEL, ingredients, weaponDamage, type WeaponId } from "../src/config/weapons";
import type { Seg } from "../src/engine/Game";
import { fusionLabel, fusionPoints, fusionScale, validFusionPoints } from "../src/gameplay/fusionPower";
import { inspectWeaponCard } from "../src/gameplay/r10";
import { newTail } from "../src/gameplay/tail";
import { fusionParts, fusionPreview, fusionSnapshot } from "../src/gameplay/weaponFusion";
import { weaponTuning } from "../src/gameplay/weaponMods";
import { readCheckpoint, writeCheckpoint, RESUME_KEY } from "../src/save/expedition";
import { defaultSave } from "../src/save/migrate";

function mount(id:number, weaponId:WeaponId|null, grade=0): Seg {
  return { id, weaponId, grade, kind:weaponId?"weapon":"head", hp:60, maxHp:80, coreCapacity:40,
    shield:12, shieldMax:16, radius:18, cd:0, weaponLv:FUSION_LEVEL } as Seg;
}

describe("材料品质决定合体基础伤害",()=>{
  it.each(EVOS.map(ev=>[ev.to,ev] as const))("%s 的全部 64 种三件品质组合逐点增伤，预览、详情和实战一致",(_,ev)=>{
    const base=inspectWeaponCard({id:ev.to});
    const labels=["+0%","+11.1%","+22.2%","+33.3%","+44.4%","+55.6%","+66.7%","+77.8%","+88.9%","+100%"];
    for(let n=0;n<64;n++){
      const grades=[n>>4,(n>>2)&3,n&3];
      const points=grades[0]+grades[1]+grades[2];
      const guns=ingredients(ev).map((id,i)=>mount(i+2,id,grades[i]));
      const preview=fusionPreview([mount(1,null),...guns],ev,3,6)!;
      expect(preview.points).toBe(points);
      const snap = fusionSnapshot(fusionParts(guns,ev)!);
      expect(snap.points).toBe(points);
      expect(snap.materials).toEqual(guns.map(s=>({id:s.weaponId,grade:s.grade})));
      expect(preview.materials).toEqual(grades.map((grade,i)=>({index:i+1,grade})));
      expect(weaponTuning({fusionPoints:points}).dmg).toBeCloseTo((9+points)/9,10);
      const info=inspectWeaponCard({id:ev.to,fusionPoints:points,perks:{allDamage:25}});
      const expected=weaponDamage(ev.to,1)*(9+points)/9*1.25;
      expect(Math.abs(info.damage-expected)).toBeLessThanOrEqual(0.05+1e-9);
      expect(info.active).toContain("合体基础伤害 "+labels[points]);
      expect(info).toMatchObject({interval:base.interval,rotation:base.rotation,range:base.range,area:base.area});
    }
  });

  it("同型材料只选正式满级、品质最高、位置最靠前的一件，预览不改变现有装配",()=>{
    const ev=EVOS[0];
    const [a,b,c]=ingredients(ev);
    const segs=[mount(1,null),mount(2,a,0),{...mount(3,a,3),trial:true},
      {...mount(4,a,3),weaponLv:9},mount(5,b,2),mount(6,c,1),mount(7,a,2),mount(8,a,2)];
    const before=structuredClone(segs);
    const info=fusionPreview(segs,ev,9,9)!;
    expect(info.points).toBe(5);
    expect(info.materials.map(p=>p.index)).toEqual([6,4,5]);
    expect(info.after.used).toBe(info.before.used-2);
    expect(segs).toEqual(before);
    const copy = structuredClone(segs);
    const parts = fusionParts(copy,ev)!;
    const snap = fusionSnapshot(parts);
    Object.assign(parts.main,{weaponId:ev.to,grade:undefined});
    expect(snap).toEqual({points:5,materials:[{id:a,grade:2},{id:b,grade:2},{id:c,grade:1}]});
    expect(fusionParts([...segs,mount(9,ev.to)],ev)).toBeUndefined();
    expect(fusionParts(segs.filter(s=>s.weaponId!==c),ev)).toBeUndefined();
  });

  it("失效点数不触发伤害加成，缺少材料不能用多余的品质补足",()=>{
    for(const points of [undefined,-1,1.5,10,Infinity,NaN]){
      expect(validFusionPoints(points)).toBe(0);
      expect(fusionScale(points)).toBe(1);
      expect(fusionLabel(points)).toBe("+0%");
    }
    expect(fusionPoints([{grade:3},{grade:3}])).toBe(0);
    expect(fusionPoints([{grade:3},{grade:-1},{}])).toBe(3);
  });

  it.each([5,6])("版本 %i 的旧合体没有品质点时沿用基础伤害，新合体及特性跨两次读档保留",version=>{
    const save=defaultSave();
    save.stats.runs=1;
    const ultimate=(id:number,weaponId:WeaponId,points?:number)=>({
      ...mount(id,weaponId,3), kind:"ultimate",fusionPoints:points, copies:2,
      mods:{damage:70,rate:20,range:0,variant:4},
    });
    const run={
      char:"neon",protocol:"standard",wave:2,uid:50,gold:35,kills:8,wavesCleared:1,heat:0,runT:24,energy:50,
      level:10,xp:1,nanoArmor:0,overclockMods:0,chips:[],pacts:[],pendingBranches:[],bountyDone:[],
      perks:{allDamage:15},dmgByWeapon:{},chipPulse:{},tail:newTail(),
      segs:[mount(1,null),ultimate(2,"stormgun"),{...ultimate(3,"carrier",7),superTrait:"carrier_escort"},
        ultimate(4,"valkyrie",99),{...mount(5,"blaster",1),fusionPoints:9}],
    };
    const data=new Map([[RESUME_KEY,JSON.stringify({version,stage:"wave",run})]]);
    const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}} as Storage;
    for(let i=0;i<2;i++){
      const point=readCheckpoint(store,save)!;
      expect(point.run.perks.allDamage).toBe(15);
      const [,old,carrier,invalid,normal]=point.run.segs;
      expect(weaponTuning(old).dmg).toBe(1);
      expect(carrier).toMatchObject({fusionPoints:7,weaponLv:1,superTrait:"carrier_escort"});
      expect(weaponTuning(carrier).dmg).toBeCloseTo(16/9);
      for(const ult of [old,carrier,invalid]){
        expect([ult.mods,ult.grade,ult.copies]).toEqual([undefined,undefined,undefined]);
      }
      expect(invalid.fusionPoints).toBe(0);
      expect(normal.fusionPoints).toBeUndefined();
      expect(normal.grade).toBe(1);
      expect(writeCheckpoint(store,point)).toBe(true);
    }
  });
});
