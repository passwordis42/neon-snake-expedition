import { ARENA } from "../config/movement";
import { TUTORIAL } from "../config/r15";
import { clearPath, wallAt } from "../gameplay/terrain";
import { tailStats } from "../gameplay/tail";
import { SWEEP, COMBOS } from "./tailSkills";
import { tailSkillState } from "./tailBlade";
import type { Game, Enemy } from "./Game";

type Point = { x:number; y:number };
function offset(p:Point, a:number, forward:number, side=0) {
  return { x:p.x + Math.cos(a)*forward - Math.sin(a)*side, y:p.y + Math.sin(a)*forward + Math.cos(a)*side };
}
function free(g:Game, p:Point, pad=27) {
  return p.x>60 && p.y>60 && p.x<ARENA.width-60 && p.y<ARENA.height-60 && !wallAt(g.terrain,p.x,p.y,pad);
}

/** 初始的七枚零件和四金分段投放。每日挑战沿用原始位置和投放顺序。 */
export function openingGems(g: Game) {
  const r=g.run!, h=r.segs[0];
  for(const sign of [1,-1]) {
    const arc=Array.from({length:TUTORIAL.crystalArc},(_,i)=>offset(h,r.heading,94+40*i,sign*(i*i*4+4)));
    if(arc.every((p,i)=>free(g,p) && clearPath(g.terrain,i?arc[i-1].x:h.x,i?arc[i-1].y:h.y,p.x,p.y,20)))return arc;
  }
  return Array.from({length:TUTORIAL.crystalArc},(_,i)=>offset(h,r.heading,72+i*19));
}

export function coinRoute(g:Game) {
  const r=g.run!, h=r.segs[0];
  // 两侧任选通畅的一侧，靠墙时允许斜后方绕行。应避开当前直行的吸附半径。
  let fallback:Point[]=[];
  for (const turn of [.78,-.78,1.18,-1.18,1.58,-1.58,2.14,-2.14,2.55,-2.55]) {
    const a=r.heading+turn;
    const coins=Array.from({length:TUTORIAL.coins-1},(_,i)=>offset(h,a,193+i*47,Math.sign(turn)*i*(i-1)*6));
    if (!coins.every(p=>free(g,p)&&clearPath(g.terrain,h.x,h.y,p.x,p.y,23)))continue;
    if (!fallback.length)fallback=coins;
    // 拾取后留出约两秒的转向距离，别把玩家引进墙角。
    const exit=offset(h,a,770);
    if (free(g,exit,40) && clearPath(g.terrain,h.x,h.y,exit.x,exit.y,40))return coins;
  }
  return fallback;
}

export class OpeningRoute {
  offered=false;
  sideGold=0;
  growthShown=false;
  firstTurn?:number;
  private tailLesson=false;
  private until=0;
  private followers=new Map<Enemy,number>();
  private previous=0;
  private still?:Point & {time:number};
  private warned=false;

  /** 贴边按住不动的新人只提示一次，不在练习盘踞时催促移动。 */
  private checkExit(g:Game,dt:number) {
    if (this.warned || g.waveT<10 || !this.sideGold || g.coil.s.phase!=="idle") {
      this.still=undefined;
      return;
    }
    const head=g.run!.segs[0];
    if(!this.still || Math.hypot(this.still.x-head.x,this.still.y-head.y)>10){
      this.still={x:head.x,y:head.y,time:0};
      return;
    }
    this.still.time+=dt;
    if(this.still.time<1.1)return;
    this.warned=true;
    if(g.isTouchUi())g.pushCombatToast("lesson","前方受阻，左杆转向空地");
    else g.showBanner("前方受阻，用 WASD 转向空地");
  }

