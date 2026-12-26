import { TRAIT_RADIUS } from "../gameplay/traitStation";
import type { Game } from "./Game";

type Point = { x: number; y: number };

/** 小地图、场内核心和手机引导都用同一枚紫晶标识。 */
export function drawTraitPad(g: Game, {x,y}: Point) {
  if (Math.abs(x - g.cam.x)*g.zoom > g.viewW/2 + TRAIT_RADIUS*g.zoom ||
      Math.abs(y - g.cam.y)*g.zoom > g.viewH/2 + TRAIT_RADIUS*g.zoom) return;
  const pen = g.fx;
  const t = g.settings.reduceMotion ? 0 : g.time;
  const violet = 0xcd96ff;
  pen.circle(x, y, TRAIT_RADIUS).fill({color: 0x811eee, alpha:.15}).stroke({width: 2, color: violet, alpha:.74});
  for (let i=0; i<4; i++) {
    const a = i * Math.PI / 2 + t * .56;
    g.strokeArc(pen,x,y,TRAIT_RADIUS-6,a,a+1.03,{width: 4,color: violet,alpha:.93});
    g.strokeArc(pen,x,y,TRAIT_RADIUS-13,-a,-a+.19,{width: 3,color: 0xffffff,alpha:.92});
  }
  pen.moveTo(x-37,y-17).lineTo(x-17,y-37).lineTo(x+17,y-37).lineTo(x+37,y-17)
    .lineTo(x+37,y+17).lineTo(x+17,y+37).lineTo(x-17,y+37).lineTo(x-37,y+17)
    .closePath().fill({color:0x141024,alpha:.96}).stroke({width:3,color:0x9d71e8});
  const cy = y - 3 * Math.sin(t*2.6);
  pen.moveTo(x,cy-27).lineTo(x+18,cy).lineTo(x,cy+27).lineTo(x-18,cy)
    .closePath().fill({color:0x8035e8}).stroke({width:2,color:0xf4e9ff});
  pen.moveTo(x,cy-27).lineTo(x+18,cy).lineTo(x,cy+6).closePath().fill({color:violet});
  pen.moveTo(x,cy-27).lineTo(x,cy+6).lineTo(x-18,cy).closePath().fill({color:0xfaffff});
  pen.moveTo(x,cy+27).lineTo(x,cy+6).lineTo(x-18,cy).closePath().fill({color:0xa662ff});
}

export function markTraitPad(ctx: CanvasRenderingContext2D, pad: Point, kx: number, ky: number) {
  ctx.save();
  ctx.translate(Math.round(pad.x*kx), Math.round(pad.y*ky));
  ctx.rotate(Math.PI/4);
  ctx.fillStyle = "#211033";
  ctx.fillRect(-6,-6,12,12);
  ctx.fillStyle = "#d599ff";
  ctx.fillRect(-5,-5,10,10);
  ctx.fillStyle = "#fff";
  ctx.fillRect(-2,-2,4,4);
  ctx.restore();
}

export function traitSignal(head: Point, pad: Point, count: number, ready = true) {
  if (!ready) return `<div class="trait-signal banked"><span>◆ 特性点 ×${count}</span> 已存，可稍后使用</div>`;
  const axis = Math.round(4 * Math.atan2(pad.y-head.y,pad.x-head.x) / Math.PI);
  const arrow = ["→","↘","↓","↙","←","↖","↑","↗"][(axis+8)%8];
  return `<div class="trait-signal"><span>◆ 特性点 ×${count}</span> 特性站 ${arrow}</div>`;
}
