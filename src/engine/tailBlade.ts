import type { Enemy, Game, Run, Seg } from "./Game";
import { CHIP_RULES, hasChip } from "../config/chips";
import { chipPower } from "../gameplay/chipKit";
import { protocolDmgMul } from "../gameplay/r12";
import { dist, segDist } from "../gameplay/math";
import { tailPower } from "../gameplay/support";
import { TAILS, newSwing, newTail, swingTurn, tailStats, type Swing, type TailId } from "../gameplay/tail";
import { striking } from "./coilControl";
import { drawAftercut, type Aftercut, drawStrikeTrail, drawTailMotion, drawTailWave, drawEcho, type Strike } from "./tailMotion";
import { COMBOS, SWEEP, castDisc, inSweep, reel, reflect } from "./tailSkills";
import { echoStrike } from "./airWing";

interface Contact {
  ready:number;
  count:number;
}
interface Wave {
  x:number; y:number; a:number; left:number; radius:number; kind:TailId;
  dmg:number; color:number; hits:Map<Enemy, number>;
}
interface Runtime {
  last:Seg; prevX:number; prevY:number; swing:Swing; waves:Wave[]; hit:number; hammerReady:number; scene:unknown;
  kind:TailId; attackAt:number; charged:boolean; strike?:Strike; echo?:Strike; guardAt:number;
  contacts:WeakMap<Enemy,Contact>;
  aftercut?:Aftercut;
}
const runtime = new WeakMap<Run,Runtime>();
export function resetTail(r: Run): void { runtime.delete(r); }
const starter = newTail();

/** 天赋只参与读数，不写进尾座。续玩、靶场切换时不会重复叠加。 */
export function activeTailStats(g:Game) {
  const r=g.run;
  return tailStats(r?.tail ?? starter, r ? r.segs.length-1 : 0,
    g.range && !g.range.useTalents ? undefined : g.save.data.meta);
}

export function bladeTip(segs:readonly Seg[], length=82) {
  const s=segs[segs.length-1];
  return { x:s.x-Math.cos(s.ang)*length, y:s.y-Math.sin(s.ang)*length };
}

function edgeOffscreen(g:Game, tip:{x:number;y:number}):boolean {
  return Math.abs(tip.x-g.cam.x)*g.zoom > g.viewW/2-36 || Math.abs(tip.y-g.cam.y)*g.zoom > g.viewH/2-36;
}

function advance(g:Game, rt:Runtime, dt:number) {
  const t=g.run!.runT;
  for (const w of rt.waves) {
    const n=Math.min(w.left,dt*(w.kind==="saw"?305:570));
    const x=w.x+n*Math.cos(w.a), y=w.y+n*Math.sin(w.a);
    for (const e of g.enemies) {
      if(e.dead || (e.armT??0)>0 || (w.hits.get(e) ?? 0)>t || segDist(e.x,e.y,w.x,w.y,x,y)>e.r+w.radius) continue;
      w.hits.set(e,w.kind==="saw"?t+.11:Infinity);
      g.hurtEnemy(e,w.dmg,{src:"tail_blade",ang:w.a,fromX:w.x,fromY:w.y});
      if(w.kind==="hook") reel(g,g.run!.segs.at(-1)!,e,160);
      g.fxs.sparks(e.x,e.y,w.color,3,70);
    }
    w.x=x;w.y=y;w.left-=n;
  }
  rt.waves=rt.waves.filter(w=>w.left>0);
}

function contactPower(id:TailId, count:number, distance:number, reach:number, e:Enemy) {
  if(id==="blade" && count%2===0) return 1.6;
  if(id==="saber" && distance>=reach*2/3) return 1.45;
  if(id==="axe" && e.hp<e.maxHp*.35) return 1.65;
  if(id==="saw" && count%3===0) return 2;
  return 1;
}

function impact(g:Game, tip:{x:number;y:number}, rt:Runtime, dmg:number, color:number, size:number) {
  g.fxs.ring(tip.x,tip.y,color,18,size,.26);
  g.fxs.sparks(tip.x,tip.y,color,8,160);
  for (const other of g.enemies) if(!other.dead && (other.armT??0)<=0 && (rt.contacts.get(other)?.ready ?? 0) <= g.run!.runT && dist(other.x,other.y,tip.x,tip.y)<size+other.r)
    g.hurtEnemy(other,dmg*.45,{src:"tail_blade",fromX:tip.x,fromY:tip.y});
}

