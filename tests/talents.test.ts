import { describe, expect, it } from "vitest";
import { META, META_GROUPS, META_IDS } from "../src/config/meta";
import { cacheDue, TALENTS, talentValue, type TalentId } from "../src/config/talents";
import { migrateV2, parseV3 } from "../src/save/migrate";
import { crateReport, noteCrate } from "../src/gameplay/runFeedback";

describe("远征天赋", () => {
  it("五组天赋覆盖旧项目与两种近战强化，芯片槽仍在背包管理，旧档保留已购智慧和蛇魂", () => {
    expect(new Set(META_IDS).size).toBe(META.length);
    expect(META_GROUPS).toHaveLength(5);
    for (const {id} of META_GROUPS) {
      expect(META.filter(m=>m.group===id && !["bag","sockets"].includes(m.id)).length)
        .toBeGreaterThanOrEqual(id==="armor"?9:id==="fire"?8:6);
    }
    expect(META.filter(m=>m.group==="fire").map(m=>m.id)).toEqual(expect.arrayContaining(["tailRate","tailHaste"]));
    for (const read of [parseV3,migrateV2]) {
      const old=read({version:3, souls:400, meta:{xp:3,hp:2,armory:6,bag:1,sockets:3}});
      expect(old).toMatchObject({souls:400,meta:{xp:3,hp:2,armory:6,bag:1,sockets:3}});
      expect(Object.keys(TALENTS).every(id=>old.meta[id]===0)).toBe(true);
      const maxed=read({version:3,meta:Object.fromEntries(META_IDS.map(id=>[id,999]))});
      for (const node of META) expect(maxed.meta[node.id]).toBe(node.max);
    }
  });

  it("每项新天赋等级和费用递增，预览与生效数值一致，不受非法等级放大", () => {
    for (const id of Object.keys(TALENTS) as TalentId[]) {
      const node=TALENTS[id];
      expect(talentValue(id,-1)).toBe(node.initial);
      for (let i=1;i<=node.max;i++) {
        expect(parseFloat(node.display(i))).toBeCloseTo(talentValue(id,i));
        expect(node.cost(i-1)).toBeGreaterThan(0);
        if (i>1) expect(node.cost(i-1)).toBeGreaterThan(node.cost(i-2));
      }
      expect(talentValue(id,node.max+1)).toBe(talentValue(id,node.max));
    }
    expect(talentValue("cruiseDrive",1)).toBe(2);
    expect(talentValue("cruiseDrive",5)).toBe(10);
  });

  it("战地补给的缺件追踪从两倍升到五倍，旧档未购为两倍，等级与费用计入局外存档", () => {
    const node=TALENTS.tracking;
    expect(node.group).toBe("tactics");
    expect([0,1,2].map(node.cost)).toEqual([30,60,90]);
    expect([0,1,2,3].map(node.display)).toEqual(["2 倍","3 倍","4 倍","5 倍"]);
    expect([undefined,1,2,3,99].map(tracking=>talentValue("tracking",
      parseV3({version:3,meta:{tracking}}).meta.tracking))).toEqual([2,3,4,5,5]);
  });

  it("冲刺默认减伤 50%，机动天赋每级提高 10 个百分点，错误或旧存档不能越界", () => {
    const node = TALENTS.dashGuard;
    expect(node.group).toBe("motion");
    expect(node.max).toBe(3);
    expect([0,1,2,3].map(node.display)).toEqual(["50%","60%","70%","80%"]);
    expect([NaN,-1,0,1,2,3,99].map(level => talentValue("dashGuard",level))).toEqual([50,50,50,60,70,80,80]);
    expect(talentValue("dashGuard",parseV3({version:3,meta:{}}).meta.dashGuard)).toBe(50);
  });

  it.each(["tailDrive","ramCore"] as const)("%s 按已有等级每级增加 10%，预览和实战一致，逐级按原价折算", id=>{
    const node=TALENTS[id];
    expect(node.max).toBe(3);
    expect([0,1,2].map(node.cost)).toEqual([26,49,71]);
    expect([0,1,2,3].map(node.display)).toEqual(["0%","10%","20%","30%"]);
    expect([0,1,2,3,4].map(level=>{
      const save=parseV3({version:3,meta:{[id]:level}});
      return talentValue(id,save.meta[id]);
    })).toEqual([0,10,20,30,30]);
  });

  it("进化树按每级原价的 75% 四舍五入，芯片页和老档已购等级保持原样",()=>{
    const node=(id:string)=>META.find(m=>m.id===id)!;
    const costs=(id:string)=>Array.from({length:node(id).max}, (_,lv)=>node(id).cost(lv));
    expect(costs("luck")).toEqual([26,53,79,105,131]);
    expect(costs("dmg")).toEqual([30,56,83,109,135]);
    expect(costs("supply")).toEqual([38,75]);
    expect(costs("revive")).toEqual([188]);
    expect(costs("bag")).toEqual([12]);
    expect(costs("sockets")).toEqual([50,100,150,200,250]);
    expect(node("luck").display?.(5)).toBe("+30%");
    expect(parseV3({version:3,meta:{luck:4,armory:7},souls:123})).toMatchObject({meta:{luck:4,armory:7},souls:123});
  });

  it("额外武器箱每级恰好多一箱，避开首波和首领，独立计入投放和拾取", () => {
    for (let level=0;level<=4;level++) {
      const waves=Array.from({length:100},(_,i)=>i).filter(w=>cacheDue(w,level));
      expect(waves).toEqual([1,6,11,16].slice(0,level));
    }
    const run={};
    noteCrate(run,"reserve","spawned");
    noteCrate(run,"reserve","picked");
    expect(crateReport(run)).toContain("天赋空投 1/1");
  });
});
