import type { Enemy, Game, Run, Seg } from "./Game";
import { CHIP_RULES, hasChip } from "../config/chips";
import { chipPower } from "../gameplay/chipKit";
import { protocolDmgMul } from "../gameplay/r12";
import { dist, segDist } from "../gameplay/math";
import { tailPower } from "../gameplay/support";
import { newSwing, newTail, swingTurn, tailStats, type Swing, type TailId } from "../gameplay/tail";
import { striking } from "./coilControl";
import { drawEdge } from "./tailArt";
import { echoStrike } from "./airWing";

const readyAt = new WeakMap<Enemy, number>();
interface Wave {
  x:number; y:number; a:number; left:number; radius:number; kind:TailId;
  dmg:number; color:number; hits:Map<Enemy, number>;
}
interface Runtime {
  last:Seg; prevX:number; prevY:number; swing:Swing; waves:Wave[]; hit:number; hammerReady:number; scene:unknown;
}
const runtime = new WeakMap<Run,Runtime>();
export function resetTail(r: Run): void { runtime.delete(r); }
const starter = newTail(0);

export function bladeTip(segs:readonly Seg[], length=52) {
  const s=segs[segs.length-1];
  return { x:s.x-Math.cos(s.ang)*length, y:s.y-Math.sin(s.ang)*length };
}

function edgeOffscreen(g:Game, tip:{x:number;y:number}):boolean {
  return Math.abs(tip.x-g.cam.x)*g.zoom > g.viewW/2-36 || Math.abs(tip.y-g.cam.y)*g.zoom > g.viewH/2-36;
}

function advance(g:Game, rt:Runtime, dt:number) {
  const t=g.run!.runT;
  for (const w of rt.waves) {
    const n=Math.min(w.left,dt*(w.kind==="saw"?305:570));
    const x=w.x+n*Math.cos(w.a), y=w.y+n*Math.sin(w.a);
    for (const e of g.enemies) {
      if(e.dead || (w.hits.get(e) ?? 0)>t || segDist(e.x,e.y,w.x,w.y,x,y)>e.r+w.radius) continue;
      w.hits.set(e,w.kind==="saw"?t+.11:Infinity);
      g.hurtEnemy(e,w.dmg,{src:"tail_blade",ang:w.a,fromX:w.x,fromY:w.y});
      g.fxs.sparks(e.x,e.y,w.color,3,70);
    }
    w.x=x;w.y=y;w.left-=n;
  }
  rt.waves=rt.waves.filter(w=>w.left>0);
}

