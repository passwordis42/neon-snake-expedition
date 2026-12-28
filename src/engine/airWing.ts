import { hasTrait } from "../gameplay/superTraits";
import { gunCredit } from "../gameplay/damageLedger";
import { CARRIER_BOMB } from "../config/ultimate";
import { FLIGHT } from "../config/flight";
import { chipPower, BUILD } from "../gameplay/chipKit";
import { escortPower } from "../gameplay/signature";
import { away, bomberPose, drawBomb, drawBomber, launchBombers, recallBombers, tickBombers } from "./bomber";
import { fireStriker, isStriker } from "./striker";
import { feelOf } from "../config/juice";
import { ARENA } from "../config/movement";
import { isAirborne, WEAPONS, type AircraftId, type SynergyMods } from "../config/weapons";
import { clamp, dist, segDist, TAU } from "../gameplay/math";
import { wallBetween } from "../gameplay/terrain";
import { weaponTuning } from "../gameplay/weaponMods";
import type { Enemy, Game, Seg } from "./Game";
import { EXHAUST, MOUNTS } from "./weaponView";

export const ESCORT_ROUND = "#4ffff0";
export const ESCORT_OFFSET = 27;

const RETURN_COLOR = [0xffcf4a, 0x5afaff] as const;
const RETURN_SPEED = 1.85;

interface SwiftReturn {
  x:number; y:number; target:Enemy;
  remaining:number; damage:number; width:number; credit:string;
}

interface Flight {
  id: AircraftId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  target: Enemy | null;
  // 接触后锁住本次冲撞方向，穿过目标再转身。破城锤机撞停后反推。
  pass?: { aim:number; left:number; follow?:SwiftReturn; returnStep?:1|2 };
}

// 飞行与瞄准由战斗时钟驱动。位置和目标引用都不能写进蛇节存档。
const flights = new WeakMap<Seg, Flight>();
const formations = new WeakMap<Seg, Seg[]>();
const emptyWing: readonly Seg[] = [];
export function wingmates(s: Seg): readonly Seg[] {
  return formations.get(s) ?? emptyWing;
}

export function recallWing(s: Seg): void {
  flights.delete(s);
  recallBombers(s);
  for (const mate of wingmates(s)) recallBombers(mate);
  formations.delete(s);
}

function dockY(g: Game, s: Seg): number {
  const bob = g.settings.reduceMotion ? 0 : Math.sin(g.run!.runT * 3.6 + s.id * 1.5) * 3;
  return Math.max(18, s.y - (s.weaponId === "carrier" ? 42 : 34) - bob);
}

export function patrolRadius(g: Game, s: Seg): number {
  return WEAPONS[s.weaponId!].range * weaponTuning(s).rangeMul * g.globalRange() + 235;
}

export function tickWing(g: Game, s: Seg, dt: number): void {
  const id = s.weaponId;
  if (!isAirborne(id) || s.paralyzed) return recallWing(s);
  if (dt <= 0) return;

  if (id==="harrier") {
    if (!g.range && (g.phase==="rest" || g.phase==="return" || g.pickupT!==undefined || g.pocket?.returnT!==undefined)) return recallWing(s);
    const mates=formations.get(s);
    tickBombers(g,s,mates??emptyWing,dt);
    if (!away(s)) formations.delete(s);
    else if (mates) for (let i=mates.length-1;i>=0;i--) if (!away(mates[i])) mates.splice(i,1);
    return;
  }
  if (away(s)) recallWing(s);
  tickUnit(g,s,id,dt,0);
  const n = WEAPONS[id].evo ? 0 : Math.min(2,s.mods?.special || 0);
  if (!n) { formations.delete(s); return; }
  const mates = formations.get(s) ?? [];
  const taken = new Set<Enemy>();
  const leader = flights.get(s)?.target;
  if (leader) taken.add(leader);
  for (let i=0;i<n;i++) {
    // 僚机借用母节数值，但各自保留追击方向、目标和速度，不进入装甲与存档数组。
    const uid = -(s.id * 3 + i + 1);
    const mate = mates[i] ??= { ...s, id:uid };
    Object.assign(mate,s,{ id:uid, twin:false, aim:mate.aim });
    tickUnit(g,mate,id,dt,i+1,taken);
    const t = flights.get(mate)?.target;
    if (t) taken.add(t);
  }
  mates.length = n;
  formations.set(s,mates);
}

