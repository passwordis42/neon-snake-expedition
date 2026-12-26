import { describe, expect, it } from "vitest";
import type { Game, Run } from "../src/engine/Game";
import { enterGate, gatePlan } from "../src/engine/chapterRoute";
import { traitSignal } from "../src/engine/traitPad";
import { PathTrail } from "../src/gameplay/path";
import { bayPreview, repairBay } from "../src/gameplay/repairBay";
import { emptyTerrain } from "../src/gameplay/terrain";

function gateArena() {
  const trail = new PathTrail();
  trail.reset(160,200);
  trail.push(200,200);
  return {
    run:{ heading:0, segs:[{x:200,y:200,radius:24},{x:160,y:200,radius:18}] },
    terrain:emptyTerrain(), trail, cam:{}, report(){},
    coil:{ at:{x:180,y:200},unwind:{anchors:[{x:160,y:200}]} },
    hazards:[180,1180].map(v=>({kind:"gate",x:v,y:v,w:40,h:40,pair:1,cd:0})),
    enemies:[], strikes:[], zones:[], bullets:[]
  } as unknown as Game;
}

describe("折跃门的危险预览和实际落点一致",()=>{
  it("避开即将命中的敌弹，整蛇、盘踞锚点与路径同步转移",()=>{
    const g=gateArena();
    g.bullets=[{enemy:true,x:1090,y:1200,r:5,vx:625,vy:0}] as Game["bullets"];
    const entry=g.hazards[0];
    const plan=gatePlan(g,entry)!;
    expect(plan.risky).toBe(true);
    expect(plan.landing).toEqual({x:1292,y:1200});
    expect(enterGate(g,entry)).toBe(true);
    expect(g.cam).toMatchObject(plan.landing!);
    expect(g.hazards.map(h=>h.cd)).toEqual([8,8]);
    expect(g.trail.length).toBe(40);
    expect(g.trail.sampleBehind(40)).toMatchObject({x:1252,y:1200});
    expect(g.run!.segs[1]).toMatchObject({x:1252,y:1200});
    expect(g.coil.unwind!.anchors[0]).toMatchObject({x:1252,y:1200});
  });
  it("封锁时不消耗冷却，解除封锁后可正常通行",()=>{
    const g=gateArena(), entry=g.hazards[0];
    g.zones=[{side:"enemy",x:1200,y:1200,r:260}] as Game["zones"];
    expect(enterGate(g,entry)).toBe(false);
    expect(g.hazards.map(h=>h.cd)).toEqual([0,0]);
    g.zones=[];
    expect(gatePlan(g,entry)?.risky).toBe(false);
    expect(enterGate(g,entry)).toBe(true);
    expect(g.cam).toEqual({x:1200,y:1200});
  });
});

it("维修预览与实际扣费、优先修复停机武器顺序一致，不会用剩料跳修小炮",()=>{
  const pad={x:0,y:0,bay:{paid:false,left:150,wait:0}};
  const gun={kind:"ultimate",weaponId:"storm",maxHp:220,hp:0,paralyzed:true};
  const r={gold:12,ult:30,segs:[{x:0,y:0},{...gun},{...gun},{...gun,kind:"weapon",maxHp:100}]} as unknown as Run;
  expect(bayPreview(r,pad)).toMatchObject({restart:1,disabled:3,cost:"12 金"});
  r.gold=0;
  expect(bayPreview(r,pad)?.cost).toBe("30% 大招");
  expect(repairBay(r,pad,true,.6)).toBe("started");
  expect(r.ult).toBe(0);
  expect(repairBay(r,pad,false,5)).toBe("done");
  expect(r.segs.slice(1).map(s=>s.paralyzed)).toEqual([false,true,true]);
});

it("特性点先存储，存在能强化的合体武器后才亮方向",()=>{
  const h={x:0,y:0}, pad={x:40,y:40};
  expect(traitSignal(h,pad,1,false)).toContain("已存，可稍后使用");
  expect(traitSignal(h,pad,1,false)).not.toContain("特性站");
  expect(traitSignal(h,pad,1,true)).toContain("特性站 ↘");
});
