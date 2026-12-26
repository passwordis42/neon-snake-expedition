import { describe, expect, it } from "vitest";
import { flightEstimate } from "../src/config/flight";
import { makeCard } from "../src/gameplay/weaponMods";
import { cardMod } from "../src/gameplay/armament";
import { type DamageFloat, mergeBlastFloat, mergeFloats } from "../src/gameplay/particles";
import { drawMines } from "../src/engine/airWing";
import { BUILD } from "../src/gameplay/chipKit";
import type { Game, Seg } from "../src/engine/Game";

describe("武器流派的战斗反馈",()=>{
  it("往返按等速出击和回收估计，不把装弹量或装填时间算成推进收益",()=>{
    const gun={id:2,weaponId:"harrier",weaponLv:4,mods:{damage:0,rate:30,range:0,bombLoad:1,flightSpeed:50}} as Seg;
    const preview="300 像素往返约 0.93→0.70 秒";
    expect(makeCard(gun,"flightSpeed",3).desc).toContain(preview);
    expect(cardMod({kind:"weapon",id:"harrier",stat:"flightSpeed",grade:3},gun).desc).toContain(preview);
    expect(flightEstimate("swift",0,50)).toBe("300 像素直飞约 0.71→0.47 秒");
    expect(flightEstimate("blaster",0,50)).toBe("");
  });
  it("仅近敌时显示地雷内外圈，外圈与已装备爆破芯片一致",()=>{
    const arcs:number[]=[];
    const fx={moveTo(){return fx},lineTo(){return fx},arc(_x:number,_y:number,r:number){arcs.push(r);return fx},stroke(){return fx}};
    const e={x:500,y:0,r:15,dead:false};
    const g={run:{chips:["blast_core"],chipBag:{blast_core:3},chipInUse:{blast_core:0}},
      fx,fxs:{draw(){}},settings:{reduceMotion:true},sprites:{idOf(){},put(){}},enemies:[e],
      zones:[{x:0,y:0,r:42,t:1,kind:"mine:20"}]} as unknown as Game;
    drawMines(g);
    expect(arcs).toHaveLength(0);
    e.x=99;
    drawMines(g);
    expect(new Set(arcs)).toEqual(new Set([42,105*(1+BUILD.blastRadius/100)]));
    e.dead=true;arcs.length=0;
    drawMines(g);
    expect(arcs).toHaveLength(0);
  });
  it("近时近距的连爆按命中计数，普通武器和远方地雷不串账",()=>{
    const a:DamageFloat[]=[];
    mergeBlastFloat(a,0,0,10.1);
    mergeBlastFloat(a,120,0,10.5);
    mergeFloats(a,0,0,55,"#fff",1);
    mergeBlastFloat(a,300,0,22);
    expect(a.map(f=>f.text)).toEqual(["21 · 2击","55","22"]);
    a[0].t=.45;
    mergeBlastFloat(a,0,0,7);
    expect(a).toHaveLength(4);
  });
});