/** 风筝优先选能扩散电弧的落点。只在索敌时评估，已有目标不会每帧来回切换。 */
function conductiveTarget(g:Game,s:Seg,scan:number,taken?:Set<Enemy>):Enemy|null {
  if (g.enemies.length<2) return null;
  const jump2=(180*weaponTuning(s).aoeMul*g.globalArea())**2;
  let choice:Enemy|null=null, best=0, closest=Infinity;
  for(const e of g.enemies) {
    if(e.dead || (e.armT??0)>0 || taken?.has(e)) continue;
    const d2=(s.x-e.x)**2+(s.y-e.y)**2;
    if(d2>scan**2) continue;
    let links=0;
    for(const next of g.enemies) {
      if(next===e || next.dead || (next.armT??0)>0) continue;
      if((e.x-next.x)**2+(e.y-next.y)**2<jump2 && ++links===2) break;
    }
    if(links>best || (links>0 && links===best && d2<closest)) {
      choice=e; best=links; closest=d2;
    }
  }
  return choice;
}

/** 燕返只有穿过敌人后才折返。每一刀独立扫过实际路径，僚机沿用母节伤害归属。 */
function turnSwift(g:Game, f:Flight, follow:SwiftReturn, speed:number) {
  const t=follow.target;
  if (!t.dead && g.enemies.includes(t) && dist(t.x,t.y,f.x,f.y)<130) {
    follow.x=t.x;
    follow.y=t.y;
  }
  const aim=Math.atan2(follow.y-f.y,follow.x-f.x);
  const length=dist(f.x,f.y,follow.x,follow.y)+48;
  const dx=Math.cos(aim)*length, dy=Math.sin(aim)*length;
  const returnStep=f.pass?.returnStep ? 2 : 1;
  const color=RETURN_COLOR[returnStep-1];
  // 下一段追斩与首击错开，金色返切后接青白色二次突进。
  follow.remaining--;
  f.pass={ aim, left:length/(speed*RETURN_SPEED), follow, returnStep };
  f.angle=aim;
  g.fxs.emit("beam","over",f.x,f.y,{rot:aim,ax:0,w0:length,w1:length,h0:18,h1:2,color,life:.18});
  g.fxs.emit("slash","over",f.x+dx*.5,f.y+dy*.5,{rot:aim,w0:length*.8,w1:length*1.2,h0:65,h1:94,color,life:.22});
  if (!g.settings.reduceMotion) {
    g.fxs.emit("wbSwiftEdge","body",f.x,f.y,{rot:aim,w0:66,w1:80,color,life:.18,alpha:.7});
    g.fxs.sparks(follow.x,follow.y,color,5,140,aim,.8);
  }
  for (const e of g.enemies) {
    if (e.dead || (e.armT??0)>0 || segDist(e.x,e.y,f.x,f.y,f.x+dx,f.y+dy)>follow.width+e.r) continue;
    g.hurtEnemy(e,follow.damage,{src:"swift",credit:follow.credit,fromX:f.x,fromY:f.y});
  }
}