type Stats = ReturnType<typeof tailStats>;
type Point = { x:number; y:number };

function runtimeFor(g:Game,s:Seg,tip:Point,id:TailId) {
  const r=g.run!, t=r.runT;
  let rt=runtime.get(r);
  if(!rt || rt.kind!==id || rt.scene!==g.terrain) {
    rt={last:s,prevX:tip.x,prevY:tip.y,swing:newSwing(s.ang,t),waves:[],hit:-1,hammerReady:0,scene:g.terrain,
      kind:id,attackAt:0,charged:false,guardAt:0,contacts:new WeakMap()};
    runtime.set(r,rt);
  } else if(rt.last!==s || dist(rt.prevX,rt.prevY,tip.x,tip.y)>190) {
    // 换尾、生长、瞬移不产生穿越地图的碰撞线，主动攻击与冷却继续跟随新尾座。
    rt.last=s;
    rt.prevX=tip.x;rt.prevY=tip.y;
    rt.swing={...newSwing(s.ang,t),ready:rt.swing.ready};
  }
  return rt;
}

function fieldActive(g:Game) {
  return g.phase!=="return" && g.phase!=="rest" && g.pickupT===undefined && g.pocket?.returnT===undefined;
}

function freeToSwing(g:Game) {
  return g.coil.s.phase==="idle" && !g.coil.unwind;
}

/** HUD 和手动施放共享条件。冷却仅按实际战斗时间流逝，不缓存被拒绝的按键。 */
export function tailSkillState(g:Game) {
  const r=g.run;
  const rig=r?.tail ?? starter;
  const stats=activeTailStats(g);
  const stored=r && runtime.get(r);
  const rt=stored?.kind===rig.id && stored.scene===g.terrain ? stored : undefined;
  const left=Math.max(0,(rt?.attackAt??0)-(r?.runT??0));
  const active=!!(rt?.strike || rt?.echo);
  const usable=g.range ? !g.range.paused : g.state==="play" && fieldActive(g) && !g.flight.active &&
    !g.bossCutin && !g.cutin && !g.ultFx && !g.inspectHtml && !g.touchTutorial.active && !g.assembly.active && !document.hidden;
  return {ready:!!r && !!r.tail && usable && freeToSwing(g) && !active && left<=1e-6,
    left,cooldown:stats.cooldown,active,charged:!!rt?.charged && stats.canReverse && !!stats.wave};
}

function beat(s:Seg,id:TailId,stats:Stats,index:number,start:number,charged:boolean,echo=false):Strike {
  const sequence=COMBOS[id], move=sequence[index], last=index===sequence.length-1;
  const spread=move.spread ?? SWEEP[id];
  return { x:s.x,y:s.y,a:s.ang+(echo?0:Math.PI)+(move.turn??0),
    half:spread ? spread+stats.arcBonus : 0, length:stats.reach+(move.length??0),
    side:index%2 ? -1 : 1, start, period:move.duration, index,last, charged, hit:false };
}

export function castTail(g:Game):boolean {
  const status=tailSkillState(g);
  if(!status.ready) return false;
  const r=g.run!, rig=r.tail!, s=r.segs.at(-1)!;
  const stats=activeTailStats(g);
  const rt=runtimeFor(g,s,bladeTip(r.segs,stats.reach),rig.id);
  rt.attackAt=r.runT+stats.cooldown;
  rt.strike=beat(s,rig.id,stats,0,r.runT,status.charged);
  rt.swing=newSwing(s.ang,r.runT);
  rt.charged=false;
  g.audio.shoot(rig.id==="hammer"?"maul":rig.id==="saw"?"sawwing":"swift", true);
  return true;
}

