import { describe, expect, it } from "vitest";
import { type SynergyMods } from "../src/config/weapons";
import { airPose, fireWing, recallWing, tickWing, wingmates } from "../src/engine/airWing";
import { away, sortieLabel } from "../src/engine/bomber";
import type { Game, Seg } from "../src/engine/Game";
import { cardMod, rollGun } from "../src/gameplay/armament";
import { applyUpgrade, makeCard, statsFor, type WeaponMods } from "../src/gameplay/weaponMods";

function sortie(extra:Partial<WeaponMods>={}) {
  const s={id:1,x:970,y:1000,ang:0,cd:0,weaponId:"harrier",weaponLv:1,hp:60,maxHp:60,
    mods:{damage:0,range:0,rate:0,...extra}} as Seg;
  const head={x:1000,y:1000};
  const g={run:{segs:[head,s]},phase:"fight",zones:[],enemies:[],
    nearest:()=>{throw new Error("轰炸机不应索敌");}} as unknown as Game;
  const launch=(range=420,area=1)=>fireWing(g,s,"harrier",range,34,area,{} as SynergyMods);
  function finish(fps=60) {
    let frames=0;
    for(;away(s)&&frames<10*fps;frames++) tickWing(g,s,1/fps);
    expect(away(s)).toBe(false);
    expect(wingmates(s)).toHaveLength(0);
    return frames/fps;
  }
  return {g,s,head,launch,finish};
}

describe("鹞式轰炸机的航线与弹舱",()=>{
  it.each([5,30,60,120])("按距离平铺，%i FPS 下空场也从挂架起飞，返航追上移动挂架",fps=>{
    const {g,s,head,launch,finish}=sortie();
    expect(launch()).toBe(true);
    expect(airPose(g,s)).toMatchObject({x:s.x,y:s.y});
    expect(sortieLabel(s)).toBe("横向入航");
    expect(launch()).toBe(false);
    expect(g.zones).toHaveLength(0);
    tickWing(g,s,.5);
    const pos=airPose(g,s);
    expect(pos.x).toBeLessThan(s.x);
    tickWing(g,s,0);
    expect(airPose(g,s)).toEqual(pos);
    head.x+=230; head.y+=155;
    s.x+=230; s.y+=155;
    finish(fps);
    expect(airPose(g,s)).toMatchObject({x:s.x,y:s.y});
    const axis=[-360,-240,-120,0,120,240,360];
    expect(g.zones.map(z=>[z.x,z.y,z.r,z.blast])).toEqual(axis.map(d=>[1000+d,1000,72,34]));
    g.zones=[];
    launch();
    expect(sortieLabel(s)).toBe("纵向入航");
    finish(fps);
    expect(g.zones.map(z=>[z.x,z.y])).toEqual(axis.map(d=>[head.x,head.y+d]));
  });

  it("扩编、装弹、轰炸范围、散布副弹与飞速分别生效",()=>{
    const mods={special:2,variant:4 as const,bombLoad:4};
    const base=sortie(mods), fast=sortie({...mods,flightSpeed:50});
    for(const {g,s,launch} of [base,fast]) {
      launch(550,1.5);
      expect(wingmates(s)).toHaveLength(2);
      expect(g.zones).toHaveLength(0);
    }
    expect(fast.finish()).toBeLessThan(base.finish());
    const marks=(g:Game)=>g.zones.map(z=>[z.x,z.y,z.blast]).sort();
    expect(marks(base.g)).toEqual(marks(fast.g));
    const zones=base.g.zones;
    expect(zones).toHaveLength(11*3*3);
    const main=zones.filter(z=>z.r===108);
    expect(main).toHaveLength(33);
    expect(new Set(main.map(z=>z.y)).size).toBe(3);
    expect(main.filter(z=>z.blast===34).map(z=>z.x)).toEqual(Array.from({length:11},(_,i)=>500+i*100));
    expect(main.filter(z=>z.blast===34*.6)).toHaveLength(22);
    expect(zones.filter(z=>z.blast===34*.7)).toHaveLength(22);
  });

  it("狭窄战场不堆弹，切图收机清空航线",()=>{
    const {g,s,launch,finish}=sortie({special:2,bombLoad:8});
    Object.assign(g,{range:{flightBounds:()=>({left:980,right:1400,top:990,bottom:1300})}});
    launch();finish();
    expect(new Set(g.zones.map(z=>z.x)).size).toBe(15);
    expect(new Set(g.zones.map(z=>z.y)).size).toBe(3);
    expect(g.zones.every(z=>z.x>980&&z.x<1400&&z.y>=990&&z.y<=1300)).toBe(true);
    launch();tickWing(g,s,.1);
    recallWing(s);
    expect(away(s)).toBe(false);
    expect(wingmates(s)).toHaveLength(0);
    launch();
    expect(sortieLabel(s)).toBe("横向入航");
  });

  it("扩容弹舱只在鹞式出现，升级和补给卡均受总量上限约束",()=>{
    const {s}=sortie({bombLoad:7});
    expect(statsFor("harrier")).toContain("bombLoad");
    expect(statsFor("kestrel")).not.toContain("bombLoad");
    const card=makeCard(s,"bombLoad",3);
    expect(card.desc).toContain("+1 枚");
    expect(applyUpgrade(s,card)).toBe(true);
    expect(s.mods?.bombLoad).toBe(8);
    expect(applyUpgrade(s,makeCard(s,"bombLoad",3))).toBe(false);
    const rolls=[0,.99];
    const rolled=rollGun("harrier",[s],0,0,()=>rolls.shift()!);
    expect(rolled.stat).not.toBe("bombLoad");
    expect(cardMod({...rolled,stat:"bombLoad"},s).stat).toBe("damage");
  });
});