function tickUnit(g:Game,s:Seg,id:keyof typeof FLIGHT,dt:number,slot:number,taken?:Set<Enemy>) {
  const homeY = dockY(g,s) - (slot ? 30 : 0);
  const homeX = s.x + (slot===1 ? -36 : slot===2 ? 36 : 0);
  let f = flights.get(s);
  if (!f || f.id !== id) {
    f = { id, x: homeX, y: homeY, vx: 0, vy: 0, angle: 0, target: null };
    flights.set(s, f);
  }
  // 以母节为搜索中心，出击后留一段回差，避免蛇移动时在边缘频繁掉头。
  const scan = patrolRadius(g, s);
  const old = f.target;
  if (!old || old.dead || (old.armT || 0) > 0 || !g.enemies.includes(old) || dist(old.x, old.y, s.x, s.y) > scan + 120) {
    f.target = (id==="kite" ? conductiveTarget(g,s,scan,taken) : null) ?? g.nearest(s.x,s.y,scan,false,undefined,true);
    if (taken && f.target && taken.has(f.target)) {
      let best = scan;
      for (const e of g.enemies) {
        if (e.dead || taken.has(e) || (e.armT ?? 0) > 0) continue;
        const d = dist(s.x,s.y,e.x,e.y);
        if (d < best) { f.target = e; best = d; }
      }
    }
    if (f.target) f.angle = Math.atan2(f.y - f.target.y, f.x - f.target.x) + (s.id % 2 ? 0.45 : -0.45) + slot * TAU/3;
  }
  const target = f.target, profile = FLIGHT[id];
  let x = homeX, y = homeY;
  const thrust = 1 + (s.mods?.flightSpeed || 0) / 100;
  const speed = profile.speed * thrust;
  const ram = isStriker(id) && id !== "sawwing";
  if (target) {
    // 突击机在武器冷却时拉开距离，接近下一次攻击时瞄准目标中心。轮锯以翼缘贴敌盘旋。
    const runIn = ram && (s.cd || 0) <= profile.radius / speed + .1;
    const radius = runIn ? 0 : profile.radius + target.r * (id === "sawwing" ? .8 : .55);
    f.angle += profile.turn * dt * (s.id % 2 ? 1 : -1) * Math.sqrt(thrust);
    x = target.x + Math.cos(f.angle) * radius;
    y = target.y + Math.sin(f.angle) * radius;
  }
  const dx = x - f.x, dy = y - f.y;
  const pass = f.pass;
  if (pass) {
    const velocity = id === "maul" ? (pass.left > .15 ? speed : -speed * .7) : speed * (pass.returnStep ? RETURN_SPEED : 1.15);
    f.vx = Math.cos(pass.aim) * velocity;
    f.vy = Math.sin(pass.aim) * velocity;
    pass.left -= dt;
  } else {
    // 无目标时快速返航，赶上正在加速的蛇身。飞行速度不改弹速、射程或开火冷却。
    const scale = Math.min(9 * thrust, (target ? speed : 880) / Math.max(1, Math.hypot(dx, dy)));
    const blend = 1 - Math.exp(-14 * dt);
    f.vx += (dx * scale - f.vx) * blend;
    f.vy += (dy * scale - f.vy) * blend;
  }
  const field = g.range?.flightBounds();
  f.x = clamp(f.x + f.vx * dt, field?.left ?? 18, field?.right ?? ARENA.width - 18);
  f.y = clamp(f.y + f.vy * dt, field?.top ?? 18, field?.bottom ?? ARENA.height - 18);
  if (pass) {
    if (pass.left <= 0) {
      if (pass.follow?.remaining) turnSwift(g,f,pass.follow,speed);
      else delete f.pass;
    }
    s.aim = f.pass?.aim ?? pass.aim;
  } else if (target) s.aim = Math.atan2(target.y - f.y, target.x - f.x);
  else s.aim = Math.hypot(dx, dy) > 12 ? Math.atan2(dy, dx) : s.ang;
}

/** 机身、挂架、炮口共用一处投影。装甲、关节和辅助连线留在蛇身上。 */
export function airPose(g: Game, s: Seg): Seg {
  if (!isAirborne(s.weaponId)) return s;
  if (s.weaponId==="harrier") return bomberPose(s);
  const f = flights.get(s);
  return f?.id === s.weaponId ? { ...s, x: f.x, y: f.y } : { ...s, y: dockY(g, s) };
}

