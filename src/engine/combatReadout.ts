import { airPose } from "./airWing";
import { SKILLS } from "../config/r3";
import { bladeTip } from "./tailBlade";
import type { Game, Run } from "./Game";

/** 熔岩按空间采样，伤害按时间结算。原地转身和高刷新率都不叠伤。 */
export function leaveLava(g: Game) {
  const point = bladeTip(g.run!.segs);
  const last = g.lava.at(-1);
  if (last && Math.hypot(point.x-last.x,point.y-last.y) < 8) {
    last.t = 1.8;
    return;
  }
  g.lava.push({...point,t:1.8});
}

export function drawLava(g: Game) {
  const fx = g.fx;
  const points = g.lava;
  for (let i=0; i<points.length; i++) {
    const p = points[i];
    const last = points[i-1];
    const fade = Math.min(1,p.t*1.6);
    const width = (7+4*p.t+2*Math.sin(p.x*0.14+p.y*0.19))*fade;
    if (last && Math.hypot(p.x-last.x,p.y-last.y) < 40) {
      fx.moveTo(last.x,last.y).lineTo(p.x,p.y).stroke({width:width*1.9, color:0xe7420a, alpha:0.55*fade, cap:"round"});
      fx.moveTo(last.x,last.y).lineTo(p.x,p.y).stroke({width:width*0.67, color:0xff941d, alpha:0.94*fade, cap:"round"});
    }
    const phase = g.settings.reduceMotion ? 0 : p.t*6+p.x*0.2;
    fx.circle(p.x,p.y+Math.sin(phase)*3,width*0.24).fill({color:0xffed89,alpha:0.9*fade});
    if (i%2===0) {
      const drift = Math.cos(p.y*0.3+p.x*0.4);
      const spark = g.settings.reduceMotion ? 0 : (1.8-p.t)*8;
      fx.circle(p.x+drift*11,p.y-7-spark,1.6*fade).fill({color:0xffcc4a,alpha:0.95*fade});
    }
    if (i%3===0) g.fxs.draw("glow","under",p.x,p.y,0,50,50,0xff5400,fade*0.6);
  }
}

export function chargePulse(run: Run) {
  let total = 0;
  for (const s of run.segs) {
    const max = s.shieldMax ?? 0;
    if (!max || s.paralyzed || s.hp <= 0) continue;
    const before = s.shield || 0;
    s.shield = Math.min(max, before+max*SKILLS.pulseRestore);
    s.shieldFlash = 0.2;
    total += s.shield-before;
  }
  return total;
}

/** Q 的火控标记随炮台转向，E 的六边形随各节护盾移动。 */
export function drawSystems(g: Game) {
  const r = g.run!;
  const t = g.settings.reduceMotion ? 0 : r.runT;
  const fx = g.fx;
  if (!r.pulseT && !r.overclockT && r.char !== "volt") return;
  const surge = r.overclockT > 0;
  const dome = r.pulseT > 0;
  for (let i=0; i<r.segs.length; i++) {
    const s = airPose(g,r.segs[i]);
    if (s.paralyzed) continue;
    const {x,y,radius} = s;
    const prev = i ? airPose(g,r.segs[i-1]) : undefined;
    if (r.char === "volt" && s.weaponId && prev?.weaponId && !prev.paralyzed) {
      const k = 0.5+0.5*Math.sin(t*13+i);
      fx.moveTo(prev.x,prev.y).lineTo((x+prev.x)*0.5+3,(y+prev.y)*0.5-4).lineTo(x,y).stroke({width:2.2,color:0x87f6ff,alpha:0.72});
      g.fxs.draw("star","over",x+k*(prev.x-x),y+k*(prev.y-y),0,12,12,0xa2fdff,1);
    }
    if (dome) {
      const rad = radius+7;
      for (let j=0;j<=6;j++) {
        const a = Math.PI*j/3;
        const xx=x+Math.cos(a)*rad, yy=y+Math.sin(a)*rad;
        if (j) fx.lineTo(xx,yy); else fx.moveTo(xx,yy);
      }
      fx.fill({color:0x19bbff,alpha:0.12}).stroke({width:2.4,color:0x81edff,alpha:0.82});
    }
    if (surge && (s.weaponId || i===0)) {
      const a=s.weaponId ? s.aim : s.ang;
      const v=(t*3.2+i*0.17)%1;
      const n=radius+4+v*9;
      const dx=Math.cos(a), dy=Math.sin(a);
      const px=x+n*dx,py=y+n*dy;
      fx.moveTo(px-dx*8-dy*11,py-dy*8+dx*11).lineTo(px,py)
        .lineTo(px-dx*8+dy*11,py-dy*8-dx*11).stroke({color:0xffe967,width:3.5,alpha:1-0.5*v});
      g.fxs.draw("glow","under",x,y,0,78,78,0xff9219,0.55);
      fx.circle(x,y,radius+3).stroke({color:0xffb433,width:2.3,alpha:0.85});
    }
  }
}
