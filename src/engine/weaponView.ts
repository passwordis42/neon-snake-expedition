import { WEAPON_FEEL } from "../config/juice";
import { WEAPONS, isAirborne, type AircraftId, type WeaponId } from "../config/weapons";
import { recoilOffset } from "../gameplay/r6";
import type { Game, Seg } from "./Game";

// 同一蛇节上的装甲沿身体转向，炮塔绕轴座瞄准。长枪前伸，避免枪托盖住下一节。
// size 为正方形贴图宽度，forward 为中心相对轴座前移量，muzzle 为炮口到轴座距离。
interface Mount {
  size: number;
  forward: number;
  muzzle: number;
  rotor?: number;
  fixed?: boolean;
}

export const MOUNTS: Record<WeaponId, Mount> = {
  blaster:     { size: 38, forward: 4, muzzle: 22 },
  shotgun:     { size: 38, forward: 4, muzzle: 22 },
  laser:       { size: 43, forward: 7, muzzle: 27 },
  missile:     { size: 38, forward: 3, muzzle: 21 },
  tesla:       { size: 36, forward: 3, muzzle: 18 },
  flamer:      { size: 37, forward: 3, muzzle: 21 },
  frost:       { size: 39, forward: 5, muzzle: 24 },
  blade:       { size: 50, forward: 0, muzzle: 0, rotor: 2.4 },
  mine:        { size: 33, forward: 0, muzzle: 0, fixed: true },
  sniper:      { size: 47, forward: 9, muzzle: 32 },
  boomerang:   { size: 42, forward: 2, muzzle: 15 },
  poison:      { size: 37, forward: 3, muzzle: 21 },
  plasma:      { size: 35, forward: 1, muzzle: 15 },
  swift:       { size: 55, forward: 0, muzzle: 18 },
  sawwing:     { size: 55, forward: 0, muzzle: 15 },
  maul:        { size: 61, forward: 0, muzzle: 18 },
  valkyrie:    { size: 73, forward: 0, muzzle: 24 },
  kestrel:     { size: 52, forward: 0, muzzle: 22 },
  harrier:     { size: 53, forward: 0, muzzle: 18 },
  kite:        { size: 50, forward: 0, muzzle: 17 },
  carrier:     { size: 67, forward: 0, muzzle: 28 },
  shockwave:   { size: 39, forward: 0, muzzle: 0, fixed: true },
  sunwheel:    { size: 54, forward: 3, muzzle: 22 },
  arcrail:     { size: 58, forward: 6, muzzle: 32 },
  acidrain:    { size: 52, forward: 2, muzzle: 22 },
  stormgun:    { size: 49, forward: 6, muzzle: 30 },
  dragon:      { size: 48, forward: 5, muzzle: 28 },
  zero:        { size: 49, forward: 6, muzzle: 30 },
  cluster:     { size: 46, forward: 4, muzzle: 26 },
  thousand:    { size: 52, forward: 0, muzzle: 0, rotor: -3.5 },
  starbreaker: { size: 57, forward: 10, muzzle: 37 },
  plague:      { size: 45, forward: 0, muzzle: 0, fixed: true },
};

export function mountPose(id: WeaponId, s: Pick<Seg, "x" | "y" | "aim" | "ang" | "recoil" | "paralyzed">, time: number, reduced: boolean) {
  const m = MOUNTS[id];
  const kick = reduced ? 0 : recoilOffset(s.recoil, Math.min(6, WEAPON_FEEL[id].recoil));
  const rotation = m.rotor ? (reduced || s.paralyzed ? 0 : time * m.rotor) : m.fixed ? s.ang : s.aim;
  const x = s.x + Math.cos(rotation) * (m.forward - kick);
  const y = s.y + Math.sin(rotation) * (m.forward - kick);
  return { x, y, rotation, size: m.size };
}

