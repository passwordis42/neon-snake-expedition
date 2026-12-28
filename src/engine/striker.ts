import { hasTrait } from "../gameplay/superTraits";
import { type AircraftId, type StrikerId } from "../config/weapons";
import { dist, segDist } from "../gameplay/math";
import { newTail, tailStats } from "../gameplay/tail";
import { feelOf } from "../config/juice";
import { startRift } from "./valkyrie";
import { castDisc, reel, reflect } from "./tailSkills";
import type { Game, Seg, Enemy } from "./Game";

export function isStriker(id: AircraftId): id is StrikerId {
  return id==="swift" || id==="sawwing" || id==="maul" || id==="valkyrie";
}

function arc(g:Game,x:number,y:number,a:number,width:number,color:number) {
  g.fxs.emit("slash","over",x,y,{rot:a,vr:g.settings.reduceMotion?0:4,w0:width*.7,w1:width,h0:width*.72,h1:width,life:.21,color});
  g.fxs.emit("beam","over",x,y,{rot:a,w0:width,w1:width*1.3,h0:9,h1:1,life:.14,color});
}

/** 从实际机身位置出刀。冲锋斩使用线段判定，锤与锯只作用于机身近旁。 */
export function fireStriker(g:Game,s:Seg,id:StrikerId,x:number,y:number,t:Enemy,dmg:number,area:number,credit:string):boolean {
  const r=g.run!, d=dist(x,y,t.x,t.y), a=s.aim=Math.atan2(t.y-y,t.x-x);
  const superWing=id==="valkyrie", trait=superWing?s.superTrait:undefined;
  const rig=r.tail ?? newTail();
  const w=tailStats(rig,r.segs.length-1);
  const hammer=id==="maul" || (superWing && rig.id==="hammer");
  const saw=id==="sawwing" || (superWing && rig.id==="saw");
  // 追击距离由 patrolRadius 决定，扩大刀宽或锤击不能让飞机提前在远处命中。
  const engage=superWing?94:hammer?65:saw?42:72;
  // 先由翼缘或撞甲实际贴敌，再按招式范围结算。扩大范围不会让机体隔空命中。
  const contact = superWing ? 31 : id==="maul" ? 25 : 21;
  if (d > contact + t.r) return false;
  const radius=engage*area;
  const color=superWing?w.color:feelOf(id).color;
  const variant=(s.mods?.variant??2)-2;
  const width=(superWing?26+w.radius*.5:15)*area;
  const cx=t.x, cy=t.y;
  const chillOnce=hasTrait(trait, "val_freeze")?new Set<number>():undefined;
  const line=(ang:number, length:number, scale:number, originX=x,originY=y) => {
    const dx=Math.cos(ang)*length,dy=Math.sin(ang)*length;
    arc(g,originX+dx/2,originY+dy/2,ang,length,color);
    for(const e of g.enemies) {
      if (e.dead || segDist(e.x,e.y,originX,originY,originX+dx,originY+dy)>width+e.r) continue;
      const freeze=hasTrait(trait, "val_freeze") && !e.boss ? 1:0;
      g.hurtEnemy(e,dmg*scale*(hasTrait(trait, "val_freeze") && e.boss?1.4:1),{src:id,credit,freeze,chill:2,chillOnce,fromX:x,fromY:y});
    }
  };
  const pulse=(size:number,scale:number,c:number,px=cx,py=cy) => {
    g.fxs.ring(px,py,c,8,size,.26);
    for (const e of g.enemies) if (!e.dead && dist(e.x,e.y,px,py)<=size+e.r)
      g.hurtEnemy(e,dmg*scale,{src:id,credit,slow:saw?variant*.6:0,fromX:x,fromY:y});
  };
  const len=d+35;
  // 两侧前刃分别划出短刃痕，中心保留机身。黄白火星沿撞击切线飞散。
  for (const side of [-1,1]) {
    const across = side * (superWing ? 23 : 15);
    const px = x - Math.sin(a)*across, py = y + Math.cos(a)*across;
    g.fxs.emit("streak","over",px,py,{rot:a,ax:0,w0:12,w1:len,h0:saw?6:10,h1:1,life:.16,color});
    if (!g.settings.reduceMotion) g.fxs.sparks(px,py,color,3,100);
  }
  if (superWing) {
    startRift(g,t,a,dmg,area,credit,chillOnce);
    // 尾武决定追斩形态。独立的尾座强化仅影响实际尾武，不写入终极武器词条。
    line(a,len,1);
    if (hammer) pulse(86*area,.75,color);
    else if (saw) {
      pulse(47*area,.35,color);
      pulse(59*area,.35,0xfff6d2);
    } else if (rig.id==="axe") {
      line(a+.68,118*area,.36,cx-59*area*Math.cos(a+.68),cy-59*area*Math.sin(a+.68));
      line(a-.68,118*area,.36,cx-59*area*Math.cos(a-.68),cy-59*area*Math.sin(a-.68));
    } else if (rig.id==="saber") line(a,len+135*area,.75);
    else if (rig.id==="lance") {
      line(a,len+190*area,.7);
      g.fxs.beam(x,y,a,len+190*area,5,color,.18);
    } else if (rig.id==="hook") {
      pulse(119*area,.55,color);
      let pulled=0;
      for(const e of g.enemies) {
        if(dist(e.x,e.y,cx,cy)<=119*area && reel(g,{x:cx,y:cy},e,86) && ++pulled===2) break;
      }
    } else if (rig.id==="disc") {
      castDisc(g,{x,y},s,a,170*area,18*area,dmg*.36,id,credit);
    } else if (rig.id==="aegis") {
      pulse(78*area,.45,color);
      reflect(g,{x,y},100*area,1,dmg*.65,id,credit);
    } else line(a+Math.PI,len,.65,cx,cy);
    if (hasTrait(trait, "val_cross")) line(a+Math.PI/2,190*area,.7,cx+Math.sin(a)*95*area,cy-Math.cos(a)*95*area);
    if (hasTrait(trait, "val_nova")) pulse(108*area,.55,0xff8e44);
    if (hasTrait(trait, "val_leech")) {
      const h=r.segs[0], max=h.shieldMax||0;
      h.shield=Math.min(max,(h.shield||0)+max*.03);
      g.fxs.ring(h.x,h.y,0x56ffad,14,46,.34);
    }
    if (hasTrait(trait, "val_arc")) {
      let n=0;
      for (const e of g.enemies) {
        if (e===t || e.dead || dist(e.x,e.y,cx,cy)>245*area) continue;
        const l=dist(e.x,e.y,cx,cy);
        g.fxs.emit("wbVolt","over",(cx+e.x)/2,(cy+e.y)/2,{rot:Math.atan2(e.y-cy,e.x-cx),w0:l,w1:l,h0:16,h1:4,color:0x66eaff,life:.26});
        g.hurtEnemy(e,dmg*.5,{src:id,credit,fromX:cx,fromY:cy});
        if(++n===3) break;
      }
    }
    if (hasTrait(trait, "val_freeze")) g.fxs.emit("crystal","over",cx,cy,{w0:25,w1:75,color:0x80faff,life:.4});
  } else if (saw) {
    pulse(radius,1,color,x,y);
    arc(g,x,y,a+Math.PI*.5,60*area,color);
  } else if (hammer) {
    pulse(radius,1,color);
    if (variant) pulse(radius*1.6,.35*variant,0xf2c5ff);
    g.fxs.sparks(cx,cy,color,10,125);
  } else {
    line(a,len,1);
    // 同协反斩即时结算。燕返的追斩由飞行状态驱动，穿过目标再折返。
    if(r.triads.some(p=>p.active && p.ev.a===id)) line(a+Math.PI,len,.65,cx,cy);
  }
  return true;
}
