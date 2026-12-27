import { ALTAR, altarPerk, blessingText, type AltarResult } from "../gameplay/altar";
import { repairAll } from "../gameplay/heal";
import { ULT_CHARGE } from "../config/ultCharge";
import type { Game } from "./Game";

type Point = { x: number; y: number };
const gold = 0xffcf54;
const turn = Math.PI * 2;
const colors = { blessing: gold, restore: 0x58ffac, curse: 0xff507c } as const;

export function resolveAltar(g: Game): AltarResult {
  const r = g.run!, start = r.runT, roll = g.runRng();
  if (roll < ALTAR.blessing) {
    const id = altarPerk(r.perks, r.segs.length - 1 < g.bodySlots(), g.save.meta("luck"), r.wave, g.runRng);
    if (id) {
      const result = blessingText(id, r.perks);
      g.addPerk(id);
      return { kind: "blessing", ...result, start };
    }
  }
  if (roll < ALTAR.blessing + ALTAR.restore) {
    const before = r.ult;
    repairAll(r.segs);
    r.ult = Math.min(100, before + ULT_CHARGE.altar);
    const energy = before === 100 ? "大招已满" : "大招 +" + Number((r.ult - before).toFixed(1)) + "%";
    return { kind: "restore", title: "祭坛治愈 · 即时", detail: `全身修满 · ${energy} · 不回盾`, start };
  }
  let count = 0, elite = 0;
  for (let i = 0; i < ALTAR.foes; i++) {
    const e = g.spawnEnemy(g.rollEnemy(r.wave), true);
    if (!e) continue;
    count++;
    if (e.elite) elite++;
  }
  const detail = count ? `增援 ${count} 名敌人 · 精英 ${elite} 名` : "敌群已满 · 未出现增援";
  return { kind: "curse", title: "祭坛诅咒 · 即时", detail, start };
}

/** 场上只保留一个简短预告，靠近或刚出现时展示三种结果。 */
export function altarHud(g: Game, result?: AltarResult) {
  const r = g.run!;
  if (g.pocket) return "";
  if (result && r.runT - result.start < 4) {
    const lines = (text: string) => text.replaceAll(" · ", '<span class="altar-divider"> · </span>');
    return `<div role="status" class="altar-note ${result.kind}"><b>${lines(result.title)}</b><span>${lines(result.detail)}</span></div>`;
  }
  const a = g.altars[0];
  if (!a || a.life <= 0) return "";
  const {x,y} = r.segs[0], dx = a.x - x, dy = a.y - y;
  const axis = Math.round(4 * Math.atan2(dy, dx) / Math.PI);
  const arrow = ["→","↘","↓","↙","←","↖","↑","↗"][(axis+8)%8];
  const seconds = Math.ceil(Math.max(0, Math.min(a.life, g.waveDur - g.waveT)));
  const preview = a.life > ALTAR.life - 5 || Math.hypot(dx,dy) < 370;
  const curse = 1 - ALTAR.blessing - ALTAR.restore;
  const warning = preview ? `<span>靠近随机触发</span><div class="altar-odds"><span>${ALTAR.blessing*100}% 祝福</span><span>${ALTAR.restore*100}% 修复充能</span><span>${curse*100}% 诅咒增敌</span></div>` : "";
  return `<div class="altar-note pending"><b>神秘祭坛 ${arrow} ${seconds}秒</b>${warning}</div>`;
}

export function drawAltar(g: Game, a: Point & { life: number }) {
  const { x,y } = a;
  const pen = g.fx, t = g.settings.reduceMotion ? 0 : g.run!.runT;
  const r = ALTAR.radius, cy = y - 3 - Math.sin(t * 3.1) * 3;
  const left = Math.max(0, Math.min(a.life, g.waveDur - g.waveT));
  const edge = left < 6 ? 0xff8e43 : gold;
  g.fxs.draw("glow", "under", x, y, 0, 132, 132, gold, .74 + Math.sin(t * 4) * .13);
  pen.circle(x,y,r).fill({color:0x15152a, alpha:.94}).stroke({color:0x643f23, width:4});
  if (left > 0) g.strokeArc(pen,x,y,r,-Math.PI/2,turn*left/ALTAR.life-Math.PI/2,{width:3,color:edge,alpha:1});
  for (let i = 0; i < 4; i++) {
    const theta = i * turn / 4 + t * .8;
    g.strokeArc(pen,x,y,r-6,theta,theta+.78,{width:2,color:gold,alpha:.82});
    const sx = x+Math.cos(theta)*(r+4), sy = y+Math.sin(theta)*(r+4);
    g.fxs.draw("star", "over", sx, sy, theta, 13, 13, 0xffe195);
  }
  // 两侧金色祭柱托起悬浮的四芒星，与特性站的紫晶和补给站的绿圈区分。
  for (const d of [-1,1]) {
    pen.moveTo(x+5*d,y+12).lineTo(x+16*d,y+5).lineTo(x+20*d,y-11)
      .lineTo(x+23*d,y+9).lineTo(x+9*d,y+18).closePath().fill({color:0xfda729}).stroke({width:1.5,color:0xffeb8f});
  }
  pen.moveTo(x-13,y+20).lineTo(x+13,y+20).stroke({color:gold,width:3});
  pen.moveTo(x,cy-20).lineTo(x+5,cy-5).lineTo(x+16,cy).lineTo(x+5,cy+4)
    .lineTo(x,cy+15).lineTo(x-5,cy+4).lineTo(x-16,cy).lineTo(x-5,cy-5)
    .closePath().fill({color:0xffed98}).stroke({width:2,color:0xff9b32});
  g.fxs.draw("core", "over", x, cy, 0, 18, 20, 0xfffcc6);
}

export function markAltar(ctx: CanvasRenderingContext2D, p: Point, kx: number, ky: number) {
  const x = Math.round(p.x * kx), y = Math.round(p.y * ky);
  ctx.save();
  ctx.translate(x,y);
  ctx.beginPath();
  for (let i=0; i<8; i++) {
    const a=i*turn/8, r=i%2===0 ? 8 : 3.5;
    ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
  }
  ctx.closePath();
  ctx.strokeStyle = "#1a0c22";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffcf54";
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillRect(-1.5,-1.5,3,3);
  ctx.restore();
}

/** 反馈只在祭坛原位置短暂绽放，不追着机头移动，也不影响敌方预警。 */
export function altarBurst(g: Game, p: Point, result: AltarResult) {
  const {x, y} = p, color = colors[result.kind];
  if (g.settings.reduceMotion) {
    g.fxs.ring(x, y, color, 39, 39, .45);
    return;
  }
  g.fxs.ring(x, y, color, 22, 86, .54, .89);
  for (let i=0;i<8;i++) {
    const a = i * turn / 8;
    const dx = Math.cos(a), dy = Math.sin(a);
    const at = { color, life: .7, vx: dx*48, vy: dy*48-20, w0: 19, w1: 6 };
    const px=x+dx*36, py=y+dy*36;
    if (result.kind==="restore") {
      for (const rot of [0, Math.PI/2]) g.fxs.emit("core", "over", px,py, {...at, rot, w0:23, h0:6, h1:3});
    } else if (result.kind==="curse") {
      g.fxs.emit("shard", "over", px, py, {...at, rot:a, h0:8, w0:32});
    } else {
      g.fxs.emit("star", "over", px, py, {...at, vr:1.5, w0:26});
    }
  }
}
