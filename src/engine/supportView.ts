import { Texture } from "pixi.js";
import { fieldSpeed, fieldRadius, repairTargets, SUPPORT, type SupportId } from "../gameplay/support";
import { supportArt } from "../ui/supportArt";
import type { Game, Seg } from "./Game";

export { supportArt };

export const supportSize = 40;
const bodyModel = (id: SupportId) => id === "medic" ? "dock" : id;
export const supportKey = (id: SupportId) => "support/" + bodyModel(id);

function register(g: Game, id: SupportId | "dock") {
  const key = "support/" + id;
  if (!g.registry.textures.has(key)) {
    const image = supportArt(id);
    g.registry.images.set(key, image); // 受击闪白也要沿用装置的轮廓。
    const texture = Texture.from(image);
    texture.source.autoGenerateMipmaps = true;
    g.registry.textures.set(key, texture);
  }
  return key;
}

// 短暂保留本次命中位置，避免刚好补满就把修复光束画到另一节。
const repaired = new WeakMap<Seg, Seg[]>();
export function showRepairs(g: Game, unit: Seg, targets: Seg[]) {
  unit.recoil = 0.44;
  repaired.set(unit, targets);
  for (const s of targets) g.fxs.ring(s.x, s.y, 0x66ffb4, 14, 35, 0.3);
}

export function drawSupport(g: Game, unit: Seg, i: number): void {
  const id = unit.support!;
  const run = g.run!;
  const key = register(g, bodyModel(id));
  const t = g.settings.reduceMotion ? 0 : run.runT;
  const color = parseInt(SUPPORT[id].color.slice(1), 16);
  const { x, y } = unit;
  const pulse = 0.5 + 0.5 * Math.sin(4 * t);
  g.sprites.put("unit" + unit.id, key, x, y, 0, supportSize, unit.paralyzed ? 0.38 : 1, true);
  if (unit.paralyzed) return;
  g.fxs.draw("glow", "under", x, y, 0, 62, 62, color, 0.27 + pulse * 0.13);
  if (id === "relay" || id === "amplifier") {
    for (const j of [i - 1, i + 1]) {
      // 金色箭头表示加速，红晶脉冲表示增伤。均只流向有增益的相邻武器。
      const gun = run.segs[j];
      if (!gun?.weaponId || gun.paralyzed) continue;
      const fast = id === "relay";
      const k = t ? (t * (fast ? 2 : 1.25)) % 1 : 0.5;
      const dx = gun.x - x, dy = gun.y - y;
      const dist = Math.hypot(dx,dy);
      if (dist < 28) continue;
      const ux = dx / dist, uy = dy / dist;
      const px = x + ux * (15 + (dist-28)*k), py = y + uy * (15 + (dist-28)*k);
      g.fx.moveTo(x+ux*13,y+uy*13).lineTo(gun.x-ux*13,gun.y-uy*13).stroke({ width: 3, color, alpha: 0.5 });
      if (fast) {
        g.fx.moveTo(px-uy*4,py+ux*4).lineTo(px+ux*4,py+uy*4).lineTo(px+uy*4,py-ux*4).stroke({color,width:2.4});
      } else {
        g.fx.moveTo(px,py-5).lineTo(px+5,py).lineTo(px,py+5).lineTo(px-5,py).closePath().fill({color});
        g.fx.circle(px,py,2).fill({color:0xfffadc});
        g.fxs.draw("glow","under",gun.x,gun.y,0,58,58,color,0.6*k);
      }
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
  } else if (id === "aegis") {
    // 只给正在回充的护盾画进度流光，避免满盾时用常驻光圈遮住蛇头。
    for (const s of run.segs) {
      if (!s.shieldMax || s.paralyzed || s.shieldDelay || (s.shield ?? 0) >= s.shieldMax) continue;
      const a = (s.shield ?? 0) / s.shieldMax * 2 * Math.PI - Math.PI / 2;
      g.strokeArc(g.fx,s.x,s.y,s.radius+4,a-0.52,a,{color:0xe2f9ff,width:2.4,alpha:0.55+0.4*pulse});
      g.fxs.draw("glow","under",s.x,s.y,0,57,57,color,0.16+0.18*pulse);
    }
  } else if (id === "magnet") {
    // 三束碎屑由外向磁极汇入。
    for (let j=0; j<3; j++) {
      const a = -Math.PI/2 + j*2*Math.PI/3;
      const k = t ? (t*1.25+j/3)%1 : 0.5;
      const r = 39-23*k;
      const dx = Math.cos(a), dy = Math.sin(a);
      g.fx.moveTo(x+(r+6)*dx,y+(r+6)*dy).lineTo(x+r*dx,y+r*dy).stroke({color,width:1.4,alpha:k});
      g.fx.circle(x+r*dx,y+r*dy,1.7).fill({color,alpha:Math.sin(k*Math.PI)});
    }
  } else if (id === "servo") {
    const tail = run.segs[run.segs.length-1];
    for (const sign of [-1,1]) {
      const a = tail.ang + sign * (1.2 + 0.35 * pulse);
      g.strokeArc(g.fx,tail.x,tail.y,tail.radius+5,a-0.36,a+0.36,{color,width:2.6,alpha:0.85});
    }
  }
}

/** 维修机库仍在实体层。离架的无人机、旋翼和修复光束跟随离架武器的显示设置。 */
export function drawRepairDrones(g:Game, unit:Seg):void {
  const run = g.run!;
  const t = g.settings.reduceMotion ? 0 : run.runT;
  const color = 0x66ffb4;
  const pulse = 0.5 + 0.5 * Math.sin(4*t);
  // 机库占一节，出动的无人机只是精灵，没有额外碰撞体。
  const h = run.segs[0];
  if (h.hp <= 0) return;
  const recent = unit.recoil > 0 ? repaired.get(unit) : undefined;
  const targets = recent?.every(s => run.segs.includes(s)) ? recent : repairTargets(run.segs, unit.medicTwin);
  const drone = register(g, "medic");
  for (let j = 0; j < (unit.medicTwin ? 2 : 1); j++) {
    const target = targets[j];
    const anchor = target ?? h;
    const a = t * 2.25 - 1.25 + j * Math.PI;
    const radius = 54 + 3 * Math.sin(3*t);
    const dx = anchor.x + Math.cos(a) * radius, dy = anchor.y + Math.sin(a) * radius;
    const tilt = 0.24 * Math.sin(a);
    g.sprites.put("medic" + unit.id + (j ? "-2" : ""), drone, dx, dy, tilt, 34, 1, true);
    g.fxs.draw("glow","under",dx,dy,0,48,48,color,0.25 + 0.12*pulse);
    if (t) {
      for (const sign of [-1,1]) {
        const rotor = sign * 9.3;
        const spin = t * 17 * sign;
        g.strokeArc(g.fx, dx + rotor * Math.cos(tilt), dy + rotor * Math.sin(tilt) - 0.8, 5, spin, spin + 2.2,
          {color:0xceffef, width:1.3, alpha:0.9});
      }
    }
    if (target) {
      const k = t ? 0.2 + 0.55 * ((t * 1.5) % 1) : 0.52;
      const px = dx+(target.x-dx)*k, py = dy+(target.y-dy)*k;
      g.fx.moveTo(dx,dy).lineTo(target.x,target.y).stroke({ color, width: 2 + unit.recoil * 3, alpha: 0.52 });
      g.fx.rect(px-5,py-1.5,10,3).rect(px-1.5,py-5,3,10).fill({color:0xbdffe3});
    }
  }
}
