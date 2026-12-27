import { WEAPONS } from "../config/weapons";
import type { Game, Seg } from "./Game";
import { clamp } from "../gameplay/math";
import { JET_FRAMES } from "./statusArt";

// 正常攻击间隔内保持喷口连贯。松手时留 60 ms 淡出，不改变火流命中寿命。
const JET_LINK = WEAPONS.flamer.cd + .06;
type Shot=Game["bullets"][number];
export interface Jet {
  duration:number; range:number; radius:number;
  mount:number; barrel:number; lane:number;
}

export function fireLane(owner:Seg, muzzle:Seg, aim:number, range:number, radius:number) {
  const barrel=owner===muzzle ? 0 : Math.sign((muzzle.y-owner.y)*Math.cos(aim)-(muzzle.x-owner.x)*Math.sin(aim));
  return {duration:range/320,range,radius,mount:owner.id,barrel};
}

/** 同一喷口的同一股火流按发射顺序相连。只读本帧仍存在的判定点，不额外产生子弹或伤害。 */
const strands=new Map<number,Shot>();
export function drawJets(g:Game) {
  strands.clear();
  for(let i=g.bullets.length-1;i>=0;i--){
    const b=g.bullets[i], j=b.jet;
    if(!j)continue;
    const k=j.mount*32+(j.barrel+1)*8+j.lane;
    drawJet(g,b,strands.get(k));
    strands.set(k,b);
  }
  strands.clear();
}

export function drawJet(g:Game,b:Shot,next?:Shot) {
  const jet=b.jet!, age=clamp(jet.duration-b.life,0,jet.duration), t=age/jet.duration;
  const calm=g.settings.reduceMotion;
  const clock=calm ? 0 : g.run!.runT;
  const a=Math.atan2(b.vy,b.vx), ux=Math.cos(a), uy=Math.sin(a);
  const fade=clamp(b.life/.16,0,1);
  // 两次火控采样之间的火焰仍由喷口流向前锋。大角度折返、瞬移及断火时不跨空白连线。
  const reach=Math.min(56,age*320);
  let x=b.x-ux*reach,y=b.y-uy*reach;
  let tipX=b.x,tipY=b.y;
  if(next && (age-(next.jet!.duration-next.life))<JET_LINK+.03 && b.vx*next.vx+b.vy*next.vy>61000 &&
     Math.hypot(b.x-next.x,b.y-next.y)<112) {
    // 发射判定从装甲中心出发，画面从炮口出发，避免火焰周期性回跳到炮身。
    const fresh=Math.max(0,(jet.barrel?13:19)-(next.jet!.duration-next.life)*320);
    x=next.x+next.vx*(fresh/320);y=next.y+next.vy*(fresh/320);
  }else if(!next && age<JET_LINK) {
    const s=g.run!.segs.find(seg=>seg.id===jet.mount);
    if(s && !s.paralyzed && s.weaponId==="flamer" && Math.hypot(s.x-b.x,s.y-b.y)<107) {
      const c=Math.cos(s.aim), d=Math.sin(s.aim);
      const f=jet.barrel?13:19, h=jet.barrel*10;
      const k=clamp((JET_LINK-age)/.055,0,1);
      x+=(s.x+c*f-d*h-x)*k;
      y+=(s.y+d*f+c*h-y)*k;
      if(age*320<f && (tipX-x)*c+(tipY-y)*d<0){tipX=x;tipY=y;}
      if(jet.lane===1){
        g.fxs.draw("glow","over",x,y,s.aim,42,27,0xff651a,k*.75);
        g.fxs.draw("streak","over",x+c*10,y+d*10,s.aim,39,12,0xfff9ab,k);
      }
    }
  }

  const dx=tipX-x,dy=tipY-y;
  const length=Math.hypot(dx,dy);
  const rot=dx*ux+dy*uy>1?Math.atan2(dy,dx):a;
  const radius=b.r;
  const phase=clock*12+jet.lane*4+jet.barrel+jet.mount;
  const count=clamp(Math.ceil(length/20),1,6);
  const alpha=fade*(Math.abs(jet.lane)===1 ? .94 : .76);
  // 亮芯在根部，外缘随实际命中宽度扩散，末端逐渐转暗破碎。
  g.fxs.draw("glow","under",x+dx*.5,y+dy*.5,rot,length+radius*4,radius*4.3,0xff380d,alpha*.53);
  for(let i=0;i<count;i++){
    const u=(i+.5)/count;
    const wave=phase-(age-(1-u)*length/320)*27;
    const bend=Math.sin(wave)*radius*.23;
    const px=x+dx*u-uy*bend,py=y+dy*u+ux*bend;
    const size=radius*(.79+.21*u);
    const frame=JET_FRAMES[calm?0:Math.floor(Math.abs(wave)*.78)%JET_FRAMES.length];
    const w=length/count*1.52+size*(1.53+.26*Math.cos(wave));
    g.fxs.draw(frame,"body",px,py,rot+.18*Math.sin(wave),w,size*2.85,t>.78?0xff994e:0xffffff,alpha);
    if(!calm && i===0){
      const k=jet.lane>0?1:-1;
      const offset=k*size*(.78+.5*Math.cos(wave*.6));
      g.fxs.draw("spark","over",px-uy*offset,py+ux*offset,rot+.29*k,7+5*Math.sin(wave),2.3,0xffb331,alpha);
    }
  }
  g.fxs.draw("streak","over",x+dx*.5,y+dy*.5,rot,length+17,radius*.97,0xffda69,alpha*(1-t)*.7);
}