// 喷口距离以 96px 机身为基准。离架时的尾迹按同一组数据定位。
export const EXHAUST:Record<AircraftId,{side:number;tint:number}>={
  kestrel:{side:7,tint:0x59ffee},harrier:{side:12,tint:0xffac31},
  kite:{side:6,tint:0xe9acff},carrier:{side:8,tint:0x64f3ff},
  swift:{side:8,tint:0x49fff1},sawwing:{side:13,tint:0xffae44},
  maul:{side:8,tint:0xe792ff},valkyrie:{side:7,tint:0x49fff1},
};

/** 主机和旧存档的双挂共用相同的局部坐标。刃面是实体着色，白钢高光随引擎保留。 */
function flightDetails(g:Game,id:AircraftId,x:number,y:number,a:number,size:number,time:number) {
  const dx=Math.cos(a),dy=Math.sin(a),u=size/96;
  const power=WEAPON_FEEL[id].color;
  const lamp=(f:number,s:number,c:number,r:number)=>{
    g.fxs.draw("glow","over",x+u*(dx*f-dy*s),y+u*(dy*f+dx*s),a,r*u,r*u,c,.74+Math.sin(time*6)*.12);
  };
  const edge=id==="swift"?"wbSwiftEdge":id==="maul"?"wbMaulEdge":id==="valkyrie"?"wbRoyalEdge":null;
  if (edge) g.fxs.draw(edge,"body",x,y,a,size*1.28,size*1.28,0xffffff);
  const drive=EXHAUST[id];
  for(const k of [-1,1]) {
    lamp(-40,k*drive.side,drive.tint,28);
    switch(id) {
      case "sawwing": {
        const side=k*21;
        g.fxs.draw("wbSawEdge","body",x+u*(dx*18-dy*side),y+u*(dy*18+dx*side),a+time*k*7.4,54*u,54*u,0xffffff);
        lamp(18,side,0xff9421,19);
        break;
      }
      case "kite": lamp(35,k*8,0xf9abff,26); break;
      case "harrier": lamp(28,k*11,0xff4925,17); break;
      case "carrier": lamp(38,k*16,0x55efff,22); break;
      case "kestrel": lamp(19,k*8,0x52ffd9,18); break;
      default: lamp(33,k*24,power,17);
    }
  }
  if (id==="valkyrie" || id==="swift" || id==="kite") lamp(-10,0,id==="kite"?0xe178ff:0x55ffed,25);
}

