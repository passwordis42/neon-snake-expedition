import { hasTrait } from "../gameplay/superTraits";
import { gunCredit } from "../gameplay/damageLedger";
import type { Game, Seg, Enemy } from "./Game";
import type { StormDragonTex } from "./stormDragonArt";

type Shot = Game["bullets"][number];
type Bed = Game["zones"][number];
const SIDE_SPREAD = Math.PI / 18;

/** 只按真正射出的轮次升温；停火 0.3 秒后开始冷却。 */
export function coolBarrels(s: Seg, dt: number): void {
  const grace = s.barrelGrace ?? 0;
  s.barrelGrace = Math.max(0, grace - dt);
  s.barrelHeat = Math.max(0, (s.barrelHeat ?? 0) - Math.max(0, dt - grace) / 0.9);
}

export function fireStorm(g: Game, s: Seg, range: number, dmg: number) {
  const { x, y, aim, superTrait: trait } = s;
  const credit = gunCredit(s);
  const triple = hasTrait(trait, "storm_triple");
  const heat = triple ? s.barrelHeat ?? 0 : 0;
  const spread = Math.max(0, (heat - 0.25) / 0.75) * SIDE_SPREAD;
  for (let side = -1; side <= 1; side++) {
    if (!triple && side === 0) continue;
    const dx = -Math.sin(aim) * side * 7, dy = Math.cos(aim) * side * 7;
    const a = aim + side * spread;
    g.spawnBullet(x + dx, y + dy, a, {
      src: "stormgun", credit, superTrait: trait, dmg, spd: 800, r: 6 * g.globalArea(), alpha: 1, life: range / 800,
      color: heat >= 0.75 ? "#ff8743" : heat >= 0.5 ? "#ffe05d" : "#c8fbff",
      pierce: 1, arc: hasTrait(trait, "storm_chain") ? 4 : 2, bounce: hasTrait(trait, "storm_bounce") ? 1 : 0,
      split: hasTrait(trait, "storm_split") ? 2 : 0,
    });
    if (triple) g.fxs.emit("streak", "over", x + dx + Math.cos(a)*30, y + dy + Math.sin(a)*30,
      { w0: 24, w1: 4, h0: 7, h1: 1, rot: a, life: 0.09, color: heat > 0.65 ? 0xff8b32 : 0x54edff });
  }
  if (triple) {
    s.barrelHeat = Math.min(1, heat + 1 / 12);
    s.barrelGrace = 0.3;
  }
}

export function stormImpact(g: Game, b: Shot, effect: "storm_chain" | "storm_bounce" | "storm_split" | "storm_burst", target?: Enemy) {
  const { x, y } = b;
  const angle = Math.atan2(b.vy, b.vx);
  if (effect === "storm_burst") {
    const size = 136 * g.globalArea();
    g.fxs.emit("coilCorona","over",x,y,{rot:angle, w0:48, w1:size, life:0.34, color:0xffa837});
    g.fxs.emit("coilFuse","over",x,y,{w0:32, w1:size*0.68, life:0.35, delay:0.035, color:0xffcf50});
  } else if (effect === "storm_split") {
    g.fxs.emit("coilFork","over",x,y,{rot:angle,w0:34,w1:68,h0:26,h1:50,life:0.32,color:0xe78eff});
  } else if (effect === "storm_bounce" && target) {
    const a = Math.atan2(target.y-y,target.x-x);
    const d = Math.hypot(target.x-x,target.y-y);
    g.fxs.emit("beam","under",x,y,{rot:a,w0:d,h0:9,h1:1,ax:0,life:0.18,color:0x34ffc2});
    g.fxs.emit("coilSkip","over",x,y,{rot:a,vx:Math.cos(a)*160,vy:Math.sin(a)*160,w0:37,w1:18,life:0.29,color:0x52ffaf});
  } else if (effect === "storm_chain") {
    g.fxs.emit("coilVolt","over",x,y,{w0:34,w1:14,color:0x86daff,life:0.22});
  }
}

export function stormJump(g: Game, from: Enemy, to: Enemy) {
  g.fxs.bolt(from.x,from.y,to.x,to.y,0x926aff,2.4,0.21);
  if (!g.settings.reduceMotion) g.fxs.emit("coilVolt","over",(from.x+to.x)/2,(from.y+to.y)/2,{
    rot:Math.atan2(to.y-from.y,to.x-from.x),w0:20,w1:10,h0:15,h1:9,life:0.18,color:0x72eaff,
  });
}

