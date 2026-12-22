import { SNAKES, type SnakeId } from "../config/snakes";
import { WEAPONS, type WeaponId } from "../config/weapons";

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  return [c, ctx];
}

function outline(ctx: CanvasRenderingContext2D, color = "#0a1020"): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.stroke();
}

function plate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, cut = 8): void {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  outline(ctx);
  ctx.fillStyle = "rgba(210,240,255,0.28)";
  ctx.fillRect(x + 4, y + 3, w * 0.42, 3);
}

function core(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHead(id: SnakeId): HTMLCanvasElement {
  const def = SNAKES[id];
  const [c, ctx] = canvas(128, 128);
  ctx.translate(64, 64);
  ctx.rotate(-0.18);
  plate(ctx, -46, -28, 92, 56, shade(def.color, 0.35), 12);
  plate(ctx, -28, -18, 58, 36, shade(def.color, 0.55), 8);
  ctx.beginPath();
  ctx.moveTo(28, -16);
  ctx.lineTo(58, 0);
  ctx.lineTo(28, 16);
  ctx.closePath();
  ctx.fillStyle = shade(def.color, 0.7);
  ctx.fill();
  outline(ctx);
  core(ctx, -6, 0, 12, def.color);
  ctx.fillStyle = "#e8fbff";
  ctx.beginPath();
  ctx.ellipse(18, -10, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(18, 10, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#081018";
  ctx.beginPath();
  ctx.arc(20, -10, 2.2, 0, Math.PI * 2);
  ctx.arc(20, 10, 2.2, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export function drawHull(kind: "normal" | "heavy" | "weapon" | "ultimate"): HTMLCanvasElement {
  const [c, ctx] = canvas(96, 96);
  const pal = {
    normal: ["#3a4a62", "#6d86a8"],
    heavy: ["#4a3a28", "#c4a46a"],
    weapon: ["#243848", "#4fd0c8"],
    ultimate: ["#3a2a18", "#ffd24a"],
  }[kind];
  ctx.translate(48, 48);
  const s = kind === "ultimate" ? 1.12 : kind === "heavy" ? 1.06 : 1;
  ctx.scale(s, s);
  plate(ctx, -34, -22, 68, 44, pal[0], 10);
  plate(ctx, -22, -14, 44, 28, pal[1], 7);
  core(ctx, 0, 0, kind === "normal" ? 6 : 9, pal[1]);
  if (kind === "heavy") {
    ctx.strokeStyle = "#ffe7a8";
    ctx.lineWidth = 2;
    ctx.strokeRect(-30, -18, 60, 36);
  }
  return c;
}

export function drawOverlay(kind: "damage" | "paralyzed"): HTMLCanvasElement {
  const [c, ctx] = canvas(96, 96);
  ctx.translate(48, 48);
  if (kind === "damage") {
    ctx.strokeStyle = "rgba(20,10,16,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.lineTo(-4, 2);
    ctx.lineTo(-12, 14);
    ctx.moveTo(8, -14);
    ctx.lineTo(16, 4);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,120,40,0.55)";
    ctx.fillRect(10, -6, 3, 3);
  } else {
    ctx.fillStyle = "rgba(8,8,12,0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(180,180,190,0.7)";
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.quadraticCurveTo(-2, -8, 6, -16);
    ctx.stroke();
  }
  return c;
}

export function drawTurret(id: WeaponId): HTMLCanvasElement {
  const def = WEAPONS[id];
  const [c, ctx] = canvas(96, 96);
  ctx.translate(48, 48);
  ctx.fillStyle = "#1a2433";
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  outline(ctx);
  plate(ctx, -8, -8, 18, 16, shade(def.color, 0.4), 4);
  const barrels = def.evo ? 2 : id === "shotgun" || id === "dragon" ? 2 : 1;
  for (let i = 0; i < barrels; i++) {
    const oy = barrels === 1 ? 0 : i === 0 ? -5 : 5;
    ctx.fillStyle = shade(def.color, 0.75);
    ctx.fillRect(8, oy - 3, def.evo ? 34 : 28, 6);
    ctx.strokeStyle = "#0a1020";
    ctx.lineWidth = 2;
    ctx.strokeRect(8, oy - 3, def.evo ? 34 : 28, 6);
    ctx.fillStyle = "#f4ffff";
    ctx.fillRect(def.evo ? 38 : 32, oy - 2, 4, 4);
  }
  core(ctx, 0, 0, 6, def.color);
  return c;
}

export function drawBoss(kind: number): HTMLCanvasElement {
  const colors = ["#ff3d8a", "#ff7a22", "#9b6bff", "#2dffd2", "#ff4d9a"];
  const [c, ctx] = canvas(192, 192);
  ctx.translate(96, 96);
  const col = colors[kind] || colors[0];
  if (kind === 4) {
    ctx.fillStyle = shade(col, 0.4);
    ctx.beginPath();
    ctx.ellipse(0, 0, 70, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx);
    ctx.fillStyle = "#f4ffff";
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    core(ctx, 8, 0, 16, col);
    return c;
  }
  plate(ctx, -70, -48, 140, 96, shade(col, 0.32), 18);
  plate(ctx, -42, -28, 84, 56, shade(col, 0.55), 12);
  core(ctx, 0, 0, 18, col);
  if (kind === 3) {
    for (let i = 0; i < 4; i++) plate(ctx, -78 + i * 8, 28, 28, 16, shade(col, 0.45), 4);
  }
  return c;
}

export function drawCutin(id: SnakeId): HTMLCanvasElement {
  const def = SNAKES[id];
  const [c, ctx] = canvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, "#07060d");
  g.addColorStop(1, shade(def.color, 0.25));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.save();
  ctx.translate(150, 128);
  ctx.rotate(-0.2);
  ctx.scale(1.6, 1.6);
  const head = drawHead(id);
  ctx.drawImage(head, -64, -64);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 18; i++) {
    const y = 20 + i * 12;
    ctx.beginPath();
    ctx.moveTo(240, y);
    ctx.lineTo(500, y - 18);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText(def.name, 250, 120);
  ctx.font = "20px sans-serif";
  ctx.fillStyle = def.color;
  ctx.fillText(def.ultName, 250, 156);
  return c;
}

function shade(hex: string, t: number): string {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  const m = (v: number) => Math.round(v * t + 18 * (1 - t));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
