import { BOMBER } from "../config/bomber";
import { ARENA } from "../config/movement";
import { WEAPONS } from "../config/weapons";
import { clamp } from "../gameplay/math";
import type { Game, Seg } from "./Game";

type Point = {x:number; y:number};
type Bounds = {left:number; top:number; right:number; bottom:number};
interface Flight extends Point {
  angle:number;
  from:Point; to:Point; bend:Point;
  dropped:number;
  distance:number;
  entryTime:number;
  returning:boolean;
  docked?:boolean;
  speed:number;
  load:number;
  radius:number;
  damage:number;
  split:number;
  twin:boolean;
  vertical:boolean;
  elapsed:number;
}

const arena:Bounds = {left:28, right:ARENA.width-28, top:28, bottom:ARENA.height-28};
// 坐标只在出击时确定，途中不查敌人。返航目标始终是正在移动的挂架。
const flights = new WeakMap<Seg,Flight>();
const nextVertical = new WeakSet<Seg>();
const reloadTime = new WeakMap<Seg,number>();

export function recallBombers(s:Seg) {
  flights.delete(s);
  nextVertical.delete(s);
  reloadTime.delete(s);
}
export function away(s:Seg) { return flights.has(s); }

export function sortieLabel(s:Seg) {
  const f=flights.get(s);
  if (!f) return s.cd>0 ? "落架装填" : "准备起飞";
  const axis=f.vertical?"纵向":"横向";
  if (f.docked) return "等待僚机";
  if (f.returning) return "返航";
  return f.elapsed < f.entryTime ? axis+"入航" : axis+"投弹 "+f.dropped+"/"+f.load;
}

export function bomberPose(s:Seg): Seg {
  const f=flights.get(s);
  return f && !f.docked ? {...s,x:f.x,y:f.y,aim:f.angle,recoil:0} : {...s,aim:s.ang,recoil:0};
}

/** 用起飞时的蛇头位置作为航带中心。靠近边缘时平移整条航线，不让炸弹堆在边界。 */
export function launchBombers(g:Game, base:Seg, mates:readonly Seg[], range:number, damage:number, area:number) {
  if (flights.has(base)) return false;
  const field = g.range?.flightBounds() ?? arena;
  const h=g.run!.segs[0];
  const vertical=nextVertical.has(base);
  if (vertical) nextVertical.delete(base);
  else nextVertical.add(base);
  const lo=vertical?field.top:field.left, hi=vertical?field.bottom:field.right;
  const sideLo=vertical?field.left:field.top, sideHi=vertical?field.right:field.bottom;
  const distance=Math.min(hi-lo, 2*range);
  const start=clamp((vertical?h.y:h.x)-distance/2,lo,hi-distance);
  const cross=vertical?h.x:h.y;
  const space=Math.min(BOMBER.gap,(sideHi-sideLo)/3);
  // 编队尽可能保留蛇头所在的中心航带，贴边时将护航机移向场内。
  const sign=cross < (sideLo+sideHi)/2 ? 1 : -1;
  const center=clamp(cross,sideLo,sideHi);
  const lanes=[center,center+sign*space];
  const opposite=center-sign*space;
  lanes.push(opposite>=sideLo && opposite<=sideHi ? opposite : center+sign*space*2);
  const speed=BOMBER.speed*(1+(base.mods?.flightSpeed||0)/100);
  const load=BOMBER.load+(base.mods?.bombLoad||0);
  const units=[base,...mates];
  for (const [i,unit] of units.entries()) {
    const lane=clamp(lanes[i],sideLo,sideHi);
    const to=vertical ? {x:lane,y:start} : {x:start,y:lane};
    const from={x:base.x,y:base.y};
    const side=lane<(sideHi+sideLo)/2 ? 1:-1;
    const arc=clamp(lane+side*110,sideLo,sideHi);
    const bend=vertical ? {x:arc,y:Math.max(lo,start-85)} : {x:Math.max(lo,start-85),y:arc};
    const entryTime=(Math.hypot(from.x-to.x,from.y-to.y)+100)/(speed*1.28) + i*.08;
    flights.set(unit,{
      ...from,from,to,bend,vertical,speed,entryTime,load,distance,
      angle:Math.atan2(bend.y-from.y,bend.x-from.x),
      elapsed:0,dropped:0,returning:false,
      radius:BOMBER.radius*area, damage:i?damage*BOMBER.escortPower:damage,
      split:(base.mods?.variant??2)-2,twin:!i&&!!base.twin,
    });
  }
  return true;
}

