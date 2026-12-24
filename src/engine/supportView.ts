import { Texture } from "pixi.js";
import { FIELD_RADIUS, SUPPORT, type SupportId } from "../gameplay/support";
import type { Game, Seg } from "./Game";

const icons = new Map<SupportId, HTMLCanvasElement>();

/** 商店和实装共用同一套机甲零件。图案保持朝上，便于在盘踞时识别。 */
export function supportArt(id: SupportId): HTMLCanvasElement {
  const cached = icons.get(id);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const p = canvas.getContext("2d")!;
  p.translate(64, 64);
  p.scale(2, 2);
  const ink = "#03101c", plate = "#455775", light = "#e7f5ff", accent = SUPPORT[id].color;
  const disk = (x: number, y: number, r: number, fill: string, stroke = ink, line = 2) => {
    p.beginPath(); p.arc(x, y, r, 0, Math.PI * 2);
    p.fillStyle = fill; p.fill(); p.lineWidth = line; p.strokeStyle = stroke; p.stroke();
  };
  const shell = (xy: number[], fill: string, line = 2) => {
    p.beginPath();
    for (let i = 0; i < xy.length; i += 2) p.lineTo(xy[i], xy[i+1]);
    p.closePath(); p.fillStyle = fill; p.fill();
    if (line) { p.strokeStyle = ink; p.lineWidth = line; p.stroke(); }
  };
  if (id === "medic") {
    for (const side of [-1, 1]) {
      p.save(); p.scale(side, 1);
      shell([6,-9,20,-18,24,-16,24,16,20,18,6,9], plate);
      for (const y of [-14,14]) {
        disk(21,y,9,plate); disk(21,y,6,ink,accent,2);
        disk(21,y,2,light,accent,1);
      }
      p.restore();
    }
    shell([-14,-10,-9,-17,9,-17,14,-10,14,9,6,19,-6,19,-14,9],light);
    shell([-12,-7,12,-7,12,7,6,14,-6,14,-12,7],ink,0);
    p.fillStyle = accent; p.fillRect(-3,-8,6,18); p.fillRect(-9,-2,18,6);
  } else if (id === "relay") {
    for (let i = 0; i < 2; i++, p.rotate(Math.PI)) {
      shell([-14,-18,10,-18,18,-11,16,-4,-16,-4,-18,-10],plate);
      shell([-11,-16,8,-16,12,-12,-13,-12],light,0);
      shell([10,-9,18,-9,30,0,18,9,10,9,20,0],accent);
    }
    disk(0,0,14,ink,light,2);
    shell([2,-12,-9,2,-2,2,-4,12,9,-3,2,-3,6,-12],accent,0);
  } else {
    disk(0,0,19,plate);
    for (let i = 0; i < 3; i++, p.rotate(2*Math.PI/3)) {
      shell([-14,-12,-17,-21,-7,-28,7,-28,17,-21,14,-12,0,-18],light);
      shell([-13,-18,-5,-25,6,-25,13,-18,0,-21],accent,0);
    }
    disk(0,0,13,ink,accent,3); disk(0,0,8,accent); disk(-2,-2,3,light,light,1);
  }
  icons.set(id, canvas);
  return canvas;
}

export function drawSupport(g: Game, unit: Seg, i: number): void {
  const id = unit.support!;
  const run = g.run!;
  const key = "support/" + id;
  if (!g.registry.textures.has(key)) g.registry.textures.set(key, Texture.from(supportArt(id)));
  const t = g.settings.reduceMotion ? 0 : run.runT;
  const color = parseInt(SUPPORT[id].color.slice(1), 16);
  const { x, y } = unit;
  const pulse = 0.5 + 0.5 * Math.sin(4 * t);
  g.sprites.put("unit" + unit.id, key, x, y, 0, 34, 1, true);
  g.fxs.draw("glow", "under", x, y, 0, 68, 68, color, 0.41);
  if (id === "relay") {
    for (const j of [i - 1, i + 1]) {
      const gun = run.segs[j];
      if (!gun?.weaponId) continue;
      g.fx.moveTo(x,y).lineTo(gun.x,gun.y).stroke({ width: 5, color, alpha: 0.84 });
      const k = t ? (t * 1.5) % 1 : 0.5;
      g.fxs.draw("star","over",x + k * (gun.x - x),y + k * (gun.y - y),0,10,10,color,0.9);
      g.fx.circle(gun.x, gun.y, gun.radius + 4).stroke({ color, width: 2, alpha: 0.72 });
    }
  } else if (id === "field") {
    g.fx.circle(x,y,FIELD_RADIUS).fill({color,alpha:0.035}).stroke({color,width:1.5,alpha:0.28});
    if (t) g.fx.circle(x,y,FIELD_RADIUS * ((t * 0.48) % 1)).stroke({color,width:1.2,alpha:0.19});
  } else {
    const h = run.segs[0];
    if (h.hp >= h.maxHp || h.hp <= 0) return;
    const a = h.ang - 1.8 + 0.23 * Math.sin(t * 2);
    const dx = h.x + Math.cos(a) * 43, dy = h.y + Math.sin(a) * 43;
    g.sprites.put("medic" + unit.id, key, dx, dy, a + 1.5, 25, 1, true);
    g.fx.moveTo(dx,dy).lineTo(h.x,h.y).stroke({ color, width: 2.8, alpha: 0.8 });
    g.fxs.draw("glow","over",dx,dy,0,44,44,color,0.28 + 0.2 * pulse);
  }
}