export function drawFlightDeck(g: Game, base: Seg, air: Seg): void {
  // 甲板上的机型色航标指向离架的飞机，无需跨屏连线。
  const heading = Math.atan2(air.y - base.y, air.x - base.x);
  if (base.id>=0 && Math.hypot(air.x-base.x,air.y-base.y)>18) {
    g.fxs.draw("wbDeck","body",base.x,base.y,heading,27,27,0xffffff);
    g.fxs.draw("wbCompass","over",base.x,base.y,heading,17,16,feelOf(air.weaponId!).color);
  }
}

export function flightShadow(g: Game, base: Seg, air: Seg): void {
  const r = air.weaponId === "carrier" ? 23 : 16;
  g.fx.moveTo(air.x + r, air.y + 19);
  for (let i = 1; i < 12; i++) {
    const a = i * Math.PI / 6;
    g.fx.lineTo(air.x + r * Math.cos(a), air.y + 19 + r * Math.sin(a) * 0.52);
  }
  g.fx.closePath().fill({ color: 0x020714, alpha: 0.4 });
  const f = flights.get(base);
  if (air.weaponId==="harrier") return drawBomber(g,base,air);
  if (!f || g.settings.reduceMotion) return;
  const speed = Math.hypot(f.vx, f.vy);
  if (speed < 60) return;
  const a=air.aim, drive=EXHAUST[f.id], u=MOUNTS[f.id].size/96;
  const along=40*u;
  if (f.pass) {
    const span = MOUNTS[f.id].size * .34;
    const tone = f.pass.returnStep ? RETURN_COLOR[f.pass.returnStep-1] : feelOf(f.id).color;
    for (const side of [-1,1]) {
      const x = air.x - Math.sin(a)*side*span;
      const y = air.y + Math.cos(a)*side*span;
      g.fxs.draw("streak","under",x,y,a,Math.min(89, speed*.17),12,tone,.84,1);
      g.fxs.draw("streak","over",x,y,a,Math.min(48,speed*.1),3,0xffffff,.91,1);
    }
  }
  for (const side of [-1, 1]) {
    g.fxs.draw("streak", "under", air.x - Math.cos(a)*along - Math.sin(a)*side*drive.side*u,
      air.y - Math.sin(a)*along + Math.cos(a)*side*drive.side*u, Math.atan2(f.vy, f.vx),
      14 + Math.min(42, speed * 0.09), 7, drive.tint, 0.76, 1);
  }
}

export function fireWing(g: Game, s: Seg, id: AircraftId, range: number, dmg: number, reach: number, syn: SynergyMods): boolean {
  if (id==="harrier") {
    if (away(s) || (!g.range && g.pocket?.returnT!==undefined)) return false;
    const mates=Array.from({length:Math.min(2,s.mods?.special||0)},(_,i)=>({...s,id:-(s.id*3+i+1),twin:false}));
    if (!launchBombers(g,s,mates,range,dmg,reach)) return false;
    flights.delete(s);
    formations.set(s,mates);
    return true;
  }
  // 僚机的临时 ID 只用于寻敌和飞行，整个编队按同一挂架累计伤害。
  const credit = gunCredit(s);
  let fired = fireUnit(g,s,id,range,dmg,reach,syn,credit);
  for (const mate of wingmates(s)) {
    if (mate.weaponId === id && fireUnit(g,mate,id,range,dmg*escortPower(s.mods?.special),reach,syn,credit)) fired = true;
  }
  return fired;
}

