import type { Enemy, Game, Run, Seg } from "./Game";
import { CHIP_RULES, hasChip } from "../config/chips";
import { chipPower } from "../gameplay/chipKit";
import { protocolDmgMul } from "../gameplay/r12";
import { dist, segDist } from "../gameplay/math";
import { tailPower } from "../gameplay/support";
import { newSwing, newTail, swingTurn, tailStats, type Swing, type TailId } from "../gameplay/tail";
import { striking } from "./coilControl";
import { drawTailMotion, drawTailWave, type Strike } from "./tailMotion";
import { SWEEP, castDisc, inSweep, reel, reflect } from "./tailSkills";
import { echoStrike } from "./airWing";

interface Contact {
  ready:number;
  count:number;
}
interface Wave {
  x:number; y:number; a:number; left:number; radius:number; kind:TailId;
  dmg:number; color:number; hits:Map<Enemy, number>;
}
interface Runtime {
  last:Seg; prevX:number; prevY:number; swing:Swing; waves:Wave[]; hit:number; hammerReady:number; scene:unknown;
  kind:TailId; attackAt:number; combo:number; strike?:Strike; guardAt:number; contacts:WeakMap<Enemy,Contact>;
}
const runtime = new WeakMap<Run,Runtime>();
export function resetTail(r: Run): void { runtime.delete(r); }
const starter = newTail();

