import { WEAPON_FEEL } from "../config/juice";
import { WEAPONS, type WeaponId } from "../config/weapons";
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
  blade:       { size: 40, forward: 0, muzzle: 0, rotor: 2.4 },
  mine:        { size: 33, forward: 0, muzzle: 0, fixed: true },
  sniper:      { size: 47, forward: 9, muzzle: 32 },
  boomerang:   { size: 36, forward: 2, muzzle: 15 },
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

export function drawMount(g: Game, s: Seg, id: WeaponId): void {
  const reduced = g.settings.reduceMotion;
  const time = reduced ? 0 : g.run!.runT;
  const p = mountPose(id, s, time, reduced);
  if (s.twin) {
    const dx = Math.cos(p.rotation), dy = Math.sin(p.rotation);
    for (const side of [-10, 10]) {
      const x = p.x - dy * side, y = p.y + dx * side;
      g.sprites.put(`t${s.id}:${side}`, `turrets/${id}`, x, y, p.rotation, p.size * 0.7, s.paralyzed ? 0.38 : 1, true);
      if (!s.paralyzed) g.fxs.draw("glow", "over", x + dx * 8, y + dy * 8, 0, 11, 11, WEAPON_FEEL[id].color, 0.72);
    }
    return;
  }
  g.sprites.put("t" + s.id, `turrets/${id}`, p.x, p.y, p.rotation, p.size, s.paralyzed ? 0.38 : 1, true);
  if (s.paralyzed) return;

  // 冷光只照亮金属结构上的工作部位，保留蛇节外缘和伤害预警的颜色。
  const pulse = 0.75 + Math.sin(time * 4) * 0.15;
  const tone = WEAPON_FEEL[id].color;
  const muzzle = MOUNTS[id].muzzle - MOUNTS[id].forward;
  const dx = Math.cos(p.rotation), dy = Math.sin(p.rotation);
  const light = (along: number, side: number, size: number, color = tone) =>
    g.fxs.draw("glow", "over", p.x + dx * along - dy * side, p.y + dy * along + dx * side, 0, size, size, color, pulse);
  if (WEAPONS[id].evo) g.fxs.draw("glow", "under", s.x, s.y, 0, 85, 85, tone, 0.45);
  switch (id) {
    case "swift": case "sawwing": case "maul": case "valkyrie":
      for (const side of [-1,1]) {
        light(-p.size*.39,side*p.size*.08,15+pulse*7,0x49fff1);
        if(id==="sawwing") {
          const u=p.size/96;
          g.fxs.draw("wbRotor","over",p.x+u*(dx*6-dy*side*25),p.y+u*(dy*6+dx*side*25),time*side*10,36*u,36*u,tone,.86);
        } else light(p.size*.29,side*p.size*.24,9+pulse*4);
      }
      break;
    case "carrier": case "kestrel": case "harrier": case "kite":
      for (const side of [-1, 1]) light(-p.size * 0.4, side * p.size * 0.08, 15 + pulse * 7, 0x49fff1);
      break;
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
    case "starbreaker":
      g.fxs.draw("star", "over", p.x + dx * (muzzle - 2), p.y + dy * (muzzle - 2), p.rotation, 18, 18, 0xe4d7ff, pulse);
      break;
    case "plague": case "thousand": light(0, 0, 27); break;
    case "plasma": case "mine": case "shockwave": light(0, 0, 17); break;
    case "flamer": case "laser": case "tesla": light(muzzle - 3, 0, 15); break;
  }
}
