import { describe, expect, it } from "vitest";
import { WEAPONS, type AircraftId, type SynergyMods } from "../src/config/weapons";
import { airPose, fireWing, patrolRadius, recallWing, tickWing } from "../src/engine/airWing";
import type { Enemy, Game, Seg } from "../src/engine/Game";

const distance = (a: {x:number; y:number}, b: {x:number; y:number}) => Math.hypot(a.x - b.x, a.y - b.y);

function sortie(id: AircraftId) {
  const s = { id: 1, x: 1000, y: 1000, aim: 0, ang: 0, weaponId: id } as Seg;
  const e = { id: 1, x: 1530, y: 1000, r: 16, dead: false } as Enemy;
  const g = {
    run: { runT: 0 }, settings: { reduceMotion: true }, enemies: [e],
    globalRange: () => 1, globalArea: () => 1,
    nearest: (x:number, y:number, radius:number) =>
      g.enemies.find(other => !other.dead && distance(other, {x,y}) < radius) ?? null,
  } as Game;
  function fly(frames:number, fps=60) {
    for (let i = 0; i < frames; i++) tickWing(g, s, 1/fps);
    return airPose(g,s);
  }
  return {s,e,g,fly};
}

describe("飞行武器独立追击", () => {
  it.each(["kestrel", "kite", "carrier"] as const)("%s 平滑升空追敌、绕行、换目标，脱战返航", id => {
    const {s,e,g,fly} = sortie(id);
    const dock = airPose(g,s);
    expect(distance(e,s)).toBeGreaterThan(WEAPONS[id].range);
    expect(distance(e,s)).toBeLessThan(patrolRadius(g,s));
    const first = fly(1);
    expect(first.x).toBeGreaterThan(dock.x);
    expect(distance(first,dock)).toBeLessThan(10);
    const near = fly(120);
    expect(distance(near,e)).toBeLessThan(180);
    expect(distance(near,s)).toBeGreaterThan(335);
    expect(near.aim).toBeCloseTo(Math.atan2(e.y-near.y, e.x-near.x));
    expect(s).toMatchObject({ x: 1000, y: 1000 });
    expect(distance(fly(30),near)).toBeGreaterThan(25);
    e.y += 150;
    expect(distance(fly(60),e)).toBeLessThan(180);
    const next = { ...e, id: 2, x: 1000, y: 660 };
    g.enemies.push(next);
    e.dead = true;
    expect(distance(fly(100,30),next)).toBeLessThan(180);
    g.enemies = [];
    const paused = airPose(g,s);
    tickWing(g,s,0);
    expect(airPose(g,s)).toEqual(paused);
    expect(distance(fly(90),dock)).toBeLessThan(1);
  });

  it("风筝优先锁定能触发连锁的敌群，隼翼选择近敌", () => {
    for (const id of ["kite","kestrel"] as const) {
      const {s,g,e,fly} = sortie(id);
      e.x = s.x - 150;
      const cluster = {...e,id:2,x:s.x+380};
      g.enemies.push(cluster,{...cluster,id:3,x:cluster.x+90});
      const p = fly(90);
      expect(distance(p,id==="kite"?cluster:e)).toBeLessThan(150);
    }
  });

  it("搜索半径受武器射程影响，锁定时允许短暂越界，超出追击上限后返回", () => {
    const {s,e,g,fly} = sortie("kestrel");
    const dock = airPose(g,s);
    e.x = s.x + patrolRadius(g,s) + 30;
    expect(distance(fly(30),dock)).toBeLessThan(1);
    s.mods = { damage:0, range:20, rate:0 };
    expect(distance(fly(100),e)).toBeLessThan(110);
    s.mods.range = 0;
    expect(distance(fly(40),e)).toBeLessThan(110);
    e.x += 130;
    expect(distance(fly(100),dock)).toBeLessThan(1);
  });

  it("切图、换装、重放不继承在途位置或目标引用", () => {
    const {s,g,fly} = sortie("kite");
    const dock = airPose(g,s);
    expect(distance(fly(90),dock)).toBeGreaterThan(300);
    expect(distance(airPose(g, JSON.parse(JSON.stringify(s))),dock)).toBe(0);
    recallWing(s);
    expect(distance(airPose(g,s),dock)).toBe(0);
    fly(90);
    s.weaponId = "carrier";
    expect(airPose(g,s)).toMatchObject({x:s.x,y:s.y-42});
    fly(90);
    s.weaponId = "laser";
    expect(fly(1)).toBe(s);
    s.weaponId = "carrier";
    expect(airPose(g,s)).toMatchObject({x:s.x,y:s.y-42});
  });
});

describe("飞行速度与贴身冲撞", () => {
  it.each(["swift","sawwing","maul","kite","kestrel"] as const)("%s 推进改装只改变飞行，半秒内不隔空近战", id=>{
    const normal=sortie(id), turbo=sortie(id);
    turbo.s.mods={range:0,damage:0,rate:0,flightSpeed:50};
    expect(patrolRadius(turbo.g,turbo.s)).toBe(patrolRadius(normal.g,normal.s));
    const home=airPose(normal.g,normal.s);
    const slow=normal.fly(30), fast=turbo.fly(30);
    expect(distance(slow,home)).toBeLessThan(210);
    expect(distance(fast,home)).toBeGreaterThan(distance(slow,home)*1.32);
    expect(distance(fast,turbo.e)).toBeGreaterThan(120);
  });
});

describe("燕刃突击机的燕返",()=>{
  it.each([30,60,120])("%i FPS 下沿原路折返，基础只首击，一阶追斩一次，二阶追斩两次",fps=>{
    for(const variant of [undefined,3,4] as const) {
      const {g,s,e,fly}=sortie("swift");
      e.x=s.x+210;
      e.y=s.y-34;
      Object.assign(g.run!,{segs:[{},s],triads:[]});
      s.mods={damage:0,rate:0,range:0,variant};
      const timeline:{frame:number;damage:number;credit?:string}[]=[];
      const colors:number[]=[];
      let frame=0;
      g.fxs={emit(tex:string,_layer:string,_x:number,_y:number,options:{color:number}){
        if (tex==="beam") colors.push(options.color);
      }} as Game["fxs"];
      g.hurtEnemy=(_enemy,dmg,opt)=>{ timeline.push({frame,damage:dmg,credit:opt?.credit}); };
      while(frame<fps*2 && !timeline.length) {
        fly(1,fps);
        fireWing(g,s,"swift",360,100,1,{} as SynergyMods);
        frame++;
      }
      expect(timeline.map(hit=>hit.damage)).toEqual([100]);
      const count=(variant??2)-2;
      const sides:number[]=[];
      for(let n=0;n<fps;n++,frame++) {
        const previous=timeline.length;
        const pos=fly(1,fps);
        if (timeline.length>previous) sides.push(Math.sign(pos.x-e.x));
      }
      expect(sides).toEqual([1,-1].slice(0,count));
      expect(timeline.map(hit=>hit.damage)).toEqual([100,...Array(count).fill(35)]);
      expect(new Set(timeline.map(hit=>hit.frame)).size).toBe(count+1);
      expect(new Set(timeline.map(hit=>hit.credit)).size).toBe(1);
      expect(colors.slice(1)).toEqual([0xffcf4a,0x5afaff].slice(0,count));
    }
  });
});