function drop(g:Game,f:Flight,pitch:number) {
  const along=(f.dropped+.5)*pitch;
  const x=f.to.x+(f.vertical?0:along),y=f.to.y+(f.vertical?along:0);
  // 下落中沿航向保留一点惯性。最后一枚和第一枚距端点均为半个弹距。
  const lead=pitch*.28;
  const emit=(offset:number,r:number,blast:number,delay:number)=>{
    const px=x+(f.vertical?offset:0);
    const py=y+(f.vertical?0:offset);
    g.zones.push({ kind:"harrier", color:WEAPONS.harrier.color, x:px,y:py, r, blast,
      t:delay, dps:0, airDrop:{x:x-(f.vertical?0:lead),y:y-(f.vertical?lead:0),duration:delay} });
  };
  for(const barrel of f.twin?[-10,10]:[0]) {
    emit(barrel,f.radius,f.damage,BOMBER.dive);
    if (f.split) for(const side of [-1,1]) {
      emit(barrel+side*f.radius*.6,f.radius*.65,f.damage*.35*f.split,BOMBER.dive+.09);
    }
  }
}

function advance(g:Game,base:Seg,f:Flight,dt:number):boolean {
  f.elapsed+=dt;
  const {from,to,bend,vertical}=f;
  const x=f.x,y=f.y;
  if(f.elapsed<f.entryTime) {
    const k=f.elapsed/f.entryTime, a=1-k;
    f.x=a*a*from.x+2*a*k*bend.x+k*k*to.x;
    f.y=a*a*from.y+2*a*k*bend.y+k*k*to.y;
  } else if (!f.returning) {
    const progress=Math.min(f.distance,(f.elapsed-f.entryTime)*f.speed);
    f.x=to.x+(vertical?0:progress);
    f.y=to.y+(vertical?progress:0);
    const pitch=f.distance/f.load;
    // 按距离跨越投放点。同一帧跨多枚时按顺序完整投下，低帧率不漏弹。
    while(f.dropped<f.load && (f.dropped+.22)*pitch<=progress) {
      drop(g,f,pitch);
      f.dropped++;
    }
    f.angle=vertical?Math.PI/2:0;
    f.returning=progress>=f.distance;
    return false;
  } else {
    const dx=base.x-x,dy=base.y-y;
    const step=Math.max(BOMBER.returnSpeed,f.speed*1.55)*dt;
    const distance=Math.hypot(dx,dy);
    if(distance<=step) return true;
    f.x+=dx*step/distance;
    f.y+=dy*step/distance;
  }
  f.angle=Math.atan2(f.y-y,f.x-x);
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
    const step=f.distance/f.load;
    for (let i=f.dropped; i<f.load;i++) {
      const pos=(i+.5)*step;
      const x=f.to.x+(f.vertical?0:pos),y=f.to.y+(f.vertical?pos:0);
      g.fxs.draw("wbLock","under",x,y,Math.PI/4,19,19,0x4effec,.48);
      if(i===f.dropped) g.fxs.draw("ring","under",x,y,0,31,31,0xffce5f,.74);
    }
  }
  if(g.settings.reduceMotion) return;
  const c=Math.cos(f.angle),s=Math.sin(f.angle);
  for(const side of [-1,1]) {
    const x=air.x-23*c-8*side*s,y=air.y-23*s+8*side*c;
    g.fxs.draw("streak","under",x,y,f.angle,f.returning?53:36,8,f.returning?0x52ffe9:0xffbc4a,.84,1);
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
