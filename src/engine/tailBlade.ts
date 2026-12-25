import type { Enemy, Game, Run, Seg } from "./Game";
import { CHIP_RULES, hasChip } from "../config/chips";
import { chipPower } from "../gameplay/chipKit";
import { protocolDmgMul } from "../gameplay/r12";
import { dist, segDist } from "../gameplay/math";
import { tailPower } from "../gameplay/support";
import { newSwing, newTail, swingTurn, tailStats, type Swing, type TailId } from "../gameplay/tail";
import { striking } from "./coilControl";
import { drawEdge } from "./tailArt";
import { SWEEP, castDisc, inSweep, reel, reflect } from "./tailSkills";
import { echoStrike } from "./airWing";

interface Contact {
  ready:number;
  count:number;
}
interface Strike {
  x:number; y:number; a:number; length:number; side:number; start:number; life:number;
}
interface Wave {
  x:number; y:number; a:number; left:number; radius:number; kind:TailId;
  dmg:number; color:number; hits:Map<Enemy, number>;
}
interface Runtime {
  last:Seg; prevX:number; prevY:number; swing:Swing; waves:Wave[]; hit:number; hammerReady:number; scene:unknown;
  kind:TailId; attackAt:number; strike?:Strike; guardAt:number; contacts:WeakMap<Enemy,Contact>;
}
const runtime = new WeakMap<Run,Runtime>();
export function resetTail(r: Run): void { runtime.delete(r); }
const starter = newTail();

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
      if(w.kind==="hook") reel(g,g.run!.segs.at(-1)!,e,160);
      g.fxs.sparks(e.x,e.y,w.color,3,70);
    }
    w.x=x;w.y=y;w.left-=n;
  }
  rt.waves=rt.waves.filter(w=>w.left>0);
}

function contactPower(id:TailId, count:number, distance:number, reach:number, e:Enemy) {
  if(id==="blade" && count%2===0) return 1.6;
  if(id==="saber" && distance>=reach*2/3) return 1.45;
  if(id==="axe" && e.hp<e.maxHp*.35) return 1.65;
  if(id==="saw" && count%3===0) return 2;
  return 1;
}

function impact(g:Game, tip:{x:number;y:number}, rt:Runtime, dmg:number, color:number) {
  g.fxs.ring(tip.x,tip.y,color,18,82,.26);
  g.fxs.sparks(tip.x,tip.y,color,8,160);
  for (const other of g.enemies) if(!other.dead && (rt.contacts.get(other)?.ready ?? 0) <= g.run!.runT && dist(other.x,other.y,tip.x,tip.y)<82+other.r)
    g.hurtEnemy(other,dmg*.45,{src:"tail_blade",fromX:tip.x,fromY:tip.y});
}

