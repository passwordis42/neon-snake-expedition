import { bladeTip } from "./tailBlade";
import type { Game } from "./Game";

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

/** 电弧连在相邻蛇节之间，飞行武器离巢时不把电弧拖到远处。 */
export function drawSystems(g: Game) {
  const r = g.run!;
  if (r.char !== "volt") return;
  const t = g.settings.reduceMotion ? 0 : r.runT;
  for (let i = 1; i < r.segs.length; i++) {
    const s = r.segs[i], prev = r.segs[i - 1];
    if (!s.weaponId || s.paralyzed || !prev.weaponId || prev.paralyzed) continue;
    const { x, y } = s;
    const k = 0.5 + 0.5 * Math.sin(t * 13 + i);
    g.fx.moveTo(prev.x, prev.y).lineTo((x + prev.x) * 0.5 + 3, (y + prev.y) * 0.5 - 4).lineTo(x, y)
      .stroke({ width: 2.2, color: 0x87f6ff, alpha: 0.72 });
    g.fxs.draw("star", "over", x + k * (prev.x - x), y + k * (prev.y - y), 0, 12, 12, 0xa2fdff, 1);
  }
}
