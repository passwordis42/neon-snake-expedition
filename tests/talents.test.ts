import { describe, expect, it } from "vitest";
import { META, META_GROUPS, META_IDS } from "../src/config/meta";
import { cacheDue, TALENTS, talentValue, type TalentId } from "../src/config/talents";
import { migrateV2, parseV3 } from "../src/save/migrate";
import { crateReport, noteCrate } from "../src/gameplay/runFeedback";

describe("远征天赋", () => {
  it("装甲有九项天赋，其他四组各有六项，芯片槽仍在背包管理，旧档保留已购智慧和蛇魂", () => {
    expect(new Set(META_IDS).size).toBe(META.length);
    expect(META_GROUPS).toHaveLength(5);
    for (const {id} of META_GROUPS) {
      expect(META.filter(m=>m.group===id && !["bag","sockets"].includes(m.id))).toHaveLength(id==='armor'?9:6);
    }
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
      expect(talentValue(id,-1)).toBe(0);
      for (let i=1;i<=node.max;i++) {
        expect(parseFloat(node.display(i))).toBeCloseTo(talentValue(id,i));
        expect(node.cost(i-1)).toBeGreaterThan(0);
        if (i>1) expect(node.cost(i-1)).toBeGreaterThan(node.cost(i-2));
      }
      expect(talentValue(id,node.max+1)).toBe(talentValue(id,node.max));
    }
    expect(talentValue("cruiseDrive",1)).toBe(1);
    expect(talentValue("cruiseDrive",5)).toBe(5);
  });

  it.each(["tailDrive","ramCore"] as const)("%s 按已有等级每级增加 10%，预览和实战一致，价格不变", id=>{
    const node=TALENTS[id];
    expect(node.max).toBe(3);
    expect([0,1,2].map(node.cost)).toEqual([35,65,95]);
    expect([0,1,2,3].map(node.display)).toEqual(["0%","10%","20%","30%"]);
    expect([0,1,2,3,4].map(level=>{
      const save=parseV3({version:3,meta:{[id]:level}});
      return talentValue(id,save.meta[id]);
    })).toEqual([0,10,20,30,30]);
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
