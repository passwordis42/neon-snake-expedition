import type { Enemy, Game, Seg } from "./Game";
import { angDiff, clamp, dist, segDist } from "../gameplay/math";
import { type TailId } from "../gameplay/tail";
import { wallAt } from "../gameplay/terrain";

type Point = { x:number; y:number };
type Source = "tail_blade" | "valkyrie";

/** 每侧的弧度。直刺、抛轮和砸地另有独立判定。 */
export const SWEEP: Record<TailId, number> = {
  blade: 1.4, saber: 1.22, axe: 1.52, saw: .66, hammer: 0, lance: 0, hook: .64, disc: 0, aegis: 1.38,
};

/** 被扫过的扇区与目标圆形相交，角度超出扇区时仍测试两侧边界。 */
export function inSweep(p:Point, facing:number, half:number, reach:number, radius:number, e:Enemy) {
  if (dist(p.x,p.y,e.x,e.y) > reach + radius + e.r) return false;
  const delta = angDiff(facing, Math.atan2(e.y-p.y,e.x-p.x));
  const angle = facing + clamp(delta, -half, half);
  return segDist(e.x,e.y,p.x,p.y,p.x+Math.cos(angle)*reach,p.y+Math.sin(angle)*reach) <= radius + e.r;
}

/** 钩索只牵引普通活动目标。沿实际位移检测护墙，留出尾节的碰撞半径。 */
export function reel(g:Game, p:Point, e:Enemy, amount:number) {
  if (e.dead || e.boss || e.elite || e.part || e.rangeDummy || g.range?.stationary || e.mind?.phase === "latched") return false;
  const x=e.x, y=e.y, d=dist(x,y,p.x,p.y);
  const length=Math.min(amount, d-e.r-27);
  if (length<=0) return false;
  const n=Math.ceil(length/6);
  for(let i=1;i<=n;i++) {
    const k=i/n*length/d, nx=x+(p.x-x)*k, ny=y+(p.y-y)*k;
    if(wallAt(g.terrain,nx,ny,e.r)) break;
    e.x=nx; e.y=ny;
  }
  if (x===e.x && y===e.y) return false;
  e.kx=e.ky=0;
  g.fxs.bolt(p.x,p.y,x,y,0xff759e,3.3);
  g.fxs.ring(e.x,e.y,0xff759e,25,9,.2);
  return true;
}

/** 移除敌弹，再以我方子弹重发。不能保留敌弹的分裂、爆炸或追踪参数。 */
export function reflect(g:Game, p:Point, radius:number, count:number, damage:number, src:Source) {
  let n=0;
  for(let i=g.bullets.length-1; i>=0 && n<count; i--) {
    const b=g.bullets[i];
    if(!b.enemy || dist(b.x,b.y,p.x,p.y)>radius+b.r) continue;
    g.bullets.splice(i,1);
    const target=g.nearest(b.x,b.y,480,true);
    const a=target ? Math.atan2(target.y-b.y,target.x-b.x) : Math.atan2(-b.vy,-b.vx);
    g.spawnBullet(b.x,b.y,a,{src,spd:660,dmg:damage,r:7,life:.8,alpha:1,color:"#82f6ac"});
    g.fxs.ring(b.x,b.y,0x82f6ac,10,35,.22);
    g.fxs.emit("crystal","over",b.x,b.y,{rot:a,w0:33,w1:10,color:0xdfffee,life:.19});
    n++;
  }
  return n;
}

/** 复用回旋镖的分段命中表，回程追踪发射的蛇节。 */
export function castDisc(g:Game, from:Point, s:Seg, a:number, out:number, radius:number, dmg:number, src:Source) {
  g.spawnBullet(from.x,from.y,a,{src,spd:580,dmg,r:radius,color:"#ffbe4e",alpha:1,life:out/580+1.65,
    pierce:99,boomer:true,out,trav:0,returnSegId:s.id});
  g.fxs.ring(from.x,from.y,0xffbe4e,6,radius*1.4,.17);
}

/** 每一拍从起势到收锋，进度 38% 时结算。倍率相对于接触伤害，length 为轴向增量。 */
export interface Beat {
  duration:number;
  power:number;
  length?:number;
  turn?:number;
  spread?:number;
}
export const COMBOS:Record<TailId,readonly Beat[]> = {
  blade:[{duration:.19,power:1.15},{duration:.19,power:1.15},{duration:.32,power:2.4}],
  saber:[{duration:.22,power:1.2},{duration:.39,power:2.7,length:48}],
  axe:[{duration:.31,power:1.25,turn:-.34},{duration:.42,power:2.25,turn:.34}],
  saw:[...Array.from({length:5},(_,i)=>({duration:.105,power:.85,turn:i%2?.12:-.12})),{duration:.27,power:2.3,spread:1.35}],
  hammer:[{duration:.58,power:2.55},{duration:.38,power:.95}],
  lance:[{duration:.20,power:.9,length:68},{duration:.20,power:1,length:90},{duration:.34,power:2.3,length:120}],
  hook:[{duration:.36,power:.95,length:98},{duration:.36,power:2.5,spread:1.5}],
  disc:[{duration:.27,power:1.05,turn:-.11,length:128},{duration:.35,power:1.25,turn:.11,length:128}],
  aegis:[{duration:.30,power:1.1},{duration:.4,power:2.45}],
};
