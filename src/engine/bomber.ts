import { gunCredit } from "../gameplay/damageLedger";
import { escortPower } from "../gameplay/signature";
import { BOMBER, bombRadiusScale } from "../config/bomber";
import { WEAPONS } from "../config/weapons";
import { clamp } from "../gameplay/math";
import type { Enemy, Game, Seg } from "./Game";

type Point = {x:number; y:number};
interface Flight extends Point {
  angle:number;
  target:Enemy;
  lastX:number; lastY:number;
  vx:number; vy:number;
  range:number; speed:number;
  load:number; dropped:number;
  radius:number; damage:number; credit:string;
  elapsed:number; delay:number;
  returning:boolean;
  docked?:boolean;
}

const flights = new WeakMap<Seg,Flight>();
const reloadTime = new WeakMap<Seg,number>();

export function recallBombers(s:Seg) {
  flights.delete(s);
  reloadTime.delete(s);
}
export function away(s:Seg) { return flights.has(s); }

/** 机库栏只给出短状态。单发机投下最后一颗弹后立即折返，保留最初的投弹提示。 */
export function sortieHud(s:Seg):string {
  const f=flights.get(s);
  if (!f || f.docked || s.paralyzed) return "";
  if (f.dropped && (!f.returning || f.delay>BOMBER.salvo*.4)) return "投弹";
  return f.returning ? "返航" : "离架";
}

export function sortieLabel(s:Seg) {
  const f=flights.get(s);
  if (!f) return s.cd>0 ? "落架装填" : "准备起飞";
  if (f.docked) return "等待僚机";
  if (f.returning) return "返航";
  return f.dropped ? "投弹 "+f.dropped+"/"+f.load : "追击";
}

export function bomberPose(s:Seg): Seg {
  const f=flights.get(s);
  return f && !f.docked ? {...s,x:f.x,y:f.y,aim:f.angle,recoil:0} : {...s,aim:s.ang,recoil:0};
}

const active=(e:Enemy)=>!e.dead && e.hp>0 && (e.armT??0)<=0;
const distSq=(a:Point,b:Point)=>(a.x-b.x)**2+(a.y-b.y)**2;

// 出击时只评估一次覆盖数，优先敌群中心。编队优先分头投弹，单一目标可集火。
function targets(g:Game, origin:Point, range:number, radius:number) {
  const pool=g.enemies.filter(e=>active(e) && distSq(origin,e)<=range*range);
  return pool.map(e=>{
    let score=(e.boss?1:0)-distSq(origin,e)/(range*range+1)*.25;
    for(const other of pool) {
      const d=distSq(e,other)/(radius*radius);
      if(d<=1) score+=1-d*.5;
    }
    return {e,score};
  }).sort((a,b)=>b.score-a.score);
}

export function launchBombers(g:Game, base:Seg, mates:readonly Seg[], range:number, damage:number, area:number) {
  if (flights.has(base)) return false;
  const radius=BOMBER.radius*area*bombRadiusScale(base.mods?.variant);
  const choices=targets(g,base,range,radius);
  if (!choices.length) return false;
  const speed=BOMBER.speed*(1+(base.mods?.flightSpeed||0)/100);
  const credit=gunCredit(base);
  const load=BOMBER.load+Math.min(BOMBER.extra,base.mods?.bombLoad||0);
  for (const [i,unit] of [base,...mates].entries()) {
    const target=choices[i%choices.length].e;
    flights.set(unit,{
      x:base.x,y:base.y,angle:Math.atan2(target.y-base.y,target.x-base.x),
      target,lastX:target.x,lastY:target.y,vx:0,vy:0,range,speed,load,radius,credit,
      damage:damage*(i?escortPower(base.mods?.special):base.twin?2:1),
      elapsed:0,delay:0,dropped:0,returning:false,
    });
  }
  return true;
}

function move(f:Flight,to:Point,step:number) {
  const dx=to.x-f.x,dy=to.y-f.y,d=Math.hypot(dx,dy);
  if(d>.01) f.angle=Math.atan2(dy,dx);
  if(d<=step) {
    f.x=to.x; f.y=to.y;
    return true;
  }
  f.x+=dx*step/d;
  f.y+=dy*step/d;
  return false;
}

function advance(g:Game,base:Seg,f:Flight,dt:number):boolean {
  if(dt<=0) return false;
  f.elapsed+=dt;
  f.delay-=dt;
  // 追击时间有限，防止冲出场的高速目标拖住全队。
  if(f.elapsed>2+f.range/f.speed) f.returning=true;
  if(!f.returning && (!active(f.target) || !g.enemies.includes(f.target))) {
    const replacement=targets(g,f,Math.min(f.range,240),f.radius)[0]?.e;
    if(!replacement) f.returning=true;
    else {
      f.target=replacement;
      f.lastX=replacement.x; f.lastY=replacement.y;
      f.vx=f.vy=0;
    }
  }
  const step=f.speed*dt;
  if(f.returning) return move(f,base,step);

  // 用实际位移预判下落期间的移动。急转、冲刺或击退时仍覆盖投放点。
  const e=f.target;
  const blend=1-Math.exp(-dt*22);
  f.vx+=((e.x-f.lastX)/dt-f.vx)*blend;
  f.vy+=((e.y-f.lastY)/dt-f.vy)*blend;
  f.lastX=e.x; f.lastY=e.y;
  if(move(f,e,step) && f.delay<=0) {
    const lead=Math.min(BOMBER.dive,f.radius*.7/Math.max(1,Math.hypot(f.vx,f.vy)));
    g.zones.push({kind:"harrier",credit:f.credit,color:WEAPONS.harrier.color,
      x:e.x+lead*f.vx,y:e.y+lead*f.vy,r:f.radius,blast:f.damage,t:BOMBER.dive,dps:0,
      airDrop:{x:f.x,y:f.y,duration:BOMBER.dive}});
    f.delay=BOMBER.salvo;
    f.returning=++f.dropped>=f.load;
  }
  return false;
}