function fireUnit(g: Game, s: Seg, id: AircraftId, range: number, dmg: number, reach: number, syn: SynergyMods, credit: string): boolean {
  const { x, y } = airPose(g, s);
  const prev = flights.get(s);
  const f = prev?.id === id ? prev : undefined;
  // 保留四分之一弹程供移动目标和贯穿弹使用，避免刚离架就从远处结算。
  const engage = range * 0.75;
  const t = f ? f.target : g.nearest(x, y, engage, id === "kestrel", undefined, true);
  if (!t || t.dead || (t.armT || 0) > 0 || !g.enemies.includes(t) || f?.pass) return false;
  const distance = dist(x, y, t.x, t.y);
  if (distance > engage) return false;
  if (id === "kestrel" && wallBetween(g.terrain, x, y, t.x, t.y)) return false;
  const aim = s.aim = Math.atan2(t.y - y, t.x - x);
  const twin = s.twin && !WEAPONS[id].evo;
  if (isStriker(id)) {
    const power = dmg*(twin ? 2 : 1);
    const hit = fireStriker(g,s,id,x,y,t,power,reach,credit);
    if (hit && id !== "sawwing" && (f || id === "swift")) {
      const flight:Flight = f ?? {id,x,y,vx:0,vy:0,angle:aim,target:t};
      if (!f) flights.set(s,flight);
      const speed = FLIGHT[id].speed * (1 + (s.mods?.flightSpeed || 0) / 100);
      const follow = id === "swift" && s.mods?.variant ? {
        x:t.x,y:t.y,target:t,remaining:s.mods.variant-2,damage:power*.35,width:15*reach,credit,
      } : undefined;
      flight.pass = { aim, left: id === "maul" ? .22 : (distance + 52) / (speed * 1.15), follow };
      flight.angle = id === "maul" ? aim + Math.PI : aim;
    }
    return hit;
  }
  const forward = Math.min(MOUNTS[id].muzzle * (twin ? 0.7 : 1), distance * 0.5);
  for (const side of twin ? [-10, 10] : [0]) {
    const mx = x + Math.cos(aim) * forward - Math.sin(aim) * side;
    const my = y + Math.sin(aim) * forward + Math.cos(aim) * side;
    const target = t.dead ? g.nearest(mx, my, engage) : t;
    if (target) firePayload(g, s, id, range, dmg, reach, syn, mx, my, target, credit);
  }
  return true;
}