/** 触碰只取静置刀身与尾尖扫过的轨迹。没有主动输入时不会产生扇形斩击或剑气。 */
function contact(g:Game,rt:Runtime,s:Seg,tip:Point,stats:Stats,radius:number,dmg:number) {
  const r=g.run!, t=r.runT, id=rt.kind;
  const x=s.x-Math.cos(s.ang)*14, y=s.y-Math.sin(s.ang)*14;
  let hitHammer=false;
  for(const e of g.enemies) {
    if(e.dead || (e.armT??0)>0) continue;
    const previous=rt.contacts.get(e);
    if(previous && previous.ready>t+1e-6) continue;
    const d=id==="hammer"?dist(e.x,e.y,tip.x,tip.y):segDist(e.x,e.y,x,y,tip.x,tip.y);
    if(Math.min(d,segDist(e.x,e.y,rt.prevX,rt.prevY,tip.x,tip.y))>e.r+radius) continue;
    const count=(previous && (id!=="saw" || t-previous.ready<=.25) ? previous.count : 0)+1;
    rt.contacts.set(e,{ready:t+stats.period,count});
    const power=contactPower(id,count,dist(s.x,s.y,e.x,e.y),stats.reach,e);
    g.hurtEnemy(e,dmg*power,{src:"tail_blade",fromX:s.x,fromY:s.y});
    if(chipPower(r,"arc_core")) g.chain(e,0,dmg*.44,"tail_blade");
    if(id==="hammer") hitHammer=true;
    if(id!=="saber" || power>1) rt.hit=t;
    g.fxs.sparks(e.x,e.y,stats.color,power>1?6:3,112);
  }
  if(hitHammer && rt.hammerReady<=t+1e-6) {
    rt.hammerReady=t+stats.period;
    impact(g,tip,rt,dmg,stats.color,82*stats.area);
  }
}

function wave(g:Game,rt:Runtime,s:Seg,tip:Point,stats:Stats,radius:number,power:number) {
  const rig=g.run!.tail!;
  // 从尾尖朝身后半场送出剑气，优先照顾追尾的敌人。
  let angle=s.ang+Math.PI, best=stats.distance;
  for(const e of g.enemies) {
    const d=dist(tip.x,tip.y,e.x,e.y);
    if(e.dead||(e.armT??0)>0||d>=best||(e.x-tip.x)*Math.cos(s.ang)+(e.y-tip.y)*Math.sin(s.ang)>0) continue;
    best=d; angle=Math.atan2(e.y-tip.y,e.x-tip.x);
  }
  if (rig.id==="lance") {
    const length=stats.distance*1.2;
    const x=tip.x+Math.cos(angle)*length, y=tip.y+Math.sin(angle)*length;
    g.fxs.beam(tip.x,tip.y,angle,length,11,stats.color,.24);
    g.fxs.ring(x,y,stats.color,8,32,.18);
    for (const e of g.enemies) if (!e.dead && (e.armT??0)<=0 && segDist(e.x,e.y,tip.x,tip.y,x,y)<e.r+radius+10)
      g.hurtEnemy(e,power*2.4,{src:"tail_blade",fromX:tip.x,fromY:tip.y});
  } else for(const da of rig.id==="axe"?[-.21,.21]:[0]) rt.waves.push({
    ...tip,a:angle+da,left:stats.distance,radius:radius+16,kind:rig.id,color:stats.color,hits:new Map(),
    dmg:power*(rig.id==="saw"?1.4:rig.id==="axe"?1.05:2.2),
  });
}