export function tickBombers(g:Game,base:Seg,mates:readonly Seg[],dt:number) {
  if(!flights.has(base)) return;
  // 先抵达的主机停在挂架上，等最后一架僚机回收后全队同时装填。
  let landed=true;
  for(const mate of mates) {
    const f=flights.get(mate);
    if(!f) continue;
    if(advance(g,base,f,dt)) flights.delete(mate);
    else landed=false;
  }
  const leader=flights.get(base)!;
  if(!leader.docked) leader.docked=advance(g,base,leader,dt);
  if(leader.docked && landed) {
    flights.delete(base);
    reloadTime.set(base,base.cd||WEAPONS.harrier.cd);
  }
}

/** 航标和弹舱指示使用我方青色，弹体、投放点与双引擎尾焰用机型金色。 */
export function drawBomber(g:Game,base:Seg,air:Seg) {
  const f=flights.get(base);
  if (f?.docked) return;
  if (!f) {
    const charge=clamp(1-base.cd/(reloadTime.get(base)??WEAPONS.harrier.cd),0,1);
    const x=base.x-14, y=base.y-24;
    g.headMark.moveTo(x,y).lineTo(x+28,y).stroke({color:0x0a1534,width:5});
    g.headMark.moveTo(x,y).lineTo(x+28*charge,y).stroke({color:0x65ffed,width:2.6});
    return;
  }
  if (!f.returning) {
    const {x,y}=f.target;
    g.fxs.draw("wbLock","under",x,y,Math.PI/4,23,23,0x4effec,.58);
    g.fxs.draw("ring","under",x,y,0,33,33,0xffce5f,.74);
  }
  if(g.settings.reduceMotion) return;
  const c=Math.cos(f.angle),s=Math.sin(f.angle);
  for(const side of [-1,1]) {
    const x=air.x-23*c-8*side*s,y=air.y-23*s+8*side*c;
    g.fxs.draw("streak","under",x,y,f.angle,36,8,f.returning?0x52ffe9:0xffbc4a,.84,1);
    g.fxs.draw("streak","over",x,y,f.angle,18,3,0xfff9cc,.82,1);
  }
}

export function drawBomb(g:Game,z:Game["zones"][number]) {
  const drop=z.airDrop!;
  const t=clamp(1-z.t/drop.duration,0,1), lift=g.settings.reduceMotion?0:Math.sin(Math.PI*t)*14;
  const x=drop.x+(z.x-drop.x)*t, y=drop.y+(z.y-drop.y)*t-lift;
  const a=Math.atan2(z.y-drop.y-(g.settings.reduceMotion?0:14*Math.PI*Math.cos(Math.PI*t)),z.x-drop.x), c=Math.cos(a),s=Math.sin(a);
  const alpha=1-.45*t;
  g.fxs.draw("ring","under",z.x,z.y,0,Math.min(z.r,86)*(.42+t*.82),Math.min(z.r,86)*(.42+t*.82),0x4ffff0,alpha*.48);
  g.fxs.draw("wbPod","body",x,y,a,20,13,0xffca62,.97);
  g.fx.moveTo(x-9*c-5*s,y-9*s+5*c).lineTo(x-6*c,y-6*s).lineTo(x-9*c+5*s,y-9*s-5*c)
    .stroke({width:2.4,color:0x6cfff0});
  if(!g.settings.reduceMotion) g.fxs.draw("streak","over",x-14*c,y-14*s,a,22,4,0xffbd43,.92,1);
}

/** 多机密集落弹时让冲击波显示真实半径，但限制白芯与黑烟的尺寸，保留敌弹和蛇身轮廓。 */
export function bombImpact(g:Game,x:number,y:number,r:number) {
  const fx=g.fxs, calm=g.settings.reduceMotion, size=Math.min(r,64);
  fx.scorch(x,y,size*.61,0x090d20,.4,1.65);
  fx.ring(x,y,0xffbe52,r*.15,r,.29,calm ? .19:.4);
  fx.emit("shock","under",x,y,{w0:size*.34,w1:size*1.8,color:0xff8a23,alpha:calm ? .24:.62,life:.24});
  fx.emit("glow","under",x,y,{w0:size*1.8,w1:size*.48,color:0xff9b32,alpha:calm ? .28:.74,life:.21});
  if(calm) return;
  fx.emit("core","over",x,y,{w0:size*.66,w1:5,color:0xffee9b,alpha:.63,life:.11});
  fx.sparks(x,y,0xffdf83,5,size*5.5);
  fx.smoke(x,y,0x282234,2,size*.65,.46,.54);
}