export function tickTail(g:Game, dt=1/60, preview?:boolean):void {
  const r=g.run!, s=r.segs[r.segs.length-1], t=r.runT;
  const rig=r.tail ?? starter, stats=tailStats(rig,r.segs.length-1);
  const tip=bladeTip(r.segs,stats.reach);
  const free=g.coil.s.phase==="idle" && !g.coil.unwind;
  const held=preview ?? g.input.melee;
  const attempt=held || g.input.meleeTap;
  // 一个按下沿只消费一次，冷却或盘踞期间的点击不延期补发。
  g.input.meleeTap=false;
  let rt=runtime.get(r);
  if(!rt || rt.last!==s || rt.kind!==rig.id || rt.scene!==g.terrain) {
    rt={last:s,prevX:tip.x,prevY:tip.y,swing:newSwing(s.ang,t),waves:[],hit:-1,hammerReady:0,scene:g.terrain,
      kind:rig.id,attackAt:0,guardAt:0,contacts:new WeakMap()};
    runtime.set(r,rt);
  } else if(dist(rt.prevX,rt.prevY,tip.x,tip.y)>190) {
    // 瞬移不连线，也不能重置主动技能的冷却。
    rt.prevX=tip.x;rt.prevY=tip.y;
    rt.swing={...newSwing(s.ang,t),ready:rt.swing.ready};
  }
  advance(g,rt,dt);
  const plasma=hasChip(r.chips,"tail_blade");
  const radius=stats.radius+(plasma?CHIP_RULES.tailBladeRadius-10:0);
  const boost=g.dashHeld||striking(g);
  const ram=boost?(hasChip(r.chips,"ram_breaker")?2.25:1.5):1;
  const base=stats.damage+(plasma?CHIP_RULES.tailBladeDps*stats.period:0);
  const dmg=base*ram*tailPower(r.segs)*protocolDmgMul(g.dmgMul(),g.protocolMods());
  const startX=s.x-Math.cos(s.ang)*14, startY=s.y-Math.sin(s.ang)*14;
  const hammer=rig.id==="hammer", disc=rig.id==="disc";
  const facing=s.ang+Math.PI;
  const active=free && attempt && t+1e-6>=rt.attackAt;
  const length=stats.reach+(rig.id==="lance"?120:rig.id==="hook"?98:0);
  if(active) {
    // 保留不足一帧的时间余量。连点、按住共用同一节拍，每帧最多一击。
    const carry=held && rt.attackAt>0 && t-rt.attackAt<dt ? Math.max(0,t-rt.attackAt) : 0;
    rt.attackAt=t+stats.period-carry;
    rt.strike={x:s.x,y:s.y,a:facing,length,side:-(rt.strike?.side ?? -1),start:t,life:Math.min(.23,stats.period*.86)};
    if (disc) castDisc(g,s,s,facing,stats.reach+128,radius,dmg*.65,"tail_blade");
    if (rig.id==="lance") g.fxs.beam(s.x,s.y,facing,length,6,stats.color,.14);
    if (rig.id==="aegis") g.fxs.ring(tip.x,tip.y,stats.color,12,58,.18);
    if (edgeOffscreen(g,tip)) {
      const h=r.segs[0];
      g.fxs.emit("slash","over",h.x,h.y,{rot:h.ang+Math.PI,w0:36,w1:63,h0:26,h1:50,color:stats.color,life:.16});
    }
    g.audio.shoot(hammer?"maul":rig.id==="saw"?"sawwing":"swift");
  }
  if(rig.id==="aegis" && t+1e-6>=rt.guardAt && reflect(g,tip,radius+19,1,dmg*1.5,"tail_blade")) rt.guardAt=t+.55;

  // 主动挥击与被动触碰共享同一目标的冷却。飞轮用实体弹，命中在飞行时单独结算。
  const passive=(!free || !attempt) && t+1e-6>=rt.attackAt;
  let pulled=0, hitHammer=false;
  if((active && !disc) || passive) for(const e of g.enemies) {
    if(e.dead) continue;
    const previous=rt.contacts.get(e);
    if(previous && previous.ready>t+1e-6) continue;
    if (active) {
      if (hammer ? dist(tip.x,tip.y,e.x,e.y)>radius+e.r :
          !inSweep(s,facing,SWEEP[rig.id],length,radius,e)) continue;
    } else {
      const d=hammer?dist(e.x,e.y,tip.x,tip.y):segDist(e.x,e.y,startX,startY,tip.x,tip.y);
      if(Math.min(d,segDist(e.x,e.y,rt.prevX,rt.prevY,tip.x,tip.y))>e.r+radius) continue;
    }
    const count=(previous && (rig.id!=="saw" || t-previous.ready<=.25) ? previous.count : 0)+1;
    rt.contacts.set(e,{ready:active?rt.attackAt:t+stats.period,count});
    const power=contactPower(rig.id,count,dist(s.x,s.y,e.x,e.y),stats.reach,e);
    g.hurtEnemy(e,dmg*power,{src:"tail_blade",fromX:s.x,fromY:s.y});
    if (power>1) {
      g.fxs.emit(rig.id==="saw"?"star":"slash","over",e.x,e.y,
        {rot:facing+(rig.id==="blade"?1.2:0),w0:34,w1:83,h0:24,h1:54,color:stats.color,life:.18});
    }
    if(active && rig.id==="hook" && pulled<2 && reel(g,s,e,108)) pulled++;
    if(chipPower(r,"arc_core")) g.chain(e,0,dmg*.44,"tail_blade");
    if(hammer) hitHammer=true;
    rt.hit=t;
    g.fxs.sparks(e.x,e.y,plasma?0xff8dff:stats.color,6,128);
  }
  if(hammer && (active || hitHammer) && rt.hammerReady<=t+1e-6) {
    rt.hammerReady=active?rt.attackAt:t+stats.period;
    impact(g,tip,rt,dmg,stats.color);
  }
  rt.prevX=tip.x;rt.prevY=tip.y;
  // 盘踞、弹射和换图时的瞬间扭转不可当作手动甩尾。
  if(!free) {
    rt.strike=undefined;
    rt.swing={...newSwing(s.ang,t),ready:rt.swing.ready};
    return;
  }
  if(!swingTurn(rt.swing,s.ang,t,stats)) return;
  rt.hit=t;
  const power=dmg*(1+(stats.wave-1)*.5);
  if(hammer || rig.id==="aegis") {
    const size=110+stats.reach*.4;
    if (!hammer) {
      reflect(g,tip,size,3,power*1.5,"tail_blade");
      rt.guardAt=t+.55;
    }
    g.fxs.ring(tip.x,tip.y,stats.color,15,size,.34);
    g.fxs.ring(tip.x,tip.y,0xffffff,35,size*.85,.22);
    for(const e of g.enemies) if(!e.dead && dist(e.x,e.y,tip.x,tip.y)<size+e.r) {
      g.hurtEnemy(e,power*(hammer?1.65:1.2),{src:"tail_blade",fromX:tip.x,fromY:tip.y});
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
    if (disc) castDisc(g,tip,s,angle,stats.distance,radius+8,power*1.15,"tail_blade");
    else if (rig.id==="lance") {
      const length=stats.distance*1.2;
      const x=tip.x+Math.cos(angle)*length, y=tip.y+Math.sin(angle)*length;
      g.fxs.beam(tip.x,tip.y,angle,length,11,stats.color,.24);
      g.fxs.ring(x,y,stats.color,8,32,.18);
      for (const e of g.enemies) if (!e.dead && segDist(e.x,e.y,tip.x,tip.y,x,y)<e.r+radius+10)
        g.hurtEnemy(e,power*2.4,{src:"tail_blade",fromX:tip.x,fromY:tip.y});
    } else for(const da of rig.id==="axe"?[-.21,.21]:[0]) rt.waves.push({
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
  const strike=rt?.strike;
  let offset=0, extend=0;
  if (strike && rt?.kind===rig.id && r.runT < strike.start+strike.life) {
    // 判定与残影共用出手时的世界坐标。真实尾武跟随移动中的机体回收。
    const u=(r.runT-strike.start)/strike.life;
    const half=SWEEP[rig.id], {x,y,length}=strike;
    if (half>0) {
      const left=strike.a-half, right=strike.a+half;
      g.fx.moveTo(x,y).arc(x,y,length,left,right).closePath().fill({color:stats.color,alpha:.16*(1-u)});
      g.fx.moveTo(x+Math.cos(left)*length,y+Math.sin(left)*length).arc(x,y,length,left,right)
        .stroke({width:4,color:stats.color,alpha:.94*(1-u)});
      if (!g.settings.reduceMotion) offset=half*strike.side*Math.sin(u*Math.PI*2);
    }
    if (rig.id==="lance" || rig.id==="hook") extend=(length-stats.reach)*(1-u*u);
    if (!g.settings.reduceMotion && rig.id==="hammer") offset=-.38*Math.sin(Math.PI*u);
  }
  drawEdge(g,rig.id,s.x,s.y,a+offset,stats.reach+extend,stats.radius,color);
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
    if(w.kind==="hook") g.fx.moveTo(s.x,s.y).lineTo(w.x,w.y).stroke({width:2,color:w.color,alpha:.75});
    g.fxs.draw(saw?"ring":"slash","over",w.x,w.y,w.a,size,size,w.color,.96);
    g.fxs.draw(saw?"slash":"core","over",w.x,w.y,saw?r.runT*15:w.a,size*.64,saw?size*.64:6,0xf6ffff,.86);
  }
}