export function drawMount(g: Game, s: Seg, id: WeaponId, host: Seg = s): void {
  const reduced = g.settings.reduceMotion;
  const time = reduced ? 0 : g.run!.runT;
  const p = mountPose(id, s, time, reduced);
  // 出击中的僚机保留起飞时的弹药，但装甲与所属挂架同步换装。
  const skin=g.registry.turret(id,reduced ? host.grade : g.hullFx.displayGrade(host));
  if (s.twin) {
    const dx = Math.cos(p.rotation), dy = Math.sin(p.rotation);
    for (const side of [-10, 10]) {
      const x = p.x - dy * side, y = p.y + dx * side;
      g.sprites.put(`t${s.id}:${side}`, skin.key, x, y, p.rotation, p.size * skin.size * 0.7, s.paralyzed ? 0.38 : 1, true);
      if (!s.paralyzed && isAirborne(id)) flightDetails(g,id,x,y,p.rotation,p.size*.7,time);
      else if (!s.paralyzed) g.fxs.draw("glow", "over", x + dx * 8, y + dy * 8, 0, 11, 11, WEAPON_FEEL[id].color, 0.72);
    }
    return;
  }
  g.sprites.put("t" + s.id, skin.key, p.x, p.y, p.rotation, p.size * skin.size, s.paralyzed ? 0.38 : 1, true);
  if (s.paralyzed) return;

  // 冷光只照亮金属结构上的工作部位，保留蛇节外缘和伤害预警的颜色。
  const pulse = 0.75 + Math.sin(time * 4) * 0.15;
  const tone = WEAPON_FEEL[id].color;
  const muzzle = MOUNTS[id].muzzle - MOUNTS[id].forward;
  const dx = Math.cos(p.rotation), dy = Math.sin(p.rotation);
  const light = (along: number, side: number, size: number, color = tone) =>
    g.fxs.draw("glow", "over", p.x + dx * along - dy * side, p.y + dy * along + dx * side, 0, size, size, color, pulse);
  if (WEAPONS[id].evo) g.fxs.draw("glow", "under", s.x, s.y, 0, 85, 85, tone, 0.45);
  if (isAirborne(id)) return flightDetails(g,id,p.x,p.y,p.rotation,p.size,time);
  switch (id) {
    case "stormgun":
      for (const y of [-8, 8]) light(muzzle - 3, y, 16, 0x48eaff);
      break;
    case "zero":
      for (const y of [-9, 0, 9]) light(muzzle - 4, y, 13, 0x98ebff);
      break;
    case "dragon": light(muzzle - 5, 0, 28, 0xff6918); break;
    case "cluster":
      for (const y of [-12, -6, 0, 6, 12]) light(muzzle - 5, y, 9, 0xff7623);
      break;
    case "sunwheel": case "acidrain": light(12, 0, 22); break;
    case "arcrail":
    case "starbreaker":
      g.fxs.draw("star", "over", p.x + dx * (muzzle - 2), p.y + dy * (muzzle - 2), p.rotation, 18, 18, 0xe4d7ff, pulse);
      break;
    case "boomerang":
      g.fxs.draw("wbBoomerang","body",p.x+dx*9,p.y+dy*9,p.rotation,37,37,0xffc057);
      break;
    case "plague": case "thousand": light(0, 0, 27); break;
    case "plasma": case "mine": case "shockwave": light(0, 0, 17); break;
    case "flamer": case "laser": case "tesla": light(muzzle - 3, 0, 15); break;
  }
}

// 公转位置只读战斗判定的 bladePose，反转的内环沿自身切线拖出短尾。
export function drawOrbitBlades(g: Game, s: Seg, scale: number): void {
  const blades = s.bladePose;
  if (!blades?.length) return;
  const reduced = g.settings.reduceMotion;
  const skin = g.registry.turret("blade", reduced ? s.grade : g.hullFx.displayGrade(s));
  const size = 31 * scale * skin.size;
  const main = Math.hypot(blades[0].x - s.x, blades[0].y - s.y);
  let lastRing = 0;
  for (const [i, blade] of blades.entries()) {
    const { x, y, ang } = blade;
    const radius = Math.hypot(x - s.x, y - s.y);
    // 二阶按环排布的刀阵用淡色轨道区分，轨道取战斗坐标，扩径后同步。
    if (s.mods?.variant === 4 && Math.abs(radius - lastRing) > .1) {
      g.fx.circle(s.x, s.y, radius).stroke({ color: 0xc391ff, width: 1.3, alpha: .32 });
      lastRing = radius;
    }
    const sense = radius < main * 0.8 ? -1 : 1;
    if (!reduced && radius > 0) {
      const trail = Math.min(0.6, 34 / radius);
      const tip = ang - sense * trail;
      const mid = ang - sense * trail * 0.5;
      const dx = Math.cos(mid), dy = Math.sin(mid);
      g.fx.moveTo(x, y).lineTo(s.x + dx * (radius + 3.8), s.y + dy * (radius + 3.8))
        .lineTo(s.x + Math.cos(tip) * radius, s.y + Math.sin(tip) * radius)
        .lineTo(s.x + dx * (radius - 2), s.y + dy * (radius - 2))
        .closePath().fill({ color: 0xb25cff, alpha: 0.53 });
      g.strokeArc(g.fx, s.x, s.y, radius, Math.min(ang, tip), Math.max(ang, tip),
        { width: 1.6, color: 0xf0cdff, alpha: 0.8 });
    }
    const spin = reduced ? 0 : sense * (s.bladeClockT ?? g.time) * 6;
    g.sprites.put("bl" + s.id + "_" + i, skin.key, x, y, spin, size, 1, true);
  }
}