function firePayload(g: Game, s: Seg, id: AircraftId, range: number, dmg: number, reach: number, syn: SynergyMods,
  x: number, y: number, t: Enemy, credit: string): void {
  const aim = Math.atan2(t.y - y, t.x - x);
  g.fxs.muzzle(x, y, aim, feelOf(id));
  const power = (s.mods?.variant ?? 2) - 2;
  const carrier = id === "carrier";
  const trait = carrier ? s.superTrait : undefined;
  const color = WEAPONS[id].color;
  if (id === "kestrel" || carrier) {
    const linked = id === "kestrel" && g.run!.triads.some(p => p.active && p.ev.a === id);
    for (const side of hasTrait(trait, "carrier_escort") ? [-3, -1, 1, 3] : [-1, 1]) {
      const escort = Math.abs(side) > 1;
      const offset = escort ? Math.sign(side) * ESCORT_OFFSET : side * (carrier ? 8 : 5);
      const tip = escort ? 13 - MOUNTS.carrier.muzzle : 0;
      const px = x - Math.sin(aim) * offset + Math.cos(aim) * tip;
      const py = y + Math.cos(aim) * offset + Math.sin(aim) * tip;
      // 主炮平行贯穿，左右护航炮向目标收束，避免两弹从小型机兵两侧擦过。
      const heading = escort ? Math.atan2(t.y - py, t.x - px) : aim;
      g.spawnBullet(px, py, heading, {
        spd: 720, dmg: escort ? dmg * 0.65 : dmg, r: (carrier ? 8 : 4)*reach, color: escort ? ESCORT_ROUND : color,
        superTrait: trait, alpha: 0.95, life: range / 720, src: id, credit,
        pierce: carrier ? 4 : power, linked, arc: linked ? 1 : 0,
      });
      if (escort) {
        g.fxs.emit("star", "over", px, py,
          { w0: 33, w1: 6, rot: heading, life: 0.18, color: 0x8bfffa });
      }
    }
  }
  if (carrier) {
    const radius = 106 * reach;
    const drop = (offset: number, r: number, blast: number, delay: number) =>
      g.zones.push({ kind: id, credit, color, superTrait: trait, x: t.x - Math.sin(aim) * offset, y: t.y + Math.cos(aim) * offset, r, blast, t: delay, dps: 0, airDrop: { x, y, duration: delay } });
    drop(0, radius, dmg * CARRIER_BOMB, 0.42);
    if (hasTrait(trait, "carrier_carpet")) {
      // 在投弹轴铺开两道平行的金色导航线，与敌方红色打击预警区分。
      const a = aim + Math.PI / 2;
      for (const side of [-1, 1]) {
        g.fxs.emit("beam", "under", t.x + Math.cos(aim)*side*18, t.y + Math.sin(aim)*side*18,
          { rot: a, w0: radius*0.6, w1: radius*2.1, h0: 7, h1: 3, color: 0xffd55e, life: 0.59, alpha: 0.71 });
      }
      for (const side of [-1, 1]) drop(side * radius * 0.75, radius * 0.75, dmg * CARRIER_BOMB * 0.45, 0.56);
    }
  }
  if (id === "kite" || carrier) {
    const arc = hasTrait(trait, "carrier_chain"), cage = hasTrait(trait, "carrier_cage");
    g.fxs.bolt(x, y, t.x, t.y, arc ? 0xb69aff : cage ? 0x69eaff : carrier ? 0xfff5b0 : 0xbac7ff, carrier ? 4.3 : 3);
    if (arc) {
      // 八路电网由首个命中点向外张开。跳跃本身仍由 chain 按实际命中的目标绘制。
      for (let i = 0; i < 8; i++) {
        const a = aim + i * TAU / 8;
        g.fxs.emit("wbVolt", "over", t.x+Math.cos(a)*20, t.y+Math.sin(a)*20, {
          rot: a, ax: 0, w0: 16, w1: g.settings.reduceMotion ? 20 : 54, h0: 13, h1: 21,
          life: 0.33, color: i % 2 ? 0xb481ff : 0xc9e3ff, alpha: 0.92,
        });
      }
    }
    if (cage) {
      const size = 2.7 * (t.r + 13);
      g.fxs.emit("wbLock", "over", t.x, t.y, {
        w0: size * (g.settings.reduceMotion ? 1 : 1.58), w1: size, life: t.boss ? 0.36 : 1.2, color: 0x71f8ff,
      });
      g.fxs.emit("wbLock", "under", t.x, t.y, {
        rot: TAU / 12, vr: g.settings.reduceMotion ? 0 : -1, w0: size * 0.7, w1: size*1.2, life: 0.42, color: 0x36acff,
      });
    }
    g.hurtEnemy(t, dmg, { src: id, credit, slow: power * 0.8, freeze: hasTrait(trait, "carrier_cage") ? 1.2 : 0, chill: 2, fromX: x, fromY: y, syn });
    g.chain(t, hasTrait(trait, "carrier_chain") ? 8 : carrier ? 4 : 2, dmg * (carrier ? 0.25 : 0.5), id, undefined, reach, credit);
  }
}

/** 主动尾技在收招时发出剑气，御刃天枢可额外追斩一次。 */
export function echoStrike(g: Game, color=0xffea48) {
  const r = g.run!;
  const i = r.segs.findIndex(s=>s.weaponId==="valkyrie" && !s.paralyzed && s.hp>0);
  if (i<1) return;
  const s=r.segs[i], f=flights.get(s);
  if (!f?.target || f.target.dead || !g.enemies.includes(f.target)) return;
  if (g.fireWeapon(s,i,{ dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0 })) {
    s.recoil=.12;
    // 只在尾技确实触发追斩时给出同色轨迹，普通出击不画。
    const a=s.aim, length=dist(f.x,f.y,f.target.x,f.target.y)+52;
    g.fxs.beam(f.x,f.y,a,length,1.5,color,.24);
    g.fxs.ring(f.x,f.y,color,12,72,.26);
  }
}

