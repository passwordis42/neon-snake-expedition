import { clamp, lerp } from "../gameplay/math";
import type { TailId, tailStats } from "../gameplay/tail";
import type { Game, Seg } from "./Game";
import { drawEdge } from "./tailArt";

export interface Strike {
  x:number; y:number; a:number; length:number; half:number;
  side:number; start:number; period:number;
}
type Point = { x:number; y:number };
type Stats = ReturnType<typeof tailStats>;
const unit = (u:number) => clamp(u,0,1);
const smooth = (v:number) => { const u=unit(v); return u*u*(3-2*u); };

/** 沿弧线铺一条两端收尖的切面。内缘的切线比外缘稍慢，前端有厚度、后端拉出丝线。 */
function crescent(g:Game, p:Point, from:number, to:number, radius:number, width:number, color:number, alpha:number) {
  if (alpha<.015 || Math.abs(to-from)<.025) return;
  const n=Math.ceil(4+Math.abs(to-from)*6);
  // WebGL 矢量层按凸多边形填色，弯月需分成独立的四边形条带，首尾各一枚三角形。
  let x=p.x+radius*Math.cos(from), y=p.y+radius*Math.sin(from), ix=x, iy=y;
  for (let i=1;i<=n;i++) {
    const f=i/n, a=lerp(from,to,f), c=Math.cos(a), s=Math.sin(a);
    const d=radius-width*(.38+.62*f)*Math.sin(Math.PI*f);
    const nx=p.x+radius*c, ny=p.y+radius*s, ni=p.x+d*c, nj=p.y+d*s;
    g.fx.moveTo(x,y).lineTo(nx,ny);
    if (i<n) g.fx.lineTo(ni,nj);
    if (i>1) g.fx.lineTo(ix,iy);
    g.fx.closePath();
    x=nx;y=ny;ix=ni;iy=nj;
  }
  g.fx.fill({color,alpha});
}

/** 由宽到细的光锋与刃口后方的碎屑。所有尺寸相对实际命中半径。 */
function sweep(g:Game, st:Strike, id:TailId, radius:number, color:number, u:number) {
  const progress=smooth(.12+u*2.35);
  const a=st.a-st.half*st.side;
  const span=st.half*st.side*2;
  const start=a+span*smooth((u-.22)*2.05), end=a+span*progress;
  const fade=1-smooth((u-.26)*2.25);
  if (fade<=0) return;
  const outer=st.length+radius*.65;
  const width=id==="axe"?32:id==="saber"?16:id==="saw"?12:22;
  const reduced=g.settings.reduceMotion;
  const saw=id==="saw", shield=id==="aegis";
  const segments=shield?6:saw?8:1;
  // 盾片与锯齿逐段点亮，刀斧使用连续的弧面和内侧副刃。
  if (!reduced) crescent(g,st,start,end,outer+3,width*2.15,color,.21*fade);
  for (let i=0;i<segments;i++) {
    const from=lerp(start,end,i/segments);
    const to=lerp(start,end,(i+(segments===1?1:.91))/segments);
    crescent(g,st,from,to,outer,width,color,.8*fade);
    if (!reduced) crescent(g,st,from,to,outer,6,0xf4ffff,fade);
  }
  if (reduced) return;
  const inner=st.length*(id==="blade" ? .72 : .85);
  crescent(g,st,start-.085*span,end-.065*span,inner,id==="blade"?13:6,color,.84*fade);
  crescent(g,st,start-.085*span,end-.065*span,inner,3,0xffffff,.87*fade);
  if (id==="saber" || id==="axe") crescent(g,st,start,end-.12*span,outer+7,3,color,.8*fade);
  if (shield) return;
  for (let i=1;i<=5;i++) {
    const t=i/6;
    if (progress<t) break;
    const phase=progress-t, angle=a+span*t;
    const d=outer+phase*(saw?11:19);
    const x=st.x+Math.cos(angle)*d, y=st.y+Math.sin(angle)*d;
    const da=angle+st.side*(i%2 ? .89 : 1.4);
    const len=(saw?9:15)*(1-phase);
    g.fx.moveTo(x,y).lineTo(x+Math.cos(da)*len,y+Math.sin(da)*len)
      .stroke({color:i%2?color:0xffffff,width:i%2?2:1.3,alpha:fade*(1-phase)});
  }
}

/** 锤头砸出的地裂、枪尖穿越时的双侧气流与飞轮的旋出轨。 */
function impact(g:Game, st:Strike, id:TailId, stats:Stats, u:number) {
  const fade=1-smooth(u*1.7);
  if (fade<=0 || g.settings.reduceMotion) return;
  const x=st.x+Math.cos(st.a)*st.length, y=st.y+Math.sin(st.a)*st.length;
  const color=stats.color;
  if (id==="hammer") {
    const size=82*stats.area*smooth(u*3.5);
    for(let i=0;i<7;i++) {
      const a=st.a+2*Math.PI*i/7;
      g.fx.moveTo(x,y).lineTo(x+Math.cos(a)*size*.48,y+Math.sin(a)*size*.48)
        .lineTo(x+Math.cos(a+.25)*size*.64,y+Math.sin(a+.25)*size*.64)
        .lineTo(x+Math.cos(a)*size,y+Math.sin(a)*size)
        .stroke({width:3*fade,color:i%2?color:0xfff5ff,alpha:.92*fade});
    }
    g.fxs.draw("star","over",x,y,st.a,72*fade,72*fade,color,fade);
  } else if (id==="lance") {
    for(const side of [-1,1]) {
      const a=st.a+side*.13, d=st.length*(.3+.45*u);
      g.fx.moveTo(x,y).lineTo(x-Math.cos(a)*d,y-Math.sin(a)*d).stroke({color,width:2,alpha:fade});
    }
  } else if (id==="disc") {
    const p={x,y}, a=st.a+u*7;
    for(const side of [a,a+Math.PI]) crescent(g,p,side,side+2.5,stats.radius*(1.2+u),9,color,fade);
  }
}

