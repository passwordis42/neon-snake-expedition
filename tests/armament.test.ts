import {describe,expect,it} from "vitest";
import type {Seg} from "../src/engine/Game";
import {collectCopy,gradeLabel,grantMod,GRADES,rollGun,sameGun} from "../src/gameplay/armament";
import {inspectWeaponCard} from "../src/gameplay/r10";
import type {Tier} from "../src/gameplay/weaponMods";

const gun = (grade:Tier, copies:1|2=1) => ({
  id:grade+1, grade, copies, hp:50, maxHp:50, kind:"weapon", weaponId:"blaster", weaponLv:1,
} as Seg);

describe("武器品质和回收",()=>{
  it("三把同型号同品质才升阶，重复算一张对应词条，其他品质独立保留",()=>{
    const a=gun(0), b=gun(3), segs=[a,b];
    const card={kind:"weapon",id:"blaster",grade:0,stat:"damage"} as const;
    expect(sameGun(segs,card)).toBe(a);
    expect(sameGun(segs,{...card,grade:3})).toBe(b);
    for(let i=0;i<2;i++) {
      expect(grantMod(a,card,false)).toBe(true);
      expect(collectCopy(segs,a,1)).toEqual([]);
      if(!i) expect(gradeLabel(a)).toContain("2/3");
    }
    expect(a).toMatchObject({weaponLv:3,grade:1,copies:1,mods:{damage:28}});
    expect(b).toEqual(gun(3));
  });

  it("连锁升至传奇，保留同款的独立传奇，回收两节并保留投入的改装",()=>{
    const all=[gun(0,2),gun(1,2),gun(2,2),gun(3)];
    for (const s of all) {
      s.weaponLv=4;
      s.mods={damage:14,range:5,rate:6,area:2};
    }
    const a=all[0];
    expect(collectCopy(all,a,5)).toEqual(all.slice(1,3));
    expect(a).toMatchObject({grade:3,copies:1,weaponLv:10,mods:{damage:42,range:15,rate:18,area:6}});
    expect(all[3]).toMatchObject({grade:3,weaponId:"blaster",weaponLv:4});
    for (const s of all.slice(1,3)) expect(s).toMatchObject({weaponId:null,kind:"normal",weaponLv:1});
    expect(collectCopy(all,a,5)).toEqual([]);
    expect(a.grade).toBe(3);
  });

  it("新武器带首条词缀，基础伤害与射速同时提升",()=>{
    const a=gun(3);
    expect(grantMod(a,{kind:"weapon",id:"blaster",grade:3,stat:"area"},true)).toBe(false);
    expect(grantMod(a,{kind:"weapon",id:"blaster",grade:3,stat:"range"},true)).toBe(true);
    expect(a).toMatchObject({weaponLv:1,mods:{range:32,area:0}});
    expect(GRADES.map(g=>g.rate)).toEqual([1,1.04,1.088,1.144]);
    const dps=(grade:Tier)=>Number(inspectWeaponCard({id:"blaster",grade}).dps);
    for (const i of [1,2,3] as const) {
      expect(dps(i)).toBeGreaterThan(dps((i-1) as Tier));
      expect(dps(i)/dps(0)).toBeCloseTo(GRADES[i].rate*GRADES[i].damage,1);
    }
  });

  it("同手第二张同型号卡错开品质和属性",()=>{
    for(const grade of [0,1,2,3] as const) for(let j=0;j<100;j++){
      const b=rollGun("blaster",[],5,5,()=>j/100,{kind:"weapon",id:"blaster",grade,stat:"damage"});
      expect(b.grade).not.toBe(grade);
      expect(b.stat).not.toBe("damage");
    }
  });
});