export function tickTail(g:Game, dt=1/60):void {
  const r=g.run!, s=r.segs[r.segs.length-1], t=r.runT;
  const rig=r.tail ?? starter, stats=tailStats(rig,r.segs.length-1);
  const tip=bladeTip(r.segs,stats.reach);
  let rt=runtime.get(r);
  if(!rt || rt.last!==s || rt.scene!==g.terrain || dist(rt.prevX,rt.prevY,tip.x,tip.y)>190) {
    rt={last:s,prevX:tip.x,prevY:tip.y,swing:newSwing(s.ang,t),waves:[],hit:-1,hammerReady:0,scene:g.terrain};
    runtime.set(r,rt);
  }
  advance(g,rt,dt);
  const plasma=hasChip(r.chips,"tail_blade");
  const radius=stats.radius+(plasma?CHIP_RULES.tailBladeRadius-10:0);
  const boost=g.dashHeld||striking(g);
  const ram=boost?(hasChip(r.chips,"ram_breaker")?2.25:1.5):1;
  const base=stats.damage+(plasma?CHIP_RULES.tailBladeDps*stats.period:0);
  const dmg=base*ram*tailPower(r.segs)*protocolDmgMul(g.dmgMul(),g.protocolMods());
  const startX=s.x-Math.cos(s.ang)*14, startY=s.y-Math.sin(s.ang)*14;
  const hammer=rig.id==="hammer";
  for(const e of g.enemies) {
    if(e.dead || (readyAt.get(e)??0)>t) continue;
    // 长武器转向时扫过上一帧至本帧的刃尖轨迹，不能穿过小型目标。
    const d=hammer?dist(e.x,e.y,tip.x,tip.y):segDist(e.x,e.y,startX,startY,tip.x,tip.y);
    if(Math.min(d,segDist(e.x,e.y,rt.prevX,rt.prevY,tip.x,tip.y))>e.r+radius) continue;
    readyAt.set(e,t+stats.period);
    g.hurtEnemy(e,dmg,{src:"tail_blade",fromX:s.x,fromY:s.y});
    if(chipPower(r,"arc_core")) g.chain(e,0,dmg*.44,"tail_blade");
    if(hammer && rt.hammerReady<=t) {
      rt.hammerReady=t+stats.period;
      g.fxs.ring(tip.x,tip.y,stats.color,18,82,.26);
      for(const other of g.enemies) if(!other.dead && other!==e && dist(other.x,other.y,tip.x,tip.y)<82+other.r)
        g.hurtEnemy(other,dmg*.45,{src:"tail_blade",fromX:tip.x,fromY:tip.y});
    }
    rt.hit=t;
    g.fxs.sparks(e.x,e.y,plasma?0xff8dff:stats.color,6,128);
  }
  rt.prevX=tip.x;rt.prevY=tip.y;
  // 盘踞、弹射和换图时的瞬间扭转不可当作手动甩尾。
  if(g.coil.s.phase!=="idle" || g.coil.unwind) {
    rt.swing={...newSwing(s.ang,t),ready:rt.swing.ready};
    return;
  }
  if(!swingTurn(rt.swing,s.ang,t,stats)) return;
  rt.hit=t;
  const power=dmg*(1+(stats.wave-1)*.5);
  if(hammer) {
    const size=110+stats.reach*.4;
    g.fxs.ring(tip.x,tip.y,stats.color,15,size,.34);
    g.fxs.ring(tip.x,tip.y,0xffffff,35,size*.85,.22);
    for(const e of g.enemies) if(!e.dead && dist(e.x,e.y,tip.x,tip.y)<size+e.r) {
      g.hurtEnemy(e,power*1.65,{src:"tail_blade",fromX:tip.x,fromY:tip.y});
      g.knockEnemy(e,Math.atan2(e.y-tip.y,e.x-tip.x),450);
    }
  } else {
    // 从尾尖朝身后半场送出剑气，优先照顾追尾的敌人。
    let angle=s.ang+Math.PI, best=stats.distance;
    for(const e of g.enemies) {
      const d=dist(tip.x,tip.y,e.x,e.y);
      if(e.dead||d>=best||(e.x-tip.x)*Math.cos(s.ang)+(e.y-tip.y)*Math.sin(s.ang)>0) continue;
      best=d; angle=Math.atan2(e.y-tip.y,e.x-tip.x);
    }
    for(const da of rig.id==="axe"?[-.21,.21]:[0]) rt.waves.push({
      ...tip,a:angle+da,left:stats.distance,radius:radius+16,kind:rig.id,color:stats.color,hits:new Map(),
      dmg:power*(rig.id==="saw"?1.4:rig.id==="axe"?1.05:2.2),
    });
  }
  if (edgeOffscreen(g,tip)) {
    const h=r.segs[0];
    g.fxs.emit("slash","over",h.x,h.y,{rot:h.ang+Math.PI,w0:52,w1:86,h0:60,h1:82,color:stats.color,life:.22});
  }
  g.audio.shoot(hammer?"maul":"swift");
  echoStrike(g);
}

export function drawTail(g:Game, hue:number):void {
  const r=g.run!, s=r.segs[r.segs.length-1], rt=runtime.get(r);
  const rig=r.tail??starter, stats=tailStats(rig,r.segs.length-1);
  const color=rt && r.runT-rt.hit<.13 ? 0xffffff : hasChip(r.chips,"tail_blade")?0xf475ff:rig.id==="blade"?hue:stats.color;
  const a=s.ang+Math.PI;
  drawEdge(g,rig.id,s.x,s.y,a,stats.reach,stats.radius,color);
  if(!rt || rt.scene!==g.terrain) return;
  if(stats.wave && rt.swing.first && rt.swing.until>=r.runT) {
    // 长蛇尾尖常在手机视野外，反向提示随之移到蛇头后侧。
    const end=bladeTip(r.segs,stats.reach);
    const tip=edgeOffscreen(g,end)?bladeTip([r.segs[0]],42):end;
    const side=rt.swing.first*Math.PI/2;
    for(const step of [16,27]) {
      const x=tip.x+Math.cos(a-side)*step,y=tip.y+Math.sin(a-side)*step;
      g.fx.moveTo(x+Math.cos(a)*6,y+Math.sin(a)*6).lineTo(x+Math.cos(a-side)*5,y+Math.sin(a-side)*5)
        .lineTo(x-Math.cos(a)*6,y-Math.sin(a)*6).stroke({width:3,color:0xefff65});
    }
  }
  for (const w of rt.waves) {
    const size=w.radius*2.35;
    const saw=w.kind==="saw";
    g.fxs.draw(saw?"ring":"slash","over",w.x,w.y,w.a,size,size,w.color,.96);
    g.fxs.draw(saw?"slash":"core","over",w.x,w.y,saw?r.runT*15:w.a,size*.64,saw?size*.64:6,0xf6ffff,.86);
  }
}