export function bladeTip(segs:readonly Seg[], length=82) {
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
      if(e.dead || (e.armT??0)>0 || (w.hits.get(e) ?? 0)>t || segDist(e.x,e.y,w.x,w.y,x,y)>e.r+w.radius) continue;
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

function impact(g:Game, tip:{x:number;y:number}, rt:Runtime, dmg:number, color:number, size:number) {
  g.fxs.ring(tip.x,tip.y,color,18,size,.26);
  g.fxs.sparks(tip.x,tip.y,color,8,160);
  for (const other of g.enemies) if(!other.dead && (other.armT??0)<=0 && (rt.contacts.get(other)?.ready ?? 0) <= g.run!.runT && dist(other.x,other.y,tip.x,tip.y)<size+other.r)
    g.hurtEnemy(other,dmg*.45,{src:"tail_blade",fromX:tip.x,fromY:tip.y});
}

export function tickTail(g:Game, dt=1/60, preview?:boolean):void {
  const r=g.run!, s=r.segs[r.segs.length-1], t=r.runT;
  const rig=r.tail ?? starter, stats=tailStats(rig,r.segs.length-1);
  const tip=bladeTip(r.segs,stats.reach);
  const free=g.coil.s.phase==="idle" && !g.coil.unwind;
  // 盘踞收身、弹射和安全拾取时停摆。测试场可单独取样接触伤害。
  if (preview===undefined && (g.phase==="return" || g.phase==="rest" || g.pickupT!==undefined || g.pocket?.returnT!==undefined)) {
    resetTail(r);
    return;
  }
  const attack = preview ?? true;
  let rt=runtime.get(r);
  if(!rt || rt.kind!==rig.id || rt.scene!==g.terrain) {
    rt={last:s,prevX:tip.x,prevY:tip.y,swing:newSwing(s.ang,t),waves:[],hit:-1,hammerReady:0,scene:g.terrain,
      kind:rig.id,attackAt:0,combo:0,guardAt:0,contacts:new WeakMap()};
    runtime.set(r,rt);
  } else if(rt.last!==s || dist(rt.prevX,rt.prevY,tip.x,tip.y)>190) {
    // 生长、合体与瞬移都不连线，也不重置出手间隔和已发出的剑气。
    rt.last=s;
    rt.strike=undefined;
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
  const active=free && attack && t+1e-6>=rt.attackAt;
  const half=SWEEP[rig.id] ? SWEEP[rig.id] + stats.arcBonus : 0;
  const length=stats.reach+(rig.id==="lance"?120:rig.id==="hook"?98:0);
  if(active) {
    // 保留不足一帧的时间余量，低帧时每帧最多一击，不在盘踞后补发。
    const carry=rt.attackAt>0 && t-rt.attackAt<dt ? Math.max(0,t-rt.attackAt) : 0;
    rt.attackAt=t+stats.period-carry;
    rt.strike={x:s.x,y:s.y,a:facing,length,half,side:-(rt.strike?.side ?? -1),start:t,period:stats.period};
    if (stats.wave) rt.combo++;
    if (disc) castDisc(g,s,s,facing,stats.reach+128,radius,dmg*.65,"tail_blade");
    if (rig.id==="lance") g.fxs.beam(s.x,s.y,facing,length,6,stats.color,.14);
    if (rig.id==="aegis") g.fxs.ring(tip.x,tip.y,stats.color,12,58,.18);
    // 无目标时保留动作，不播放连续空挥声。高攻速时沿用武器音效限频。
    if (g.range || g.enemies.some(e => !e.dead && dist(e.x,e.y,s.x,s.y)<length+e.r+60)) {
      g.audio.shoot(hammer?"maul":rig.id==="saw"?"sawwing":"swift");
    }
  }
  if(rig.id==="aegis" && t+1e-6>=rt.guardAt && reflect(g,tip,radius+19,1,dmg*1.5,"tail_blade")) rt.guardAt=t+.55;

  // 自动横扫与触碰共享目标冷却。飞轮用实体弹，命中在飞行时单独结算。
  const passive=!active && (!attack || free || boost) && (!disc || !attack);
  let pulled=0, hitHammer=false;
  if((active && !disc) || passive) for(const e of g.enemies) {
    if(e.dead || (e.armT??0)>0) continue;
    const previous=rt.contacts.get(e);
    if(previous && previous.ready>t+1e-6) continue;
    if (active) {
      if (hammer ? dist(tip.x,tip.y,e.x,e.y)>radius+e.r :
          !inSweep(s,facing,half,length,radius,e)) continue;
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
    impact(g,tip,rt,dmg,stats.color,82*stats.area);
  }
  rt.prevX=tip.x;rt.prevY=tip.y;
  // 盘踞、弹射和换图时的瞬间扭转不可当作手动甩尾。
  if(!free || !attack) {
    rt.strike=undefined;
    rt.swing={...newSwing(s.ang,t),ready:rt.swing.ready};
    return;
  }
  // 自动战技按真实出手次数计，不依赖瞄准和转向。长蛇仍能用 S 形额外发动一击。
  const reverse=swingTurn(rt.swing,s.ang,t,stats);
  const pulse=active && stats.wave && rt.combo>=stats.waveEvery;
  if(!pulse && !reverse) return;
  if(pulse) rt.combo=0;
  rt.hit=t;
  const power=dmg*(1+(stats.wave-1)*.5);
  if(hammer || rig.id==="aegis") {
    const size=(110+stats.reach*.4)*stats.area;
    if (!hammer) {
      reflect(g,tip,size,3,power*1.5,"tail_blade");
      rt.guardAt=t+.55;
    }
    g.fxs.ring(tip.x,tip.y,stats.color,15,size,.34);
    g.fxs.ring(tip.x,tip.y,0xffffff,35,size*.85,.22);
    for(const e of g.enemies) if(!e.dead && (e.armT??0)<=0 && dist(e.x,e.y,tip.x,tip.y)<size+e.r) {
      g.hurtEnemy(e,power*(hammer?1.65:1.2),{src:"tail_blade",fromX:tip.x,fromY:tip.y});
      g.knockEnemy(e,Math.atan2(e.y-tip.y,e.x-tip.x),450);
    }
  } else {
    // 从尾尖朝身后半场送出剑气，优先照顾追尾的敌人。
    let angle=s.ang+Math.PI, best=stats.distance;
    for(const e of g.enemies) {
      const d=dist(tip.x,tip.y,e.x,e.y);
      if(e.dead||(e.armT??0)>0||d>=best||(e.x-tip.x)*Math.cos(s.ang)+(e.y-tip.y)*Math.sin(s.ang)>0) continue;
      best=d; angle=Math.atan2(e.y-tip.y,e.x-tip.x);
    }
    if (disc) castDisc(g,tip,s,angle,stats.distance,radius+8,power*1.15,"tail_blade");
    else if (rig.id==="lance") {
      const length=stats.distance*1.2;
      const x=tip.x+Math.cos(angle)*length, y=tip.y+Math.sin(angle)*length;
      g.fxs.beam(tip.x,tip.y,angle,length,11,stats.color,.24);
      g.fxs.ring(x,y,stats.color,8,32,.18);
      for (const e of g.enemies) if (!e.dead && (e.armT??0)<=0 && segDist(e.x,e.y,tip.x,tip.y,x,y)<e.r+radius+10)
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
  if (!active) g.audio.shoot(hammer?"maul":"swift");
  echoStrike(g);
}

export function drawTail(g:Game, hue:number):void {
  const r=g.run!, s=r.segs[r.segs.length-1], rt=runtime.get(r);
  const rig=r.tail??starter, stats=tailStats(rig,r.segs.length-1);
  const color=rt && r.runT-rt.hit<.13 ? 0xffffff : hasChip(r.chips,"tail_blade")?0xf475ff:rig.id==="blade"?hue:stats.color;
  const a=s.ang+Math.PI;
  const strike=rt?.kind===rig.id && s===rt.last && rt.scene===g.terrain ? rt.strike : undefined;
  drawTailMotion(g,s,rig.id,color,stats,strike);
  if(!rt || rt.scene!==g.terrain) return;
  if(stats.wave && stats.canReverse && rt.swing.first && rt.swing.until>=r.runT) {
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
    if(w.kind==="hook") g.fx.moveTo(s.x,s.y).lineTo(w.x,w.y).stroke({width:2,color:w.color,alpha:.75});
    drawTailWave(g,w);
  }
}
