import { airPose } from "./airWing";
import { Texture } from "pixi.js";
import { fieldSpeed, fieldRadius, SUPPORT } from "../gameplay/support";
import { supportArt } from "../ui/supportArt";
import type { Game, Seg } from "./Game";

export { supportArt };

export function drawSupport(g: Game, unit: Seg, i: number): void {
  const id = unit.support!;
  const run = g.run!;
  const key = "support/" + id;
  if (!g.registry.textures.has(key)) g.registry.textures.set(key, Texture.from(supportArt(id)));
  const t = g.settings.reduceMotion ? 0 : run.runT;
  const color = parseInt(SUPPORT[id].color.slice(1), 16);
  const { x, y } = unit;
  const pulse = 0.5 + 0.5 * Math.sin(4 * t);
  if (unit.paralyzed) {
    g.sprites.put("unit" + unit.id, key, x, y, 0, 31, 0.38, true);
    return;
  }
  g.fxs.draw("glow", "under", x, y, 0, 62, 62, color, 0.27 + pulse * 0.13);
  if (id === "medic") {
    // 机库占一节，出动的无人机只是精灵，没有额外碰撞体。
    g.fx.circle(x,y,11).fill({color:0x092032,alpha:0.97}).stroke({width:1.8,color,alpha:0.85});
    g.fx.rect(x-7,y-2,14,4).rect(x-2,y-7,4,14).fill({color});
    const h = run.segs[0];
    if (h.hp <= 0) return;
    const a = t * 2.25 - 1.25;
    const radius = 54 + 3 * Math.sin(3*t);
    const dx = h.x + Math.cos(a) * radius, dy = h.y + Math.sin(a) * radius;
    g.sprites.put("medic" + unit.id, key, dx, dy, 0.24 * Math.sin(a), 32, 1, true);
    g.fxs.draw("glow","under",dx,dy,0,48,48,color,0.25 + 0.12*pulse);
    if (t) {
      for (const sign of [-1,1]) {
        const arc = a - 0.31;
        const r = radius + sign * 8;
        g.fx.moveTo(h.x + Math.cos(arc)*r,h.y + Math.sin(arc)*r)
          .lineTo(h.x + Math.cos(arc-0.24)*r,h.y + Math.sin(arc-0.24)*r).stroke({width:1.8,color,alpha:0.62});
      }
    }
    if (h.hp < h.maxHp || unit.recoil > 0) {
      const k = t ? 0.2 + 0.66 * ((t * 1.5) % 1) : 0.52;
      g.fx.moveTo(dx,dy).lineTo(h.x,h.y).stroke({ color, width: 2 + unit.recoil * 3, alpha: 0.64 });
      g.fxs.draw("star","over",dx+(h.x-dx)*k,dy+(h.y-dy)*k,0,13,13,color,0.95);
    }
    return;
  }
  g.sprites.put("unit" + unit.id, key, x, y, id === "relay" ? unit.ang : 0, 35, 1, true);
  if (id === "relay" || id === "amplifier") {
    for (const j of [i - 1, i + 1]) {
      const target = run.segs[j];
      if (!target?.weaponId || target.paralyzed) continue;
      const gun = airPose(g,target);
      const k = t ? (t * 1.65) % 1 : 0.5;
      const dx = gun.x - x, dy = gun.y - y;
      g.fx.moveTo(x,y).lineTo(gun.x,gun.y).stroke({ width: 3.4, color, alpha: 0.52 });
      g.fxs.draw("star","over",x+k*dx,y+k*dy,0,11,11,color,0.97);
      g.fx.circle(gun.x, gun.y, gun.radius + 3 + pulse*2).stroke({ color, width: 1.8, alpha: 0.45 + 0.35*pulse });
    }
  } else if (id === "field") {
    const radius = fieldRadius(unit);
    g.fx.circle(x,y,radius).fill({color,alpha:0.025}).stroke({color,width:1.4,alpha:0.25});
    const k = (t*0.54) % 1;
    if (t) g.fx.circle(x,y,20+(radius-20)*k).stroke({color,width:1.6,alpha:0.26*(1-k)});
    for (const e of g.enemies) {
      if (e.dead || fieldSpeed(unit,e) >= 1) continue;
      const b = e.y + e.r + 3 + pulse * 2;
      g.fx.moveTo(e.x-6,b-3).lineTo(e.x,b).lineTo(e.x+6,b-3).stroke({color,width:2,alpha:0.84});
    }
  } else {
    const dest = id === "aegis" ? run.segs[0] : id === "servo" ? run.segs[run.segs.length-1] : unit;
    const k = t ? (t*1.3)%1 : 0.4;
    const radius = id === "magnet" ? 44-26*k : dest.radius+4+pulse*3;
    for (let i=0; i<3; i++) {
      const a = t*1.8 + i*Math.PI*2/3;
      g.fx.moveTo(dest.x+radius*Math.cos(a),dest.y+radius*Math.sin(a))
        .arc(dest.x,dest.y,radius,a,a+1.15).stroke({color,width:2.6,alpha:0.8});
    }
    if (unit !== dest) g.fxs.draw("star","over",x+k*(dest.x-x),y+k*(dest.y-y),0,11,11,color,0.9);
  }
}