/** 连续四个关节把尾座转向和刀尖的甩动分开，弧线末端的切线决定刀身朝向。 */
function whip(g:Game, s:Seg, a:number, bend:number, length:number, color:number) {
  let x=s.x, y=s.y;
  const n=4, step=length/n;
  for(let i=0;i<n;i++) {
    const angle=a-bend*(1-i/(n-1));
    const nx=x+Math.cos(angle)*step, ny=y+Math.sin(angle)*step;
    const width=14-i*1.6;
    g.fx.moveTo(x,y).lineTo(nx,ny).stroke({width:width+2,color:0x07162b,cap:"round"});
    g.fx.moveTo(x,y).lineTo(nx,ny).stroke({width,color:0x3b5272,cap:"round"});
    g.fx.circle(nx,ny,width*.54).fill({color:0x0b1931}).stroke({color:0x8babc8,width:1.25});
    g.fx.circle(nx,ny,width*.25).fill({color});
    x=nx;y=ny;
  }
  return {x,y};
}

/** 出刀、掠过、收刀、反向蓄势。身节走位由轨迹决定，尾座关节不牵动主炮或改变碰撞体。 */
export function drawTailMotion(g:Game, s:Seg, id:TailId, color:number, stats:Stats, st?:Strike) {
  const facing=s.ang+Math.PI;
  if (!st || g.run!.runT>=st.start+st.period) {
    drawEdge(g,id,s.x,s.y,facing,stats.reach,stats.radius,color);
    return;
  }
  const u=unit((g.run!.runT-st.start)/st.period);
  const fast=id==="saw";
  const drive=smooth(.12+u*2.35);
  const recovery=smooth((u-.42)/.33);
  const wind=smooth((u-.78)/.22);
  const kick=(1-recovery)*smooth(u*6+.6);
  const moving=!g.settings.reduceMotion;
  const sweepOffset=st.side*st.half*((2*drive-1)*(1-recovery)+.92*wind);
  const swing=id==="hammer"?st.side*(.18*kick-.7*wind):sweepOffset;
  const angle=facing+(moving?swing:0);
  const extra=(st.length-stats.reach)*(1-smooth((u-.27)/.37));
  const length=stats.reach+extra;
  if (st.half>0) sweep(g,st,id,stats.radius,stats.color,u);
  else impact(g,st,id,stats,u);
  if (!moving) {
    drawEdge(g,id,s.x,s.y,facing,length,stats.radius,color);
    return;
  }
  const bend=st.half ? st.side*(fast ? .34 : .9)*Math.sin(Math.PI*drive) : 0;
  const neck=Math.min(44,stats.reach*.34)*(kick+.55*wind);
  const base=neck>6 ? whip(g,s,angle,bend,neck,color) : s;
  const len=length-(neck>6?neck:0);
  drawEdge(g,id,base.x,base.y,angle,len,stats.radius,color);
  if (u<.46 && !fast) {
    const x=base.x+len*Math.cos(angle), y=base.y+len*Math.sin(angle);
    g.fxs.draw("star","over",x,y,angle+st.side*1.45,30,12,0xfaffff,.93*(1-u));
  }
}

/** 剑气为带有前锋、内刃和尾丝的实体弧面，旋锯波则有六枚外翻锯齿。 */
export function drawTailWave(g:Game, w:Point & {a:number;radius:number;color:number;kind:TailId}) {
  const { x,y,a,radius:r,color }=w;
  if (w.kind==="saw") {
    const phase=g.settings.reduceMotion?0:g.run!.runT*13;
    for(let i=0;i<6;i++) {
      const angle=phase+i*Math.PI/3;
      crescent(g,w,angle,angle+.99,r,14,color,.98);
    }
    g.fx.circle(x,y,r*.6).stroke({width:2,color:0xffffff});
    return;
  }
  const p={x:x-r*Math.cos(a),y:y-r*Math.sin(a)};
  const arc=w.kind==="axe"?1.35:1.08;
  crescent(g,p,a-arc,a+arc,r*1.24,r*.9,color,.3);
  crescent(g,p,a-arc,a+arc,r*1.14,r*.55,color,.94);
  crescent(g,p,a-arc,a+arc,r*1.14,4,0xf1ffff,1);
  if(g.settings.reduceMotion) return;
  for(const side of [-1,1]) {
    const d=a+side*.68;
    const tx=p.x+Math.cos(d)*r, ty=p.y+Math.sin(d)*r;
    g.fx.moveTo(tx,ty).lineTo(tx-Math.cos(a)*r,ty-Math.sin(a)*r).stroke({color,width:2,alpha:.75});
  }
  g.fxs.draw("glow","over",x,y,a,r*1.8,r*2.5,color,.3);
}
