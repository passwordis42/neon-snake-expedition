import { drawAftercut } from "../src/engine/tailMotion";
import { describe, it, expect } from "vitest";
import { TAIL_IDS, TAILS, newSwing, newTail, swingTurn, tailStats } from "../src/gameplay/tail";
import { COMBOS } from "../src/engine/tailSkills";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import { signature } from "../src/gameplay/signature";
import { superTraits } from "../src/gameplay/superTraits";
import { airPose, tickWing, wingmates } from "../src/engine/airWing";
import type { Game, Seg, Enemy } from "../src/engine/Game";

describe("后期近战", () => {
  it("只开放机库解锁且出发时已有的尾武，旧档不会凭波次提前借用装备", () => {
    expect(TAIL_IDS).toHaveLength(9);
    expect(new Set(TAIL_IDS.map(id => TAILS[id].skill))).toHaveLength(TAIL_IDS.length);
    for(const id of TAIL_IDS) expect(newTail(TAIL_IDS,{id}).id).toBe(id);
    expect(newTail(TAIL_IDS,{...newTail(),id:"hammer"}).id).toBe("blade");
    expect(newTail(["hammer"],{id:"hammer",power:99,wave:-1})).toMatchObject({id:"hammer",power:4,wave:0});
    expect(newTail([],{id:"hammer"}).id).toBe("blade");
    expect(newTail(["saber"],{id:"saber"}).id).toBe("saber");
    expect(newTail(["saber"], {unlocked:["blade","hammer"],id:"hammer"}).unlocked).toEqual(["blade"]);
    expect(newTail(["hook"], {id:"hook",unlocked:["hook","hook"]}).unlocked).toEqual(["hook"]);
  });
  it("九件尾武初始频率降低 15%，满级接触攻速 +32%、技能冷却速率 +20%，动作不变", () => {
    expect(new Set(TAIL_IDS.map(id=>TAILS[id].period)).size).toBe(TAIL_IDS.length);
    for (const id of TAIL_IDS) {
      const base=tailStats(newTail(TAIL_IDS,{id}),12);
      const max=tailStats(newTail(TAIL_IDS,{id,speed:99}),12);
      expect(TAILS[id].period / base.period).toBeCloseTo(.85, 8);
      expect(TAILS[id].cooldown / base.cooldown).toBeCloseTo(.85, 8);
      expect(max.period).toBeCloseTo(base.period / 1.32, 8);
      expect(max.damage).toBe(base.damage);
      expect(max.cooldown).toBeCloseTo(base.cooldown / 1.20, 8);
      expect(COMBOS[id]).toHaveLength(1);
      expect(COMBOS[id][0].duration).toBeCloseTo(.34);
      expect(COMBOS[id].reduce((t,b)=>t+b.duration,0)+.18).toBeLessThan(max.cooldown);
      expect(max.recovery).toBe(base.recovery);
    }
  });
  it("两类天赋分开生效，与改装按速率相加。短冷却节省秒数更少，单击伤害与蓄能条件不变", () => {
    const saved: Record<string,number> = {};
    for(const id of TAIL_IDS) {
      const rig=newTail(TAIL_IDS,{id}), base=tailStats(rig,12);
      expect(tailStats(rig,12,{})).toEqual(base);
      const first=tailStats(rig,12,{tailRate:1});
      expect(first.period).toBeCloseTo(base.period/1.06,8);
      expect(first.cooldown).toBe(base.cooldown);
      const second=tailStats(rig,12,{tailHaste:1});
      expect(second.cooldown).toBeCloseTo(base.cooldown/1.05,8);
      expect(second.period).toBe(base.period);
      const full=tailStats({...rig,speed:4},12,{tailHaste:6,tailRate:5});
      expect(full.period).toBeCloseTo(base.period/1.62,8);
      expect(full.cooldown).toBeCloseTo(base.cooldown/1.5,8);
      expect(full.damage).toBe(base.damage);
      expect(full.recovery).toBe(base.recovery);
      expect(full.cooldown).toBeGreaterThan(COMBOS[id][0].duration+.18);
      saved[id]=base.cooldown-full.cooldown;
    }
    expect(saved.blade).toBeLessThan(saved.hammer);
  });
  it("延长轴与横扫扩幅独立，六节可学剑气，八节解锁收招回响与反向蓄能",()=>{
    const old = newTail([], {reach:1,wave:2});
    expect(old.arc).toBe(0);
    const narrow = tailStats(old,6);
    const broad = tailStats(newTail([],{...old,arc:99}),6);
    expect(narrow.reach).toBeGreaterThan(tailStats(newTail(),6).reach);
    expect(broad.reach).toBe(narrow.reach);
    expect(broad.radius).toBeCloseTo(narrow.radius*1.45);
    expect(broad.arcBonus).toBeCloseTo(24*Math.PI/180);
    expect(narrow).toMatchObject({echo:false,wave:2,canReverse:false});
    expect(tailStats(old,5).wave).toBe(0);
    expect(tailStats(old,8)).toMatchObject({canReverse:true,echo:true});
  });
  it("蛇越长越容易触发，单向持续旋转、短蛇和迟到的反向不蓄能", () => {
    const rig={...newTail(TAIL_IDS),wave:2};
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
  it.each(["kestrel","kite","swift","sawwing","maul"] as const)("%s 编队独立追敌，切换型号后无旧僚机",id=>{
    const s={id:5,weaponId:id,x:1000,y:1000,aim:0,ang:0,mods:{range:0,rate:0,damage:0,special:1}} as Seg;
    const targets=[{x:1220,y:1000},{x:1000,y:1220},{x:780,y:1000}].map(o=>({...o,r:14})) as Enemy[];
    const g={run:{runT:0},settings:{reduceMotion:true},enemies:targets,nearest:()=>targets[0],globalRange:()=>1,globalArea:()=>1} as unknown as Game;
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

it("收刀残光只随命中位置和时间淡出，不依赖当前蛇身，不参与伤害判定",()=>{
  const marks:number[]=[];
  const pen={
    moveTo(){return pen;},lineTo(){return pen;},closePath(){return pen;},
    fill(style:{alpha:number}){marks.push(style.alpha);return pen;},
  };
  const cut={x:20,y:100,a:0,half:1.4,at:1,color:0x55ffff,radius:89};
  const frame=(time:number,reduceMotion=false)=>{
    marks.length=0;
    const g={fx:pen,settings:{reduceMotion},run:{runT:1+time}} as unknown as Game;
    drawAftercut(g,cut);
    return Math.max(0,...marks);
  };
  expect(frame(-.1)).toBe(0);
  expect(frame(.16)).toBeGreaterThan(frame(.42));
  expect(frame(.42)).toBeGreaterThan(frame(.66));
  expect(frame(.66)).toBeGreaterThan(0);
  expect(frame(.83)).toBe(0);
  expect(frame(.5,true)).toBe(0);
});