  tick(g:Game,dt=0) {
    const r=g.run!;
    if(r.daily||g.range||g.pocket||g.phase!=="fight"||r.wave>1)return;
    if(!r.wave) {
      this.checkExit(g,dt);
      if(this.firstTurn===undefined && g.input.desiredHeading()!==null && Math.abs(Math.sin(r.heading/2))>.1) this.firstTurn=g.waveT;
      if(this.offered || g.waveT<9)return;
      const coins=coinRoute(g);
      if(!coins.length && g.waveT<12)return;
      this.offered=true;
      const head=r.segs[0];
      if(!coins.length) {
        g.pickups.push({x:head.x,y:head.y,kind:"coin",v:TUTORIAL.coins-1});
        return;
      }
      for(const p of coins)g.pickups.push({...p,kind:"coin",v:1,sideCoin:true});
      const a=Math.atan2(coins[0].y-head.y,coins[0].x-head.x);
      const guard=offset(coins[coins.length-1],a,104);
      if(free(g,guard) && g.spawnEnemy("grunt",false,guard))g.spawnAcc--;
      return;
    }
    if(this.tailLesson||g.waveT<3 ||g.waveT>11 || !tailSkillState(g).ready || !r.tail)return;
    const s=r.segs.at(-1)!, back=s.ang+Math.PI, reach=tailStats(r.tail,r.segs.length-1).reach;
    const spots=[-.55,0,.55].map(a=>offset(s,back+a,reach+81));
    if(spots.some(p=>!free(g,p)||!clearPath(g.terrain,s.x,s.y,p.x,p.y,16)||
      r.segs.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<b.radius+46)))return;
    this.tailLesson=true;
    for (const [i,p] of spots.entries()) {
      const e=g.spawnEnemy("grunt",false,p);
      if(!e)continue;
      this.followers.set(e,(i-1)*.55);
      g.spawnAcc--;
    }
    if(!this.followers.size)return;
    this.until=r.runT+2.1;
    this.previous=r.runT;
    if(g.isTouchUi())g.pushCombatToast("lesson","身后有追兵 · 点尾技反击");
    else g.showBanner("身后有追兵 · 右键反击");
  }

  // 练习只借用现有散兵投放名额。短时追击尾端，急转或加速可甩脱，不瞬移、不强制减速。
  approach(g:Game,e:Enemy,dt:number,slow:number) {
    const angle=this.followers.get(e), r=g.run!;
    if(angle===undefined || g.pocket || !r.tail || r.runT>=this.until || g.phase!=="fight" || r.wave!==1) return false;
    const tail=r.segs.at(-1)!;
    const mark=offset(tail,tail.ang+Math.PI+angle,tailStats(r.tail,r.segs.length-1).reach*.92);
    const d=Math.hypot(mark.x-e.x,mark.y-e.y);
    if(d>280 || !clearPath(g.terrain,e.x,e.y,mark.x,mark.y,e.r)){this.followers.delete(e);return false;}
    const fraction=Math.min(1,342*dt*slow/Math.max(1,d));
    e.x+=(mark.x-e.x)*fraction;
    e.y+=(mark.y-e.y)*fraction;
    return true;
  }

  draw(g:Game) {
    const r=g.run;
    if(!r || r.daily || g.pocket || g.range || g.phase!=="fight")return;
    if(r.wave===0 && g.waveT<19){
      const p=g.pickups.filter(p=>p.sideCoin&&!p.pull);
      for(let i=0;i<p.length;i++){
        const a= p[i];
        if(i)g.fx.moveTo(p[i-1].x,p[i-1].y).lineTo(a.x,a.y).stroke({color:0xffdc66,width:2,alpha:.5});
        g.fx.circle(a.x,a.y,16).stroke({color:0xffdc66,width:2,alpha:.78});
      }
    }
    if(r.wave!==1||!r.tail||r.runT>=this.until||!tailSkillState(g).ready||![...this.followers.keys()].some(e=>!e.dead))return;
    const tail=r.segs.at(-1)!, a=tail.ang+Math.PI, stats=tailStats(r.tail,r.segs.length-1);
    const spread=SWEEP[r.tail.id], radius=stats.reach+(COMBOS[r.tail.id][0].length??0);
    // 非横斩尾装的直刺、圆锤与飞盘不显示虚假扇区。
    if(!spread)return;
    const arc=spread+stats.arcBonus;
    const k=g.settings.reduceMotion?.64:.58+Math.sin((r.runT-this.previous)*8)*.23;
    const pen=g.fx;
    for(const sign of [-1,1]){
      const tip=offset(tail,a+sign*arc,radius);
      pen.moveTo(tail.x,tail.y).lineTo(tip.x,tip.y).stroke({width:1.8,color:stats.color,alpha:k});
    }
    g.strokeArc(pen,tail.x,tail.y,radius,a-arc,a+arc,{width:3,color:stats.color,alpha:k});
  }
}
