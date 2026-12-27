import { describe, expect, it } from "vitest";
import { WEAPONS, type SynergyMods } from "../src/config/weapons";
import { airPose, fireWing, recallWing, tickWing, wingmates } from "../src/engine/airWing";
import { away, sortieLabel } from "../src/engine/bomber";
import type { Enemy, Game, Seg } from "../src/engine/Game";
import { cardMod, rollGun } from "../src/gameplay/armament";
import { applyUpgrade, makeCard, statsFor, type WeaponMods } from "../src/gameplay/weaponMods";

function sortie(extra:Partial<WeaponMods>={}) {
  const s={id:1,x:970,y:1000,ang:0,cd:0,weaponId:"harrier",weaponLv:1,hp:60,maxHp:60,
    mods:{damage:0,range:0,rate:0,...extra}} as Seg;
  const head={x:1000,y:1000};
  const g={run:{segs:[head,s]},phase:"fight",zones:[],enemies:[]} as unknown as Game;
  const spawn=(x:number,y=1000)=>{
    const enemy={id:g.enemies.length+1,type:"grunt",x,y,r:12,armT:0,hp:500,maxHp:500,dead:false,ang:0,spd:0} as Enemy;
    g.enemies.push(enemy);
    return enemy;
  };
  const launch=(range=420,area=1)=>fireWing(g,s,"harrier",range,34,area,{} as SynergyMods);
  function finish(fps=60) {
    let frames=0;
    for(;away(s)&&frames<10*fps;frames++) tickWing(g,s,1/fps);
    expect(away(s)).toBe(false);
    expect(wingmates(s)).toHaveLength(0);
    return frames/fps;
  }
  return {g,s,head,spawn,launch,finish};
}