export function drawAirStrike(g: Game, z: Game["zones"][number]): void {
  if (z.kind === "harrier" && z.airDrop) return drawBomb(g,z);
  const size = z.kind === "carrier" ? 9 : 6;
  const drop = z.airDrop;
  const left = drop ? clamp(z.t / drop.duration, 0, 1) : 0;
  const arc = g.settings.reduceMotion ? 0 : 24;
  const x = drop ? z.x + (drop.x - z.x) * left : z.x;
  const y = drop ? z.y + (drop.y - z.y) * left - Math.sin(Math.PI * left) * arc : z.y;
  const aim = drop ? Math.atan2(z.y - drop.y + Math.PI * arc * Math.cos(Math.PI * left), z.x - drop.x) : Math.PI / 2;
  const r = z.r * (0.2 + z.t * 1.2);
  if (z.kind === "acidrain") {
    g.fxs.draw("ring", "under", z.x, z.y, 0, 2*z.r, 2*z.r, 0xaaff50, .6);
    g.fxs.draw("streak", "over", x, y, aim, 50, 14, 0xbaff34, .9, .95);
    g.fxs.draw("sporeCell", "over", x, y, aim, 29, 29, 0xafff66);
    return;
  }
  if (hasTrait(z.superTrait, "carrier_carpet")) {
    g.fxs.draw("wbLock", "under", z.x, z.y, 0, r*1.8, r*1.8, 0xffd83d, 0.82);
    g.fxs.draw("streak", "over", x, y, aim, g.settings.reduceMotion ? 20 : 50, 12, 0xffcc33, 0.85, 1);
    g.fxs.draw("wbPod", "body", x, y, aim, 31, 24, 0xffed91);
    return;
  }
  g.fxs.draw("ring", "under", z.x, z.y, 0, r * 2, r * 2, 0x63e9e2, 0.57);
  const dx = Math.cos(aim), dy = Math.sin(aim);
  g.fx.moveTo(x - dx*18, y - dy*18).lineTo(x, y).stroke({ color: 0xffcf58, alpha: 0.75, width: 3 });
  g.fx.moveTo(x - (dx + dy)*size, y + (dx - dy)*size).lineTo(x + (dy - dx)*size, y - (dy + dx)*size)
    .lineTo(x + dx*size, y + dy*size).closePath()
    .fill({ color: 0xffdf77 }).stroke({ width: 1.8, color: 0x332741 });
}

/** 青色识别灯、两侧机械夹和实体雷盘只属于我方，避免与敌方的红色危险圈混淆。 */
export function drawMines(g: Game): void {
  for (const z of g.zones) {
    if (!z.kind.startsWith("mine:")) continue;
    const blink = g.settings.reduceMotion ? 0.8 : 0.72 + 0.26 * Math.sin(z.t * (z.t < 1 ? 23 : 7));
    const scale = z.r / 28;
    g.sprites.put("mine" + g.sprites.idOf(z), "projectiles/mine_deployed", z.x, z.y, 0, z.r, 1, true);
    g.fxs.draw("glow", "under", z.x, z.y, 0, 54 * scale, 43 * scale, 0x26ffd2, blink);
    // 内刻度标触发距离，外虚线标实际爆破范围，含已生效芯片倍率。
    const blast = z.r * 2.5 * (1 + chipPower(g.run, "blast_core") * BUILD.blastRadius / 100);
    const nearby = g.enemies.some(e=>!e.dead && dist(e.x,e.y,z.x,z.y) < blast + e.r + 36);
    if (nearby) {
      for (const radius of [z.r,blast]) {
        const steps=radius===z.r?4:16;
        for (let i=0;i<steps;i++) {
          const a=i*TAU/steps;
          g.fx.moveTo(z.x+Math.cos(a)*radius,z.y+Math.sin(a)*radius)
            .arc(z.x,z.y,radius,a,a+.57*TAU/steps)
            .stroke({color:0x62ffcf,width:steps===4?2:1.35,alpha:steps===4?.92:.56});
        }
      }
    }
    for (const side of [-1, 1]) {
      const x = z.x + 16 * side * scale;
      g.fx.moveTo(x - side * 5, z.y - 9).lineTo(x, z.y - 4).lineTo(x, z.y + 4).lineTo(x - side * 5, z.y + 9)
        .stroke({ color: 0x4effd7, width: 2.5, alpha: blink });
    }
  }
}
