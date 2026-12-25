import type { Game } from "./Game";
import type { TailId } from "../gameplay/tail";

const steel = 0x495f81, armor = 0x182641, ice = 0xe8ffff;
export function drawEdge(g: Game, id:TailId, x:number, y:number, a:number, len:number, radius:number, color:number) {
  const dx=Math.cos(a), dy=Math.sin(a), f=g.fx;
  function plate(fill:number, ...p:number[]) {
    for (let i=0; i<p.length; i+=2) {
      const u = x + dx*p[i] - dy*p[i+1], v=y + dy*p[i] + dx*p[i+1];
      if (!i) f.moveTo(u,v); else f.lineTo(u,v);
    }
    f.closePath().fill({color:fill}).stroke({color:0x081428,width:1.3});
  }
  function jewel(t:number,r:number,fill:number) {
    f.circle(x+t*dx,y+t*dy,r).fill({color:fill}).stroke({width:1.3,color:0x081428});
  }
  const h=radius, shaft=id==="blade"?len*.35:len*.5;
  g.fxs.draw("glow","under",x+dx*len*.78,y+dy*len*.78,a,len,h*4,color,.48);
  plate(steel, 0,-3, len-7,-5, len-5,5, 0,3);
  plate(color, 6,-1, len-10,-2, len-12,1, 6,1);
  if (id==="saber") {
    plate(armor,shaft*.48,0,shaft,-h*.65,len*.85,-h*.48,len+3,-h,len*.87,h*.37,shaft*.6,h*.5);
    plate(color,shaft*.5,4,len*.81,0,len+4,-h,len*.84,h*.66,shaft*.6,h*.65);
    plate(ice,shaft*.6,h*.48,len*.8,2,len,-h*.55,len*.82,h*.55);
    plate(steel,shaft*.37,-h,shaft*.67,-h*1.4,shaft*.6,0,shaft*.73,h,shaft*.4,h*.9);
  } else if (id==="saw") {
    const step=(len-shaft*.52)/9;
    const offset=g.settings.reduceMotion ? 0 : g.run!.runT*12%1;
    for (const side of [-1,1]) for(let i=0;i<8;i++) {
      const t=shaft*.52+(i+(side===1?offset:1-offset))*step;
      plate(color,t,side*h*.49,t+step*side,side*h,t+step,side*h*.49);
    }
    plate(armor,shaft*.42,0,shaft*.6,-h*.65,len-6,-h*.65,len,0,len-6,h*.65,shaft*.6,h*.65);
    plate(color,shaft*.6,0,len-10,-3,len-14,2,shaft*.75,3);
    jewel(len-8,h*.45,steel);
  } else if (id==="hammer") {
    const mid=len-10;
    for(const side of [-1,1]) {
      plate(steel,mid-13,0,mid-18,h*.8*side,mid+12,h*.9*side,mid+10,0);
      plate(color,mid-19,h*.67*side,mid+13,h*.7*side,mid+11,h*side,mid-17,h*side);
      plate(ice,mid-14,h*.72*side,mid+8,h*.75*side,mid+6,h*.88*side,mid-12,h*.89*side);
    }
    jewel(mid,10,armor); jewel(mid,6,color); jewel(mid,3,ice);
  } else {
    const ax=id==="axe";
    for (const side of [-1,1]) {
      const r=h*side;
      plate(steel,shaft,0,len-(ax?26:9),r,len+2,r*.8,len-7,0);
      plate(color,ax?len-31:shaft-4,r, len-11,r*.5, len+2,0, len-2,r*.76, len-(ax?27:19),r*1.08);
      plate(ice,len-4,r*.42,len-(ax?21:14),r*.92,len-6,r*.77);
    }
    jewel(len-12,6,armor); jewel(len-12,3,ice);
  }
  jewel(shaft*.52,5,armor); jewel(shaft*.52,2.8,color);
}
