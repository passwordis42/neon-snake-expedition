import { chapterOf } from "../config/campaign";
import { ARENA } from "../config/movement";
import { WALL } from "../config/terrain";
import { caveAt } from "../gameplay/caves";
import { dist } from "../gameplay/math";
import { openGround, wallAt, wallBetween } from "../gameplay/terrain";
import type { Game } from "./Game";

type Point = { x: number; y: number };
type Device = Game["hazards"][number];
const center = (h:Device) => ({x:h.x+h.w/2, y:h.y+h.h/2});

// 波次索引从零起。每章只在练习、带压力运用与首领战改变局部站位。
export const routeLesson: Partial<Record<number, string>> = {
  2:"顺箭头加速，横移避开冲锋",
  3:"冲锋锁定后，从侧面绕开",
  4:"二阶段诱使甲虫撞墙，集火核心",
  5:"远射爆燃罐，点燃相邻罐",
  7:"引重甲靠近爆燃罐，或绕路取苹果",
  9:"引熔炉之心进入连爆区",
  10:"折跃门箭头指向出口，橙色表示危险",
  13:"折跃甩开追兵，留意出口",
  14:"留门躲避首领扫射",
  15:"打碎电磁塔，清弹 2 秒",
  16:"等敌军齐射，再打电磁塔",
  19:"借电磁塔清弹，趁机拆炮台",
};

function placeDevice(g:Game, h:Device, dx:number, dy:number) {
  const at=openGround(g.terrain,g.station.x+dx,g.station.y+dy,66);
  h.x=at.x-h.w/2;
  h.y=at.y-h.h/2;
}

/** 只移动原有机关和一段护墙。必须在贴图烘焙之前调用，避免画面与碰撞错位。 */
export function layoutChapterRoute(g:Game) {
  const w=g.run?.wave;
  if (w===undefined || !routeLesson[w] || g.range || g.pocket || g.terrain.chapter!==chapterOf(w)) return;
  const t=g.terrain, {x,y}=g.station;
  if (w<=4) {
    const strip=g.hazards.find(h=>h.kind==="boost");
    if(strip)placeDevice(g,strip,140,-85);
    const wall=t.walls.find(v=>!v.indestructible && !v.plug && v.group===undefined);
    if (wall) {
      // 横向诱导线后方留一面短墙，墙的上下都能绕行。重新建数组使碰撞网格重算。
      Object.assign(wall,{x:x-162-WALL.thick/2,y:y-WALL.long/2,w:WALL.thick,h:WALL.long});
      t.walls=[...t.walls];
    }
  } else if (w<10) {
    const [a,b]=t.barrels;
    if (!a || !b) return;
    for (const [dx,dy] of [[140,-114],[140,114],[-136,106],[-136,-106],[0,146],[0,-146]]) {
      const px=x+dx, py=y+dy;
      if (wallAt(t,px,py,82) || caveAt(t,px,py) ||
          g.hazards.some(h=>h.kind==="vent" && dist(px,py,center(h).x,center(h).y)<130)) continue;
      Object.assign(a,{x:px-39,y:py});
      Object.assign(b,{x:px+39,y:py});
      break;
    }
  } else if (w<15) {
    const entry=g.hazards.find(h=>h.kind==="gate");
    if (entry) placeDevice(g,entry,100,-148);
  } else {
    const towers=g.hazards.filter(h=>h.kind==="tower");
    if (towers[0]) placeDevice(g,towers[0],105,-158);
    if (towers[1]) placeDevice(g,towers[1],-140,98);
  }
}

/** 用原有投放名额调整一次遭遇。保留首个教学敌种、波次上限、精英概率及掉落。 */
export class ChapterEncounter {
  private used=false;

  begin(g:Game) {
    this.used=false;
    const w=g.run!.wave;
    if (w===7 && g.terrain.chapter===1) {
      const apple=g.pickups.find(p=>p.kind==="apple");
      const barrel=g.terrain.barrels[0];
      if(apple && barrel) Object.assign(apple,openGround(g.terrain,g.station.x-105,g.station.y+Math.sign(g.station.y-barrel.y)*165,44));
    }
  }

  deploy(g:Game,type:string,elite:boolean) {
    const r=g.run!, w=r.wave;
    if(this.used || elite || g.pocket || g.range || g.terrain.chapter!==chapterOf(w)) return false;
    const h=r.segs[0];
    if((w===2 || w===3) && (type==="runner" || type==="grunt")) {
      const a=r.heading;
      // 锁定一次直线突进。前摇比普通杂兵更长，侧向是完整的逃生通道。
      const point=(ahead:number,side:number)=>({x:h.x+Math.cos(a)*ahead-Math.sin(a)*side,y:h.y+Math.sin(a)*ahead+Math.cos(a)*side});
      const start=point(284,0);
      const clear=(p:Point)=>p.x>64 && p.x<ARENA.width-64 && p.y>64 && p.y<ARENA.height-64 &&
        !wallAt(g.terrain,p.x,p.y,34) && !caveAt(g.terrain,p.x,p.y) && !wallBetween(g.terrain,h.x,h.y,p.x,p.y);
      if(!clear(start) || ![point(95,-105),point(95,105)].some(clear)) return false;
      const e=g.spawnEnemy(type,false,start);
      if(!e)return false;
      if(dist(start.x,start.y,e.x,e.y)<5){
        const aim=w===2 ? 0.98 : 0.76;
        e.mind={phase:"aim",t:aim,cd:0,a:a+Math.PI,n:0,lessonAim:aim};
      }
    } else if(w===5 && type!=="shielder") {
      // 首只举盾卫之后，用一个原有散兵名额演示锁头，不增加当波上限。
      if(!g.spawnEnemy("headhunter")) return false;
    } else if(w===7 && type==="tank" && g.terrain.barrels.length>=2) {
      const rear=g.terrain.barrels[1];
      if(rear.dead || dist(h.x,h.y,rear.x,rear.y)>480)return false;
      if(!g.spawnEnemy(type,false,{x:rear.x+40,y:rear.y}))return false;
    } else if(w===13 && type==="charger") {
      if(!g.spawnEnemy(type,false,{x:h.x-Math.cos(r.heading)*345,y:h.y-Math.sin(r.heading)*345}))return false;
    } else if(w===16 && type==="sniperE"){
      const tower=g.hazards.find(h=>h.kind==="tower" && h.hp);
      if(!tower)return false;
      const p=center(tower), a=Math.atan2(p.y-h.y,p.x-h.x);
      if(!g.spawnEnemy(type,false,{x:h.x+Math.cos(a)*450,y:h.y+Math.sin(a)*450}))return false;
    } else return false;
    this.used=true;
    return true;
  }
}