/** 每拍只判定一次，技能与触碰各用独立节拍。蛇头回响只复制收招的直接伤害，不再引出剑气。 */
function resolveBeat(g:Game,rt:Runtime,s:Seg,st:Strike,stats:Stats,radius:number,base:number,echo:boolean) {
  const id=rt.kind, a=st.a, multiplier=st.last && st.charged?1.5:1;
  const move=COMBOS[id][0];
  const damage=base*(echo?move.echoPower:move.power)*multiplier;
  const tip={x:s.x+Math.cos(a)*st.length,y:s.y+Math.sin(a)*st.length};
  const color=st.last && st.charged?0xffee71:stats.color;
  if(!echo) rt.aftercut={x:s.x,y:s.y,a,half:st.half||.42,radius:st.length+radius*.65,
    at:st.start+.38*st.period,color};
  const hammer=id==="hammer", shield=id==="aegis", ring=hammer || shield;
  // 飞轮与锤盾把已购买的剑气并入原击，既不额外投轮，也不重复砸地或反射。
  const power=stats.wave && !echo ? base*multiplier*(1+(stats.wave-1)*.5) : 0;
  const inner=(hammer?114:108)*stats.area;
  const size=ring && power ? (110+stats.reach*.4)*stats.area : inner;
  let hit=false, pulled=0;
  if(id==="disc") {
    const out=power ? Math.max(st.length,stats.reach+stats.distance) : st.length;
    castDisc(g,s,s,a,out,radius+(power?8:0),damage+power*1.15,"tail_blade");
  }
  else {
    if (id==="lance") g.fxs.beam(s.x,s.y,a,st.length,st.last?10:5,color,.16);
    if (ring) {
      g.fxs.ring(tip.x,tip.y,color,14,size,.3);
      g.fxs.ring(tip.x,tip.y,0xffffff,18,size*.87,.18);
      if(shield && st.last && !echo) {
        reflect(g,tip,size,3,base*1.5,"tail_blade");
        rt.guardAt=g.run!.runT+.55;
      }
    }
    for (const e of g.enemies) {
      if(e.dead || (e.armT??0)>0) continue;
      const d=ring ? dist(tip.x,tip.y,e.x,e.y) : 0;
      if (ring ? d>size+e.r : !inSweep(s,a,st.half,st.length,radius,e)) continue;
      const bonus=id==="saber" || id==="axe"?contactPower(id,1,dist(s.x,s.y,e.x,e.y),stats.reach,e):1;
      if(!echo && id==="saber" && bonus>1) rt.hit=g.run!.runT;
      const dealt=ring ? (d<=inner+e.r ? damage : 0) + power*(hammer?1.65:1.2) : damage*bonus;
      g.hurtEnemy(e,dealt,{src:"tail_blade",fromX:s.x,fromY:s.y});
      if(id==="hook" && !echo && pulled<2 && reel(g,s,e,128)) pulled++;
      if(ring && power) g.knockEnemy(e,Math.atan2(e.y-tip.y,e.x-tip.x),450);
      else if(shield) g.knockEnemy(e,Math.atan2(e.y-s.y,e.x-s.x),390);
      if(!hit && chipPower(g.run!,"arc_core")) g.chain(e,0,damage*.44,"tail_blade");
      if(!g.settings.reduceMotion) {
        g.fxs.emit("slash","over",e.x,e.y,{rot:a+st.side*1.18,w0:15,w1:st.last?84:52,h0:12,h1:32,color,life:.17});
      }
      g.fxs.sparks(e.x,e.y,color,st.last?8:4,st.last?210:140);
      hit=true;
    }
  }
  if(hit && id!=="saber") rt.hit=g.run!.runT;
  if(st.last && !echo) {
    if(hit && !g.settings.reduceMotion) {
      g.triggerHitstop(hammer?.048:.027);
      g.addShake(hammer?4:2);
    }
    g.audio.shoot(hammer?"maul":id==="lance"?"sniper":"swift", true);
    if(power) {
      if(!ring && id!=="disc") wave(g,rt,s,bladeTip(g.run!.segs,stats.reach),stats,radius,power);
      echoStrike(g,color);
    }
    if(stats.echo) {
      rt.echo=beat(g.run!.segs[0],id,stats,st.index,st.start+.18,st.charged,true);
      g.fxs.emit("star","over",s.x,s.y,{rot:a,w0:42,w1:8,h0:30,h1:8,color,life:.19});
    }
  }
}

function sequence(g:Game,rt:Runtime,s:Seg,stats:Stats,radius:number,dmg:number,echo=false) {
  const t=g.run!.runT, key=echo?"echo":"strike";
  // 低帧时先补判本次命中，再让武器收回。
  if(rt[key]) {
    const st:Strike=rt[key]!;
    if(t<st.start) return;
    st.x=s.x;st.y=s.y;
    st.a=s.ang+(echo?0:Math.PI)+(COMBOS[rt.kind][st.index].turn??0);
    if(!st.hit && t>=st.start+.38*st.period) {
      st.hit=true;
      resolveBeat(g,rt,s,st,stats,radius,dmg,echo);
    }
    if(t<st.start+st.period) return;
    rt[key]=undefined;
  }
}

