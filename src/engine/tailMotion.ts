import { clamp, lerp } from "../gameplay/math";
import type { TailId, tailStats } from "../gameplay/tail";
import type { Game, Seg } from "./Game";
import { drawEdge } from "./tailArt";
import { COMBOS } from "./tailSkills";

export interface Strike {
  x:number; y:number; a:number; length:number; half:number;
  side:number; start:number; period:number; index:number; last:boolean; charged:boolean; hit:boolean;
}
type Point = { x:number; y:number };
type Stats = ReturnType<typeof tailStats>;
const unit = (u:number) => clamp(u,0,1);
const smooth = (v:number) => { const u=unit(v); return u*u*(3-2*u); };

/** 沿弧线铺一条两端收尖的切面。内缘的切线比外缘稍慢，前端有厚度、后端拉出丝线。 */
function crescent(g:Game, p:Point, from:number, to:number, radius:number, width:number, color:number, alpha:number) {
  if (alpha<.015 || radius<1 || Math.abs(to-from)<.025) return;
  width=Math.min(width,radius);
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

/** 只保存命中瞬间的世界坐标。余痕不会跟着尾座移动，也不参与碰撞。 */
export interface Aftercut extends Point {
  a:number; half:number; radius:number; at:number; color:number;
}

export function drawAftercut(g:Game,cut:Aftercut) {
  const age=g.run!.runT-cut.at;
  const reduced=g.settings.reduceMotion;
  const t=age/(reduced?.46:.82);
  if(t<=0 || t>=1) return;
  const light=smooth(age/.085)*(1-smooth(t));
  const span=cut.half*2;
  const from=cut.a-cut.half+span*.24*t*t;
  const to=cut.a+cut.half* Math.min(1,age/.08);
  const r=cut.radius+(reduced?0:7*t);
  const width=15-11*t;
  if(!reduced) crescent(g,cut,from,to,r+3,width*1.95,cut.color,.23*light);
  crescent(g,cut,from,to,r,width,cut.color,.78*light);
  if(!reduced) {
    crescent(g,cut,from,to,r,4,0xf4ffff,.96*light);
    crescent(g,cut,from+span*.17,to,r+3+8*t,2,cut.color,.65*light);
  }
}

/** 由宽到细的光锋与刃口后方的碎屑。所有尺寸相对实际命中半径。 */
function sweep(g:Game, st:Strike, id:TailId, radius:number, color:number, u:number) {
  const progress=smooth((u-.14)/.48);
  const a=st.a-st.half*st.side;
  const span=st.half*st.side*2;
  const start=a+span*smooth((u-.47)*2), end=a+span*progress;
  const fade=1-smooth((u-.61)*2.95);
  if (fade<=0) return;
  const outer=st.length+radius*.65;
  const width=(id==="axe"?32:id==="saber"?16:id==="saw"?12:22)*(st.last?1.18:.76);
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
  if (st.last) {
    // 收锋时从主刃分离出一条外侧流光，快速割开后破碎。
    const flare=smooth((u-.25)*4);
    crescent(g,st,start,end,outer+8+flare*12,5*fade,color,.83*fade);
    if(st.charged) crescent(g,st,start,end,outer+16+flare*20,7*fade,0xffffff,.92*fade);
  }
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
  const fade=1-smooth(u*1.5);
  if (fade<=0 || g.settings.reduceMotion) return;
  const x=st.x+Math.cos(st.a)*st.length, y=st.y+Math.sin(st.a)*st.length;
  const color=stats.color;
  if (id==="hammer") {
    const size=(st.last?114:82)*stats.area*smooth(u*3.5);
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

/** 余辉、刃口、冲击线单独绘制，8 节的前方回响只借用能量轨迹，不额外挂武器。 */
function trails(g:Game, id:TailId, stats:Stats, st:Strike, u:number, color:number) {
  if (st.half>0) sweep(g,st,id,stats.radius,color,u);
  if (u>=.38 && !st.half) impact(g,st,id,stats,u-.38);
  if (id==="aegis" && u>.38) {
    const x=st.x+Math.cos(st.a)*st.length, y=st.y+Math.sin(st.a)*st.length;
    const size=(st.last?108:66)*stats.area;
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3+st.a;
      crescent(g,{x,y},a,a+.95,size*smooth((u-.38)*3),8,color,1-smooth((u-.62)*2.7));
    }
  }
  if (g.settings.reduceMotion) return;
  if (id==="lance") {
    const d=st.length*smooth(u*2.65), a=st.a;
    const x=st.x+Math.cos(a)*d,y=st.y+Math.sin(a)*d;
    const w=st.last?13:7;
    for(const k of [-1,1]) {
      g.fx.moveTo(x,y).lineTo(st.x-Math.sin(a)*k*w,st.y+Math.cos(a)*k*w)
        .lineTo(st.x+Math.cos(a)*d*.3,st.y+Math.sin(a)*d*.3)
        .closePath().fill({color,alpha:.87*(1-u)});
    }
  }
}

export function drawStrikeTrail(g:Game,id:TailId,stats:Stats,st:Strike) {
  if (g.run!.runT>=st.start+st.period) return;
  const u=unit((g.run!.runT-st.start)/st.period);
  trails(g,id,stats,st,u,st.charged && st.last ? 0xffef6e : stats.color);
}

export function drawEcho(g:Game,id:TailId,stats:Stats,st:Strike) {
  const u=unit((g.run!.runT-st.start)/st.period);
  const color=st.charged?0xffef6e:stats.color;
  trails(g,id,stats,st,u,color);
  if(!g.settings.reduceMotion) for(const d of [-1,1]) {
    const a=st.a+d*.55, k=st.length*(.3+.25*u);
    g.fxs.draw("streak","over",st.x+k*Math.cos(a),st.y+k*Math.sin(a),a,k,9,color,1-u);
  }
}

/** 静置只绘制固定在最后一节上的武器。单次起势、掠过和收刀不改变蛇身朝向。 */
export function drawTailMotion(g:Game, s:Seg, id:TailId, color:number, stats:Stats, st?:Strike) {
  const facing=s.ang+Math.PI;
  if (!st || g.run!.runT>=st.start+st.period) {
    drawEdge(g,id,s.x,s.y,facing,stats.reach,stats.radius,color);
    return;
  }
  const u=unit((g.run!.runT-st.start)/st.period);
  const glow=st.charged && st.last?0xffef6e:stats.color;
  if (g.settings.reduceMotion) {
    drawEdge(g,id,s.x,s.y,facing,stats.reach,stats.radius,color);
    return;
  }
  const drive=smooth((u-.14)/.48);
  const rise=smooth(u/.14);
  const release=st.last?1-smooth((u-.68)/.32):1;
  const strike=smooth((u-.08)/.30)*(1-smooth((u-.5)/.4));
  const hammer=id==="hammer", thrust=id==="lance" || id==="hook" && !st.last;
  let swing=st.side*st.half*(2*drive-1);
  if(hammer) swing=st.last?.14*Math.sin(2*Math.PI*u):-.72*smooth(u*5)*(1-smooth((u-.2)/.18));
  if(thrust || id==="disc") swing=0;
  if(id==="aegis") swing*=.24;
  if(id==="saw" && !st.last) swing*=.35;
  const angle=facing+((COMBOS[id][0].turn??0)+swing)*rise*release;
  const lunge=hammer || thrust || id==="aegis";
  const wind=lunge ? Math.sin(Math.PI*unit(u/.32))*stats.reach*.18 : 0;
  const length=stats.reach-wind+(id==="disc" ? 0 : st.length-stats.reach)*strike;
  const bend=st.side*(id==="saw"?.16:.78)*Math.sin(Math.PI*drive);
  const neck=lunge ? 0 : Math.min(39,stats.reach*.32)*strike;
  const base=neck>6 ? whip(g,s,angle,bend,neck,glow) : s;
  const len=length-(neck>6?neck:0);
  drawEdge(g,id,base.x,base.y,angle,len,stats.radius,color,0,u);
  const x=base.x+len*Math.cos(angle), y=base.y+len*Math.sin(angle);
  if(id==="hook" && !st.last) {
    for(let i=1;i<=8;i++) {
      g.fx.circle(lerp(s.x,x,i/9),lerp(s.y,y,i/9),3.5).fill({color:0x0a1930})
        .stroke({color:glow,width:1.4});
    }
  }
  if(strike>.08) {
    g.fxs.draw("star","over",x,y,angle+st.side*1.45,st.last?49:32,15,0xfaffff,strike);
    if(st.last) g.fxs.draw("streak","over",x,y,angle+Math.PI*.5,74,12,glow,.84*strike);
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
