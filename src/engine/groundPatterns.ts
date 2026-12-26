import type { Enemy, Game, Seg } from "./Game";
import { clamp, dist } from "../gameplay/math";
import { wallBetween } from "../gameplay/terrain";

type Shot = Game["bullets"][number];
export interface Lob { x:number; y:number; duration:number; height:number }

/** 远程火力让近处的小怪穿过火线。手动射击从不调用此选靶逻辑。 */
export function sniperTarget(g:Game, s:Seg, range:number, armedOnly:boolean):Enemy|null {
  let best:Enemy|null=null, rank=-1, far=0;
  for (const e of g.enemies) {
    if (e.dead || (armedOnly && (e.armT??0)>0)) continue;
    const d=(e.x-s.x)**2+(e.y-s.y)**2;
    const priority=e.boss ? 2 : e.elite ? 1 : 0;
    if (d>=range*range || priority<rank || (priority===rank && d<=far)) continue;
    if (wallBetween(g.terrain,s.x,s.y,e.x,e.y)) continue;
    best=e; rank=priority; far=d;
  }
  return best;
}

/** 投射中只记录落点，不提前生成毒区。弹道高度只参与绘制，不改变落点。 */
export function lobVials(g:Game,s:Seg,landing:{x:number;y:number},power:number,area:number,dmg:number,color:string) {
  const dx=landing.x-s.x, dy=landing.y-s.y;
  for(let k=0;k<=power;k++) {
    const f=1-k/(power+1);
    const x=s.x+dx*f, y=s.y+dy*f;
    const span=dist(s.x,s.y,x,y);
    const duration=.18+span/680;
    const lob={x,y,duration,height:Math.min(98,25+span*.25)};
    g.spawnBullet(s.x,s.y,Math.atan2(dy,dx),{spd:span/duration,dmg:k ? dmg*.5 : dmg,r:6,
      src:"poison",alpha:1,color,life:duration,lob,aoe:70*area,special:s.mods?.special});
  }
}

export function tickVial(g:Game,b:Shot,lob:Lob,dt:number) {
  b.life-=dt;
  b.x=lob.x-b.vx*Math.max(0,b.life);
  b.y=lob.y-b.vy*Math.max(0,b.life);
  if (b.life>1e-6) return false;
  const r=b.aoe!;
  g.zones.push({kind:"poison",x:lob.x,y:lob.y,r,t:3.2,dps:b.dmg,color:b.color,special:b.special,landingDelay:clamp(dt+b.life,0,dt)});
  g.fxs.ring(lob.x,lob.y,0xb3ff57,5,r,.28);
  g.fxs.sparks(lob.x,lob.y,0xc9ff68,g.settings.reduceMotion?3:10,160);
  return true;
}

export function drawVial(g:Game,b:Shot,lob:Lob) {
  const k=clamp(1-b.life/lob.duration,0,1), x=b.x;
  const h=4*k*(1-k)*lob.height;
  const y=b.y-h, a=g.settings.reduceMotion ? -.65 : k*8;
  const pen=g.fx, c=Math.cos(a), d=Math.sin(a);
  const radius=b.aoe!*(.88+.12*k);
  // 四段断开的落点角标，避免被误读为敌方红圈。
  for (let i=0;i<4;i++) {
    const t=i*Math.PI/2;
    pen.moveTo(lob.x+Math.cos(t-.12)*radius,lob.y+Math.sin(t-.12)*radius)
      .lineTo(lob.x+Math.cos(t)*radius,lob.y+Math.sin(t)*radius)
      .lineTo(lob.x+Math.cos(t+.12)*radius,lob.y+Math.sin(t+.12)*radius)
      .stroke({color:0xc9ff79,width:2,alpha:.46+k*.37});
  }
  pen.circle(x,b.y,6).fill({color:0x020810,alpha:.48});
  g.fxs.draw("glow","under",x,y,0,37,37,0xaaff26,.64);
  const line=(from:number,to:number,width:number,color:number)=>pen.moveTo(x+from*c,y+from*d)
    .lineTo(x+to*c,y+to*d).stroke({width,color});
  line(-10,10,12,0x0c1b27); line(-9,9,8,0x849cac); line(-6,6,9,0x6ca920);
  line(-6,6,5,0xccff68); line(-4,3,2,0xffffff);
}

/** 每次喷出的火流有确定的速度和长度，随离开喷口的距离向外扩张。 */
export function drawJet(g:Game,b:Shot,a:number) {
  const t=clamp(1-b.life/b.jet!.duration,0,1), heat=1-t;
  const length=16+Math.min(46,t*b.jet!.range), size=b.r*2.5;
  g.fxs.draw("streak","under",b.x,b.y,a,length*1.3,size*1.45,0xff4817,.43,.83);
  g.fxs.draw("streak","over",b.x,b.y,a,length,size,0xff8519,.87,.88);
  g.fxs.draw("streak","over",b.x,b.y,a,length*.8,size*.54,heat>.62?0xfff5da:0xffcd4e,.91,.9);
  g.fxs.draw("glow","over",b.x,b.y,a,size,size,0xff671a,.48);
}