export function tickTail(g:Game,dt=1/60):void {
  const r=g.run!, s=r.segs.at(-1)!, t=r.runT;
  if (!g.range && !fieldActive(g)) {
    resetTail(r);
    return;
  }
  const rig=r.tail ?? starter, stats=activeTailStats(g);
  const tip=bladeTip(r.segs,stats.reach);
  const rt=runtimeFor(g,s,tip,rig.id);
  advance(g,rt,dt);
  const plasma=hasChip(r.chips,"tail_blade");
  const radius=stats.radius+(plasma?CHIP_RULES.tailBladeRadius-10:0);
  const boost=g.dashHeld||striking(g);
  const ram=boost?(hasChip(r.chips,"ram_breaker")?2.25:1.5):1;
  const scale=ram*tailPower(r.segs)*protocolDmgMul(g.dmgMul(),g.protocolMods());
  // 接触按实际间隔分摊芯片秒伤。主动攻击使用原始间隔，避免升级攻速后单次伤害反而变弱。
  const chipDps=plasma?CHIP_RULES.tailBladeDps:0;
  const dmg=(stats.damage+chipDps*stats.period)*scale;
  const skillDmg=(stats.damage+chipDps*TAILS[rig.id].period)*scale;
  const free=freeToSwing(g);
  if(!free) {
    rt.strike=rt.echo=undefined;
    rt.aftercut=undefined;
    rt.swing=newSwing(s.ang,t);
  }
  if(!stats.wave || !stats.canReverse) rt.charged=false;
  if(free && !rt.strike && !rt.charged && swingTurn(rt.swing,s.ang,t,stats)) {
    rt.charged=true;
    g.audio.tailCharge();
  }
  if((free || boost) && !rt.strike) {
    if(rig.id==="aegis" && t+1e-6>=rt.guardAt && reflect(g,tip,radius+19,1,dmg*1.5,"tail_blade")) rt.guardAt=t+.55;
    contact(g,rt,s,tip,stats,radius,dmg);
  }
  if(rt.strike) sequence(g,rt,s,stats,radius,skillDmg);
  if(rt.echo) sequence(g,rt,r.segs[0],stats,radius,skillDmg,true);
  rt.prevX=tip.x;rt.prevY=tip.y;
}

export function drawTail(g:Game, hue:number):void {
  const r=g.run!, s=r.segs[r.segs.length-1], rt=runtime.get(r);
  const rig=r.tail??starter, stats=activeTailStats(g);
  const color=rt && r.runT-rt.hit<.13 ? 0xffffff : hasChip(r.chips,"tail_blade")?0xf475ff:rig.id==="blade"?hue:stats.color;
  const a=s.ang+Math.PI;
  const strike=rt?.kind===rig.id && s===rt.last && rt.scene===g.terrain ? rt.strike : undefined;
  drawTailMotion(g,s,rig.id,color,stats,strike);
  if(!rt || rt.scene!==g.terrain) return;
  if(stats.wave && stats.canReverse && rt.swing.first && rt.swing.until>=r.runT) {
    // 长蛇尾尖常在手机视野外，反向提示随之移到蛇头后侧。
    const end=bladeTip(r.segs,stats.reach);
    const tip=edgeOffscreen(g,end)?bladeTip([r.segs[0]],42):end;
    const side=rt.swing.first*Math.PI/2;
    for(const step of [16,27]) {
      const x=tip.x+Math.cos(a-side)*step,y=tip.y+Math.sin(a-side)*step;
      g.fx.moveTo(x+Math.cos(a)*6,y+Math.sin(a)*6).lineTo(x+Math.cos(a-side)*5,y+Math.sin(a-side)*5)
        .lineTo(x-Math.cos(a)*6,y-Math.sin(a)*6).stroke({width:3,color:0xefff65});
    }
  }
}

/** 脱离尾座的斩光、回响和剑气随攻击效果淡化，实体尾刃与蓄能指示保持原亮度。 */
export function drawTailAttacks(g:Game):void {
  const r=g.run!, rt=runtime.get(r);
  if(!rt || rt.scene!==g.terrain) return;
  const s=r.segs[r.segs.length-1], rig=r.tail??starter;
  if(rt.kind===rig.id && s===rt.last) {
    if(rt.aftercut) drawAftercut(g,rt.aftercut);
    if(rt.strike) drawStrikeTrail(g,rig.id,tailStats(rig,r.segs.length-1),rt.strike);
  }
  if(rt.echo && r.runT>=rt.echo.start) drawEcho(g,rig.id,tailStats(rig,r.segs.length-1),rt.echo);
  for (const w of rt.waves) {
    if(w.kind==="hook") g.fx.moveTo(s.x,s.y).lineTo(w.x,w.y).stroke({width:2,color:w.color,alpha:.75});
    drawTailWave(g,w);
  }
}