describe("鹞式轰炸机的自动追击与弹舱",()=>{
  it("空场、死敌、未入场和射程外目标都不起飞，扩大射程后可追击",()=>{
    const {g,s,spawn,launch,finish}=sortie({special:1});
    expect(WEAPONS.harrier).toMatchObject({range:420,dmg:34,cd:1.4/0.85});
    expect(launch()).toBe(false);
    spawn(1160).dead=true;
    spawn(1190).armT=1;
    spawn(1510);
    expect(launch()).toBe(false);
    expect(away(s)).toBe(false);
    expect(wingmates(s)).toHaveLength(0);
    expect(g.zones).toHaveLength(0);
    expect(launch(600)).toBe(true);
    finish();
    expect(g.zones).toHaveLength(2);
    expect(g.zones.every(z=>Math.abs(z.x-1510)<10)).toBe(true);
  });

  it.each([5,30,60,120])("%i FPS 下优先追击密集敌群，投一枚后返回移动挂架",fps=>{
    const {g,s,head,spawn,launch,finish}=sortie();
    spawn(1060);
    for(const x of [1240,1250,1260]) spawn(x,1090);
    expect(launch()).toBe(true);
    expect(airPose(g,s)).toMatchObject({x:s.x,y:s.y});
    expect(sortieLabel(s)).toBe("追击");
    expect(launch()).toBe(false);
    tickWing(g,s,.1);
    expect(g.zones).toHaveLength(0);
    const pos=airPose(g,s);
    expect(pos.x).toBeGreaterThan(s.x);
    expect(pos.y).toBeGreaterThan(s.y);
    tickWing(g,s,0);
    expect(airPose(g,s)).toEqual(pos);
    for(let n=0;n<fps*3 && g.zones.length===0;n++) tickWing(g,s,1/fps);
    expect(g.zones).toHaveLength(1);
    const [z]=g.zones;
    expect(z).toMatchObject({kind:"harrier",r:72,blast:34});
    expect(Math.hypot(z.x-1250,z.y-1090)).toBeLessThan(24);
    expect(sortieLabel(s)).toBe("返航");
    head.x+=120; head.y-=155;
    s.x+=120; s.y-=155;
    finish(fps);
    expect(airPose(g,s)).toMatchObject({x:s.x,y:s.y});
    expect(g.zones).toHaveLength(1);
  });

  it.each([0,15,24,36,50])("飞速加成 %i%% 时，出击和返回静止或移动挂架的实际速度一致",flightSpeed=>{
    const {g,s,spawn,launch,finish}=sortie({flightSpeed});
    spawn(s.x+300,s.y+180);
    expect(launch()).toBe(true);
    const measure=()=>{
      const from=airPose(g,s);
      tickWing(g,s,.1);
      const to=airPose(g,s);
      return Math.hypot(to.x-from.x,to.y-from.y)/.1;
    };
    const outbound=measure();
    expect(outbound).toBeCloseTo(301*(1+flightSpeed/100));
    for(let i=0;i<90 && !g.zones.length;i++) tickWing(g,s,1/60);
    expect(sortieLabel(s)).toBe("返航");
    expect(measure()).toBeCloseTo(outbound);
    s.y-=24;
    expect(measure()).toBeCloseTo(outbound);
    finish();
  });

  it("满载分两次投放，追踪移动敌人并预判落点",()=>{
    const {g,s,spawn,launch,finish}=sortie({bombLoad:1});
    const target=spawn(1230);
    target.ang=Math.PI/2;
    target.spd=80;
    expect(launch()).toBe(true);
    const ahead:number[]=[];
    for(let frame=0;frame<240 && g.zones.length<2;frame++) {
      target.y+=target.spd/60;
      tickWing(g,s,1/60);
      if(g.zones.length>ahead.length) {
        ahead.push(g.zones[ahead.length].y-target.y);
        if(ahead.length===1) expect(sortieLabel(s)).toBe("投弹 1/2");
      }
    }
    finish();
    expect(g.zones).toHaveLength(2);
    expect(g.zones[1].y).toBeGreaterThan(g.zones[0].y);
    expect(ahead[1]).toBeGreaterThan(0);
    expect(ahead[1]).toBeLessThanOrEqual(80*g.zones[1].t+1);
  });

  it("目标消失时不向空地投弹，返航或切图均回收僚机",()=>{
    const {g,s,spawn,launch,finish}=sortie({special:2,bombLoad:1});
    const target=spawn(1250);
    expect(launch()).toBe(true);
    tickWing(g,s,.2);
    target.dead=true;
    finish();
    expect(g.zones).toHaveLength(0);
    spawn(1240);
    expect(launch()).toBe(true);
    tickWing(g,s,.1);
    const mates=wingmates(s);
    expect(mates).toHaveLength(2);
    recallWing(s);
    expect(away(s)).toBe(false);
    expect(mates.every(m=>!away(m))).toBe(true);
    expect(wingmates(s)).toHaveLength(0);
    expect(g.zones).toHaveLength(0);
  });

  it("原目标移除后改追附近敌人，追不上高速目标也会回收",()=>{
    const {g,s,spawn,launch,finish}=sortie();
    spawn(1180);
    expect(launch()).toBe(true);
    tickWing(g,s,.22);
    g.enemies=[];
    spawn(1100,1150);
    finish();
    expect(g.zones).toHaveLength(1);
    expect(g.zones[0]).toMatchObject({x:1100,y:1150});
    g.enemies=[];
    g.zones=[];
    const escape=spawn(1200);
    expect(launch()).toBe(true);
    for(let frame=0;frame<420 && away(s);frame++) {
      escape.x+=12;
      tickWing(g,s,1/60);
    }
    expect(away(s)).toBe(false);
    expect(g.zones).toHaveLength(0);
  });

  it("双联挂架将威力合并到每次投放，旧版扩容也不会突破两枚",()=>{
    const {g,s,spawn,launch,finish}=sortie({bombLoad:8,variant:4});
    s.twin=true;
    spawn(1200);
    expect(launch()).toBe(true);
    finish();
    expect(g.zones).toHaveLength(2);
    expect(g.zones.every(z=>z.blast===68 && z.r===108)).toBe(true);
  });

  it("扩编后各机独立出击，满载每机最多两枚，增压航弹仅扩大爆炸范围",()=>{
    const mods={special:2,variant:4 as const,bombLoad:1};
    const base=sortie(mods), fast=sortie({...mods,flightSpeed:50});
    for(const {g,s,spawn,launch} of [base,fast]) {
      spawn(1230);spawn(970,1260);spawn(710);
      expect(launch(550,1.5)).toBe(true);
      expect(wingmates(s)).toHaveLength(2);
      expect(g.zones).toHaveLength(0);
    }
    expect(fast.finish()).toBeLessThan(base.finish());
    for(const {g} of [base,fast]) {
      expect(g.zones).toHaveLength(6);
      expect(g.zones.every(z=>z.r===162)).toBe(true);
      expect(g.zones.filter(z=>z.blast===34)).toHaveLength(2);
      expect(g.zones.filter(z=>z.blast===34*.6)).toHaveLength(4);
      expect(new Set(g.zones.map(z=>z.x)).size).toBeGreaterThan(1);
    }
  });

  it("基础、一阶和二阶的基础半径为 72、90、108，均不额外投弹",()=>{
    for(const variant of [undefined,3,4] as const) {
      const {g,spawn,launch,finish}=sortie({variant});
      spawn(1240);
      expect(launch()).toBe(true);
      finish();
      expect(g.zones).toHaveLength(1);
      expect(g.zones[0]).toMatchObject({blast:34,r:variant===4?108:variant===3?90:72});
    }
  });

  it("扩容弹舱只在鹞式出现，各品质只能增加一枚，升级和补给都不能重复扩容",()=>{
    expect(statsFor("harrier")).toContain("bombLoad");
    expect(statsFor("kestrel")).not.toContain("bombLoad");
    for(const tier of [0,1,2,3] as const) {
      const {s}=sortie();
      const card=makeCard(s,"bombLoad",tier);
      expect(card.desc).toContain("+1 枚");
      expect(applyUpgrade(s,card)).toBe(true);
      expect(s.mods?.bombLoad).toBe(1);
      expect(applyUpgrade(s,makeCard(s,"bombLoad",tier))).toBe(false);
      const rolls=[0,.99];
      const rolled=rollGun("harrier",[s],0,0,()=>rolls.shift()!);
      expect(rolled.stat).not.toBe("bombLoad");
      expect(cardMod({...rolled,stat:"bombLoad"},s).stat).toBe("damage");
    }
  });
});