/** 炮身上的三根导轨向外展开、由蓝转金橙。热量指示沿炮台后缘，不占战斗 HUD。 */
export function drawStormDragon(g: Game) {
  if (!g.run) return;
  const fx = g.fxs;
  for (const s of g.run.segs) {
    if (s.paralyzed || !s.superTrait) continue;
    const {x,y,aim:a} = s;
    const dx = Math.cos(a), dy = Math.sin(a);
    if (hasTrait(s.superTrait, "storm_triple")) {
      const h = s.barrelHeat || 0;
      const tone = h >= 0.75 ? 0xff8743 : h >= 0.5 ? 0xffdf64 : 0x76eeff;
      for (const k of [-1,0,1]) {
        const angle = a + k * SIDE_SPREAD * Math.max(0, (h-0.25)/0.75);
        const px = x + dx*11 - dy*k*8, py = y + dy*11 + dx*k*8;
        fx.draw("coilBarrel","body",px,py,angle,25,9,0xffffff,1,0);
        fx.draw("core","over",px+Math.cos(angle)*21,py+Math.sin(angle)*21,0,6,7,tone);
      }
      for (let i=0;i<6;i++) {
        const theta = a + Math.PI + (i-2.5)*0.26;
        fx.draw("core","body",x+Math.cos(theta)*24,y+Math.sin(theta)*24,theta,4,6,i<h*6 ? tone : 0x456078);
      }
    } else if (hasTrait(s.superTrait, "dragon_back")) {
      fx.draw("drakeWing","body",x-dx*15,y-dy*15,a+Math.PI, 30,34,0xffb455,0.96);
    }
    if (hasTrait(s.superTrait, "dragon_fan")) {
      fx.draw("drakeWing","body",x+dx*12,y+dy*12,a,34,45,0xffb23f,0.9);
    }
  }
}

function dart(g:Game,b:Shot,a:number,graphic:StormDragonTex,tone:number,len:number,size:number) {
  g.fxs.draw("streak","over",b.x,b.y,a,len,size*0.72,tone,0.91,0.95);
  g.fxs.draw(graphic,"body",b.x,b.y,a,size,size,tone);
  g.fxs.draw("streak","over",b.x,b.y,a,len*0.62,4,0xffffff,0.85,0.98);
}

export function drawStormDragonShot(g:Game,b:Shot): boolean {
  const a = Math.atan2(b.vy,b.vx);
  const fx = g.fxs;
  const t = g.settings.reduceMotion ? 0 : g.time;
  const {x,y} = b;
  switch (typeof hasTrait(b.superTrait, "string") ? b.superTrait : b.superTrait?.[0]) {
    case "storm_triple": dart(g,b,a,"coilDart",parseInt(b.color.slice(1),16),50,11); return true;
    case "storm_burst": dart(g,b,a,"coilFuse",0xffb339,46,21); return true;
    case "storm_bounce": dart(g,b,a,"coilSkip",0x3cffb0,48,17); return true;
    case "storm_chain": dart(g,b,a,"coilVolt",0xb6a1ff,50,22); return true;
    case "storm_split": dart(g,b,a,b.split?"coilFork":"coilDart",0xf385ff,b.split?50:28,b.split?20:11); return true;
    case "dragon_fan": case "dragon_wake": case "dragon_seek": case "dragon_burn": case "dragon_back": break;
    default: return false;
  }
  const seek = hasTrait(b.superTrait, "dragon_seek"), brand = hasTrait(b.superTrait, "dragon_burn");
  const tone = seek ? 0x67ecff : brand ? 0xff6f99 : hasTrait(b.superTrait, "dragon_wake") ? 0xff7937 : 0xffc544;
  fx.draw("glow","under",x,y,a,78,58,tone,0.6);
  fx.draw("drakeTail","over",x,y,a,g.settings.reduceMotion ? 54 : 54+6*Math.sin(t*20+a),26,tone,0.85,0.94);
  fx.draw(brand?"drakeBrand":"drakeFang","body",x,y,brand?0:a,32,29,brand?0xff8953:0xffdf89);
  if (seek) fx.draw("drakeHunt","over",x,y,t*5,45,45,0x72fffc,0.96);
  if (hasTrait(b.superTrait, "dragon_back")) fx.draw("drakeWing","over",x,y,a,35,35,0xffb278,0.9);
  return true;
}

export function dragonImpact(g: Game, b: Shot) {
  const {x,y,superTrait:trait} = b;
  if (hasTrait(trait, "dragon_seek")) g.fxs.emit("drakeHunt","over",x,y,{w0:88,w1:10,life:0.28,color:0x58e9ff});
  if (hasTrait(trait, "dragon_fan")) g.fxs.emit("drakeScale","over",x,y,{w0:25,w1:64,rot:Math.atan2(b.vy,b.vx),life:0.27,color:0xffbc44});
}

export function drawLavaBed(g:Game,z:Bed) {
  const size = z.r*2, fade = Math.min(1,z.t*3);
  if (hasTrait(z.superTrait, "dragon_wake")) {
    g.fxs.draw("drakeCrust","ground",z.x,z.y,z.x*0.1,size,size,0xffffff,fade);
    g.fxs.draw("glow","under",z.x,z.y,0,size,size,0xff6d12,fade*0.5);
  } else {
    g.fxs.draw("scorch","ground",z.x,z.y,0,size,size,0x8f3017,fade*0.65);
    g.fxs.draw("ring","under",z.x,z.y,0,size*1.08,size*1.08,0xff762b,fade*0.38);
    g.fxs.draw("drakeScale","under",z.x,z.y,z.x*0.1,size*0.78,size*0.78,0xff8835,fade*0.21);
  }
}