function safeExit(g:Game,p:Point) {
  const {x,y}=p;
  if(x<72 || y<72 || x>ARENA.width-72 || y>ARENA.height-72 ||
    wallAt(g.terrain,x,y,48) || caveAt(g.terrain,x,y))return false;
  // 拒绝会把尾部留在场外的落点，尤其是长蛇从角落向另一个角落折跃。
  const [head,...body] = g.run!.segs;
  if (body.some(s=>{
    const dx=s.x-head.x+x, dy=s.y-head.y+y;
    return dx < s.radius || dy < s.radius || dx > ARENA.width-s.radius || dy > ARENA.height-s.radius;
  })) return false;
  if(g.enemies.some(e=>!e.dead && dist(x,y,e.x,e.y)<e.r+64))return false;
  if(g.strikes.some(s=>s.delay<=.25 && dist(x,y,s.x,s.y)<s.r+40))return false;
  if(g.zones.some(z=>z.side==="enemy" && dist(x,y,z.x,z.y)<z.r+40))return false;
  return !g.bullets.some(b=>b.enemy && (dist(x,y,b.x,b.y)<b.r+68 || dist(x,y,b.x+b.vx*.16,b.y+b.vy*.16)<b.r+55));
}

/** 优先落在配对门中心。出口受压时在同侧近处找安全落点，整片封锁则拒绝传送且不扣冷却。 */
export function gatePlan(g:Game,h:Device) {
  const other=g.hazards.find(x=>x.kind==="gate" && x!==h && x.pair===h.pair);
  if(!other)return;
  const exit=center(other), entry=center(h);
  const dir=Math.atan2(exit.y-entry.y,exit.x-entry.x);
  let landing:Point|undefined = safeExit(g,exit) ? exit : undefined;
  for (const r of [92,155]) {
    for(let i=0; !landing && i<8; i++){
      const a=g.run!.heading+i*Math.PI/4;
      const at={x:exit.x+Math.cos(a)*r,y:exit.y+Math.sin(a)*r};
      if(safeExit(g,at) && !wallBetween(g.terrain,exit.x,exit.y,at.x,at.y)) landing=at;
    }
    if(landing)break;
  }
  return {other,dir,landing,risky:landing!==exit};
}

export function enterGate(g:Game,h:Device) {
  const plan=gatePlan(g,h);
  if(!plan?.landing)return false;
  const head=g.run!.segs[0], at=plan.landing;
  const dx=at.x-head.x,dy=at.y-head.y;
  // 切勿在轨迹上追加一段横穿地图的直线，盘踞、收尾和各节相对位置都平移。
  g.trail.shift(dx,dy);
  for(const s of g.run!.segs){s.x+=dx;s.y+=dy;}
  for(const s of g.coil.unwind?.anchors??[]){s.x+=dx;s.y+=dy;}
  g.coil.at.x+=dx;
  g.coil.at.y+=dy;
  g.cam.x=at.x;g.cam.y=at.y;
  h.cd=plan.other.cd=8;
  g.report("env_portal");
  return true;
}

export function gateCue(g:Game,h:Device) {
  const at=center(h);
  if(h.cd && h.cd>0){
    g.strokeArc(g.fx,at.x,at.y,31,-Math.PI/2,Math.PI*(1.5-h.cd/4),{width:3,color:0xc5b8ff,alpha:.78});
    return;
  }
  const head=g.run!.segs[0];
  if(dist(at.x,at.y,head.x,head.y)>390)return;
  const plan=gatePlan(g,h);
  if(!plan)return;
  const {dir:a,risky,landing}=plan;
  const color=!landing ? 0xff4367 : risky ? 0xffaa41 : 0x64ffdf;
  const px=(n:number)=>at.x+Math.cos(a)*n, py=(n:number)=>at.y+Math.sin(a)*n;
  if(landing){
    g.fx.moveTo(px(31)+Math.sin(a)*9,py(31)-Math.cos(a)*9).lineTo(px(46),py(46))
      .lineTo(px(31)-Math.sin(a)*9,py(31)+Math.cos(a)*9).stroke({width:4,color});
  }else{
    g.fx.moveTo(at.x-17,at.y-17).lineTo(at.x+17,at.y+17).moveTo(at.x-17,at.y+17).lineTo(at.x+17,at.y-17).stroke({width:4,color});
  }
}

/** 清弹只影响敌弹。塔在普通枪和光束下共享耐久。 */
export function damageTower(g:Game,h:Device,damage:number){
  if(h.kind!=="tower" || !h.hp || h.hp<=0 || damage<=0)return;
  h.hp=Math.max(0,h.hp-damage);
  if(h.hp>0)return;
  g.empT=2;
  const p=center(h);
  g.fxs.ring(p.x,p.y,0x56ffdf,20,360,.55);
  g.report("env_emp_tower");
}
