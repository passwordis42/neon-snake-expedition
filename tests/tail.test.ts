import { describe, it, expect } from "vitest";
import { TAIL_IDS, newSwing, newTail, swingTurn, tailStats } from "../src/gameplay/tail";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import { signature } from "../src/gameplay/signature";
import { superTraits } from "../src/gameplay/superTraits";
import { airPose, tickWing, wingmates } from "../src/engine/airWing";
import type { Game, Seg, Enemy } from "../src/engine/Game";

describe("后期近战", () => {
  it("按进度解锁一个尾武槽，续档不会提前开放新装备", () => {
    const full = newTail(20);
    for(const id of TAIL_IDS) expect(newTail(20,{...full,id}).id).toBe(id);
    expect(newTail(20,{...newTail(4),id:"hammer"}).id).toBe("blade");
    expect(newTail(15,{id:"hammer",power:99,wave:-1})).toMatchObject({id:"hammer",power:4,wave:0});
    expect(newTail(14,{id:"hammer"}).id).toBe("blade");
    expect(newTail(5,{id:"saber"}).id).toBe("saber");
  });
  it("蛇越长越容易触发，单向持续旋转、短蛇和迟到的反向不发剑气", () => {
    const rig={...newTail(20),wave:2};
    const short=tailStats(rig,4), long=tailStats(rig,16);
    expect(long.reach).toBeGreaterThan(short.reach);
    expect(long.damage).toBeGreaterThan(short.damage);
    expect(long.angle).toBeLessThan(tailStats(rig,8).angle);
    const test=(length:number,angles:number[])=>{
      const st=newSwing(3,0);
      return angles.map((deg,i)=>swingTurn(st,Math.atan2(Math.sin(3+deg*Math.PI/180),Math.cos(3+deg*Math.PI/180)),(i+1)*.08,tailStats(rig,length)));
    };
    expect(test(20,[15,30,15,0,30,0])).toEqual([false,false,false,true,false,false]);
    expect(test(20,[30,...Array(22).fill(30),0])).not.toContain(true);
    expect(test(8,[30,0])).not.toContain(true);
    expect(test(8,[55,0])).toContain(true);
    expect(test(4,[55,0])).not.toContain(true);
    expect(test(16,Array.from({length:50},(_,i)=>i*30))).not.toContain(true);
  });
  it("20 种专属都显示两档，新增飞行配方与母舰无共享材料",()=>{
    for(const id of BASE_WEAPON_IDS) {
      expect(signature(id,1).name).toBeTruthy();
      expect(signature(id,1).desc).not.toBe(signature(id,2).desc);
    }
    expect(EVOS.find(e=>e.to==="valkyrie")).toMatchObject({a:"swift",b:"sawwing",c:"maul"});
    expect(superTraits("valkyrie")).toHaveLength(5);
  });
  it.each(["kestrel","harrier","kite","swift","sawwing","maul"] as const)("%s 编队独立追敌，切换型号后无旧僚机",id=>{
    const s={id:5,weaponId:id,x:1000,y:1000,aim:0,ang:0,mods:{range:0,rate:0,damage:0,special:1}} as Seg;
    const targets=[{x:1220,y:1000},{x:1000,y:1220},{x:780,y:1000}].map(o=>({...o,r:14})) as Enemy[];
    const g={run:{runT:0},settings:{reduceMotion:true},enemies:targets,nearest:()=>targets[0],globalRange:()=>1} as unknown as Game;
    tickWing(g,s,1/60);
    expect(wingmates(s)).toHaveLength(1);
    s.mods!.special=2;
    for(let i=0;i<120;i++)tickWing(g,s,1/60);
    expect(wingmates(s)).toHaveLength(2);
    [s,...wingmates(s)].forEach((unit,i)=>{
      const p=airPose(g,unit);
      expect(Math.hypot(targets[i].x-p.x,targets[i].y-p.y)).toBeLessThan(140);
    });
    s.weaponId="valkyrie";
    tickWing(g,s,1/60);
    expect(wingmates(s)).toHaveLength(0);
  });
});
