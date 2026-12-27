import { drawOrbitBlade } from "./orbitBlade";
import { SNAKES, type SnakeId } from "../config/snakes";
import { drawAircraft } from "./aircraft";
import { isAirborne, WEAPONS, type WeaponId } from "../config/weapons";
import {
  canvas,
  core,
  glowBar,
  highlight,
  metal,
  plate,
  poly,
  rgba,
  rivet,
  shade,
  strokeCel,
  vent,
  visor,
} from "./drawUtil";

export function drawHead(id: SnakeId): HTMLCanvasElement {
  const [c, ctx] = canvas(128, 128);
  ctx.translate(64, 64);
  if (id === "neon") drawNeonHead(ctx);
  else if (id === "ember") drawEmberHead(ctx);
  else if (id === "volt") drawVoltHead(ctx);
  else if (id === "frost") drawFrostHead(ctx);
  else drawMidasHead(ctx);
  return c;
}

function drawNeonHead(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-50, -10, -38, -26, -8, -30, 18, -22, 8, -8, -28, -6], metal(ctx, -40, -30, 10, 10, "#1a3a48", "#3aa8b8", "#d8ffff"), "#061018", 3);
  poly(ctx, [-50, 10, -38, 26, -8, 30, 18, 22, 8, 8, -28, 6], metal(ctx, -40, 8, 10, 30, "#163848", "#2f8ea0", "#b8f4ff"), "#061018", 3);
  poly(ctx, [-46, -18, -54, -8, -58, 0, -54, 8, -46, 18, -36, 10, -36, -10], metal(ctx, -58, -16, -36, 16, "#123040", "#2a90a8", "#9ef6ff"), "#061018", 2.8);
  ctx.fillStyle = "#3dffd0";
  ctx.beginPath();
  ctx.ellipse(-54, 0, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  strokeCel(ctx, "#061018", 2);
  core(ctx, -54, 0, 7, "#9ffff0");
  poly(ctx, [-28, -22, 22, -20, 48, -10, 58, 0, 48, 10, 22, 20, -28, 22, -36, 0], metal(ctx, -20, -22, 40, 22, "#1c4a58", "#4ec8d4", "#f2ffff"), "#061018", 3.4);
  poly(ctx, [22, -12, 62, -4, 70, 0, 62, 4, 22, 12, 28, 0], metal(ctx, 24, -10, 68, 10, "#2a6a78", "#7ee8f0", "#ffffff"), "#061018", 2.8);
  poly(ctx, [-8, 16, 28, 18, 40, 12, 18, 24, -10, 22], shade("#1a4050", 0.7), "#061018", 2.4);
  highlight(ctx, -18, -16, 36, 3.4, 0.5);
  visor(ctx, 16, -8, 28, 7, "#3dffd0", -0.22);
  visor(ctx, 16, 8, 28, 7, "#7affea", 0.22);
  vent(ctx, -22, -8, 4, 14, 4, "#0a2030");
  rivet(ctx, -8, -14);
  rivet(ctx, -8, 14);
  core(ctx, -6, 0, 9, "#3dffd0");
}

function drawEmberHead(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-52, -8, -40, -32, 6, -36, 28, -24, 16, -10, -24, -8], metal(ctx, -36, -34, 20, 8, "#3a1408", "#b43a12", "#ffb060"), "#140806", 3.4);
  poly(ctx, [-52, 8, -40, 32, 6, 36, 28, 24, 16, 10, -24, 8], metal(ctx, -36, 8, 20, 34, "#2c1008", "#9a2e10", "#ff8a3a"), "#140806", 3.4);
  poly(ctx, [-30, -24, 24, -22, 40, -8, 46, 0, 40, 8, 24, 22, -30, 24, -40, 0], metal(ctx, -20, -24, 36, 24, "#4a1808", "#d44818", "#ffd0a0"), "#140806", 3.6);
  poly(ctx, [18, -16, 52, -18, 64, -8, 58, -2, 36, -4], "#ff6a1a", "#140806", 2.6);
  poly(ctx, [18, 16, 52, 18, 64, 8, 58, 2, 36, 4], "#ff8a2a", "#140806", 2.6);
  poly(ctx, [28, -8, 62, -6, 70, 0, 62, 6, 28, 8], metal(ctx, 30, -8, 68, 8, "#6a2010", "#ff7a22", "#ffe0b0"), "#140806", 2.8);
  ctx.strokeStyle = "#ffcc66";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -10);
  ctx.lineTo(-6, -2);
  ctx.lineTo(-14, 8);
  ctx.moveTo(4, -14);
  ctx.lineTo(12, -2);
  ctx.lineTo(6, 10);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,90,20,0.85)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  highlight(ctx, -16, -18, 28, 3.2, 0.38);
  visor(ctx, 10, 0, 34, 10, "#ffb347", -0.04);
  vent(ctx, -28, -6, 5, 12, 3.4, "#2a1008");
  rivet(ctx, -20, -18);
  rivet(ctx, -20, 18);
  core(ctx, -8, 0, 11, "#ff6a1a");
}

function drawVoltHead(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-18, -28, -8, -52, 6, -34, 2, -22], metal(ctx, -10, -50, 4, -22, "#163050", "#4aa0e8", "#e8fbff"), "#061018", 2.6);
  poly(ctx, [-18, 28, -8, 52, 6, 34, 2, 22], metal(ctx, -10, 22, 4, 50, "#163050", "#4aa0e8", "#e8fbff"), "#061018", 2.6);
  ctx.strokeStyle = "#d8fbff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-4, -36, 7, 0.2, Math.PI * 1.4);
  ctx.arc(-4, 36, 7, -1.4, Math.PI * 0.2);
  ctx.stroke();
  poly(ctx, [-48, -6, -30, -24, 10, -26, 30, -16, 18, -6, -22, -4], metal(ctx, -30, -26, 20, 6, "#102848", "#3a88d8", "#d8f4ff"), "#061018", 3);
  poly(ctx, [-48, 6, -30, 24, 10, 26, 30, 16, 18, 6, -22, 4], metal(ctx, -30, 6, 20, 26, "#102848", "#3a88d8", "#d8f4ff"), "#061018", 3);
  poly(ctx, [-26, -18, 26, -16, 46, -8, 58, 0, 46, 8, 26, 16, -26, 18, -36, 0], metal(ctx, -16, -18, 40, 18, "#183860", "#5ab0f0", "#f4ffff"), "#061018", 3.4);
  poly(ctx, [24, -8, 66, -3, 74, 0, 66, 3, 24, 8], metal(ctx, 26, -8, 72, 8, "#2a68a8", "#8ad8ff", "#ffffff"), "#061018", 2.6);
  highlight(ctx, -14, -14, 32, 3, 0.55);
  visor(ctx, 14, 0, 36, 9, "#8af6ff", -0.08);
  ctx.strokeStyle = "#c8fbff";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.lineTo(2, 0);
  ctx.lineTo(-4, 8);
  ctx.stroke();
  rivet(ctx, -16, -12);
  rivet(ctx, -16, 12);
  core(ctx, -10, 0, 9, "#8af6ff");
}

function drawFrostHead(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-8, -22, 4, -48, 14, -24, 6, -16], metal(ctx, 0, -46, 12, -16, "#1a4058", "#7ad0e8", "#f4ffff"), "#061820", 2.4);
  poly(ctx, [-20, -20, -10, -42, 0, -20], metal(ctx, -16, -40, 0, -18, "#163848", "#68c0dc", "#e8fbff"), "#061820", 2.2);
  poly(ctx, [8, -18, 22, -40, 26, -16], metal(ctx, 10, -38, 24, -16, "#163848", "#68c0dc", "#e8fbff"), "#061820", 2.2);
  poly(ctx, [-46, -8, -32, -22, 12, -20, 28, -10, 16, -4, -24, -4], metal(ctx, -28, -22, 18, 4, "#143848", "#4aa8c8", "#d8f8ff"), "#061820", 3);
  poly(ctx, [-46, 8, -32, 22, 12, 20, 28, 10, 16, 4, -24, 4], metal(ctx, -28, 4, 18, 22, "#143848", "#4aa8c8", "#d8f8ff"), "#061820", 3);
  poly(ctx, [-28, -16, 24, -14, 44, -6, 54, 0, 44, 6, 24, 14, -28, 16, -38, 0], metal(ctx, -18, -16, 38, 16, "#1a4860", "#6ec8e0", "#f7ffff"), "#061820", 3.3);
  poly(ctx, [22, -6, 68, -2, 76, 0, 68, 2, 22, 6, 30, 0], "#e8fbff", "#061820", 2.4);
  highlight(ctx, -16, -12, 30, 2.8, 0.6);
  visor(ctx, 12, 0, 32, 8, "#d8fbff", -0.12);
  core(ctx, -8, 0, 10, "#b8f4ff");
  ctx.fillStyle = "rgba(200,240,255,0.28)";
  ctx.beginPath();
  ctx.ellipse(-4, 10, 16, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();
  rivet(ctx, -18, -10);
  rivet(ctx, -18, 10);
}

function drawMidasHead(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-16, -24, -8, -46, 0, -30, 8, -50, 16, -28, 22, -44, 28, -22], metal(ctx, -8, -48, 24, -22, "#3a2a08", "#d4a017", "#ffe9a0"), "#120c04", 2.6);
  poly(ctx, [-50, -8, -34, -26, 8, -28, 26, -16, 14, -6, -26, -4], metal(ctx, -30, -26, 18, 4, "#2a2008", "#b8860b", "#ffe08a"), "#120c04", 3.1);
  poly(ctx, [-50, 8, -34, 26, 8, 28, 26, 16, 14, 6, -26, 4], metal(ctx, -30, 4, 18, 26, "#2a2008", "#b8860b", "#ffe08a"), "#120c04", 3.1);
  poly(ctx, [-28, -20, 26, -18, 44, -8, 52, 0, 44, 8, 26, 18, -28, 20, -38, 0], metal(ctx, -16, -20, 38, 20, "#3a2c0c", "#e0b020", "#fff4c8"), "#120c04", 3.5);
  poly(ctx, [22, -10, 58, -6, 68, 0, 58, 6, 22, 10], metal(ctx, 24, -10, 66, 10, "#6a4a10", "#ffd24a", "#fff8dc"), "#120c04", 2.6);
  ctx.fillStyle = "#ff4d4d";
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.lineTo(10, -28);
  ctx.lineTo(16, -22);
  ctx.closePath();
  ctx.fill();
  highlight(ctx, -14, -14, 30, 3.2, 0.55);
  visor(ctx, 12, 0, 34, 10, "#ffb347", -0.06);
  ctx.fillStyle = "rgba(255,80,60,0.55)";
  ctx.fillRect(4, -2, 18, 3);
  rivet(ctx, -18, -12);
  rivet(ctx, -18, 12);
  core(ctx, -8, 0, 10, "#ffd24a");
}

export function drawHull(kind: "normal" | "heavy" | "weapon" | "ultimate"): HTMLCanvasElement {
  const [c, ctx] = canvas(96, 96);
  ctx.translate(48, 48);
  if (kind === "normal") drawNormalHull(ctx);
  else if (kind === "heavy") drawHeavyHull(ctx);
  else if (kind === "weapon") drawWeaponHull(ctx);
  else drawUltimateHull(ctx);
  return c;
}

function drawNormalHull(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "#121a28";
  ctx.beginPath();
  ctx.roundRect(-38, -8, 14, 16, 3);
  ctx.roundRect(24, -8, 14, 16, 3);
  ctx.fill();
  strokeCel(ctx, "#070b16", 2.2);
  ctx.fillStyle = "#8aa0b8";
  ctx.fillRect(-34, -2, 8, 4);
  ctx.fillRect(26, -2, 8, 4);
  poly(ctx, [-28, -20, 22, -20, 32, -10, 32, 10, 22, 20, -28, 20, -34, 0], metal(ctx, -24, -20, 24, 20, "#1c2838", "#5a7394", "#d8e8f8"), "#070b16", 3);
  poly(ctx, [-16, -12, 16, -12, 22, 0, 16, 12, -16, 12, -20, 0], metal(ctx, -12, -12, 16, 12, "#243448", "#7a94b4", "#f2f8ff"), "#070b16", 2.4);
  glowBar(ctx, -14, -2.5, 28, 5, "#6ec8ff");
  highlight(ctx, -20, -16, 24, 2.8, 0.48);
  rivet(ctx, -18, -12);
  rivet(ctx, 16, -12);
  rivet(ctx, -18, 12);
  rivet(ctx, 16, 12);
  vent(ctx, 6, -8, 3, 12, 3.4, "#121a28");
}

function drawHeavyHull(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-44, -6, -36, -34, -8, -36, -2, -18, -30, -12], metal(ctx, -40, -34, -6, -8, "#3a2a18", "#a88848", "#ffe7a8"), "#120c06", 2.8);
  poly(ctx, [-44, 6, -36, 34, -8, 36, -2, 18, -30, 12], metal(ctx, -40, 8, -6, 34, "#3a2a18", "#a88848", "#ffe7a8"), "#120c06", 2.8);
  poly(ctx, [8, -18, 28, -34, 42, -28, 36, -10], metal(ctx, 10, -32, 40, -10, "#3a2a18", "#c4a46a", "#ffe7a8"), "#120c06", 2.6);
  poly(ctx, [8, 18, 28, 34, 42, 28, 36, 10], metal(ctx, 10, 10, 40, 32, "#3a2a18", "#c4a46a", "#ffe7a8"), "#120c06", 2.6);
  poly(ctx, [-34, -24, 28, -24, 38, -12, 38, 12, 28, 24, -34, 24, -42, 0], metal(ctx, -28, -24, 30, 24, "#3a2c18", "#b89450", "#ffe9b0"), "#120c06", 3.4);
  plate(ctx, -18, -14, 36, 28, metal(ctx, -12, -12, 14, 12, "#4a3820", "#d4b06a", "#fff4d0"), 7, "#120c06", 2.6);
  ctx.fillStyle = "#1a140c";
  ctx.fillRect(-30, -7, 12, 14);
  ctx.fillRect(18, -7, 12, 14);
  ctx.strokeStyle = "#120c06";
  ctx.lineWidth = 2;
  ctx.strokeRect(-30, -7, 12, 14);
  ctx.strokeRect(18, -7, 12, 14);
  glowBar(ctx, -12, -2.5, 24, 5, "#ffd24a");
  highlight(ctx, -24, -18, 28, 3, 0.42);
  rivet(ctx, -26, -16);
  rivet(ctx, 24, -16);
  rivet(ctx, -26, 16);
  rivet(ctx, 24, 16);
}

function drawWeaponHull(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "#121a28";
  ctx.beginPath();
  ctx.roundRect(-40, -8, 14, 16, 3);
  ctx.roundRect(26, -8, 14, 16, 3);
  ctx.fill();
  strokeCel(ctx, "#061018", 2.2);
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -20, -20, 20, 20, "#142430", "#2a6a70", "#9ef0ea");
  ctx.fill();
  strokeCel(ctx, "#061018", 3);
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.strokeStyle = "#4fd0c8";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0.2, Math.PI * 1.6);
  ctx.strokeStyle = "#d8fffb";
  ctx.lineWidth = 2;
  ctx.stroke();
  plate(ctx, -16, -12, 32, 24, metal(ctx, -12, -12, 12, 12, "#1a3038", "#3aa8a4", "#d8fffb"), 6, "#061018", 2.4);
  glowBar(ctx, -10, -2, 20, 4, "#4fd0c8");
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rivet(ctx, Math.cos(a) * 24, Math.sin(a) * 24, 1.6);
  }
  highlight(ctx, -12, -10, 16, 2.4, 0.45);
}

function drawUltimateHull(ctx: CanvasRenderingContext2D): void {
  plate(ctx, -34, -24, 68, 48, metal(ctx, -24, -24, 24, 24, "#3a2a10", "#c9a227", "#fff0b0"), 10, "#120c04", 3.4);
  ctx.strokeStyle = "#3dffd0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, -8);
  ctx.lineTo(28, -8);
  ctx.moveTo(-28, 8);
  ctx.lineTo(28, 8);
  ctx.stroke();
  ctx.strokeStyle = "#ffd24a";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.stroke();
  plate(ctx, -16, -12, 32, 24, metal(ctx, -10, -10, 12, 10, "#4a3810", "#ffd24a", "#fff8dc"), 6, "#120c04", 2.4);
  glowBar(ctx, -10, -2, 20, 4, "#ffe27a");
  highlight(ctx, -22, -18, 24, 3, 0.5);
  rivet(ctx, -26, -16);
  rivet(ctx, 26, -16);
  rivet(ctx, -26, 16);
  rivet(ctx, 26, 16);
}

export function drawOverlay(kind: "damage" | "paralyzed"): HTMLCanvasElement {
  const [c, ctx] = canvas(96, 96);
  ctx.translate(48, 48);
  if (kind === "damage") {
    ctx.strokeStyle = "rgba(12,8,10,0.92)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-22, -12);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-16, 16);
    ctx.moveTo(6, -18);
    ctx.lineTo(18, -2);
    ctx.lineTo(10, 14);
    ctx.moveTo(-4, -8);
    ctx.lineTo(8, 6);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,170,80,0.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,210,90,0.9)";
    ctx.fillRect(12, -8, 3, 3);
    ctx.fillRect(-14, 8, 2.4, 2.4);
    ctx.fillStyle = "rgba(255,80,40,0.55)";
    ctx.beginPath();
    ctx.arc(16, 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(6,8,12,0.58)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff3b4e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(18, 14);
    ctx.moveTo(18, -14);
    ctx.lineTo(-18, 14);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,180,180,0.7)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  return c;
}

export function drawTurret(id: WeaponId): HTMLCanvasElement {
  if (id === "blade") return drawOrbitBlade();
  const def = WEAPONS[id];
  const [c, ctx] = canvas(96, 96);
  ctx.translate(48, 48);
  if (isAirborne(id)) {
    drawAircraft(ctx, id);
    return c;
  }
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -12, -12, 12, 12, "#121820", "#2a3848", "#8aa0b8");
  ctx.fill();
  strokeCel(ctx, "#070b16", 2.8);
  rivet(ctx, -8, -8, 1.5);
  rivet(ctx, 8, 8, 1.5);
  drawTurretBody(ctx, id, def.color, !!def.evo);
  core(ctx, 0, 0, 5.5, def.color);
  return c;
}

function barrel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = metal(ctx, x, y, x + w, y + h, shade(color, 0.35), shade(color, 0.7), "#f4ffff");
  ctx.fillRect(x, y - h / 2, w, h);
  ctx.strokeStyle = "#070b16";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y - h / 2, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + w - 4, y - h / 2 + 1, 3, h - 2);
}

function drawTurretBody(ctx: CanvasRenderingContext2D, id: WeaponId, color: string, evo: boolean): void {
  const long = evo ? 38 : 30;
  switch (id) {
    case "blaster":
      plate(ctx, -6, -8, 16, 16, shade(color, 0.45), 4);
      barrel(ctx, 8, 0, long, 7, color);
      break;
    case "shotgun":
      plate(ctx, -8, -12, 18, 24, shade(color, 0.4), 4);
      barrel(ctx, 8, -6, 26, 8, color);
      barrel(ctx, 8, 6, 26, 8, color);
      ctx.fillStyle = shade(color, 0.8);
      ctx.fillRect(30, -10, 8, 20);
      ctx.strokeStyle = "#070b16";
      ctx.lineWidth = 2;
      ctx.strokeRect(30, -10, 8, 20);
      break;
    case "laser":
      plate(ctx, -8, -7, 18, 14, shade(color, 0.4), 3);
      barrel(ctx, 8, 0, 36, 5, color);
      poly(ctx, [40, -6, 48, 0, 40, 6], "#ffd0e4", "#070b16", 2);
      break;
    case "missile":
      plate(ctx, -10, -14, 20, 28, shade(color, 0.38), 4);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        ctx.fillStyle = "#1a2430";
        ctx.beginPath();
        ctx.arc(4 + c * 8, -8 + r * 16, 3.4, 0, Math.PI * 2);
        ctx.fill();
        strokeCel(ctx, "#070b16", 1.6);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(4 + c * 8, -8 + r * 16, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "tesla":
      ctx.beginPath();
      ctx.arc(6, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = metal(ctx, -4, -12, 16, 12, "#123048", "#3aa0d8", "#e8fbff");
      ctx.fill();
      strokeCel(ctx, "#070b16", 2.4);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(6, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
      core(ctx, 6, 0, 7, color);
      barrel(ctx, 16, 0, 16, 4, color);
      break;
    case "flamer":
      plate(ctx, -10, -10, 18, 20, shade(color, 0.4), 4);
      barrel(ctx, 8, 0, 24, 12, color);
      ctx.fillStyle = "#3a2010";
      ctx.beginPath();
      ctx.ellipse(-14, 8, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      strokeCel(ctx, "#070b16", 2);
      ctx.fillStyle = "#ff6a1a";
      ctx.fillRect(-18, 6, 8, 4);
      break;
    case "frost":
      plate(ctx, -8, -10, 16, 20, shade(color, 0.45), 4);
      poly(ctx, [8, -8, 40, -4, 46, 0, 40, 4, 8, 8], metal(ctx, 10, -8, 44, 8, "#2a6080", "#9ee8ff", "#ffffff"), "#070b16", 2.2);
      break;
    case "mine":
      ctx.beginPath();
      ctx.arc(8, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = shade(color, 0.4);
      ctx.fill();
      strokeCel(ctx, "#070b16", 2.4);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(8, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      barrel(ctx, 18, 0, 14, 5, color);
      break;
    case "sniper":
      plate(ctx, -10, -6, 16, 12, shade(color, 0.5), 3);
      barrel(ctx, 6, 0, 42, 4.5, color);
      ctx.fillStyle = "#d0d8e8";
      ctx.fillRect(18, -8, 10, 4);
      strokeCel(ctx, "#070b16", 1.6);
      break;
    case "boomerang":
      plate(ctx, -6, -10, 14, 20, shade(color, 0.4), 4);
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(16, 0, 12, -0.9, 0.9);
      ctx.stroke();
      ctx.strokeStyle = "#070b16";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    case "poison":
      plate(ctx, -8, -10, 16, 20, shade(color, 0.4), 4);
      ctx.fillStyle = rgba(color, 0.85);
      ctx.beginPath();
      ctx.ellipse(16, 0, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      strokeCel(ctx, "#070b16", 2.2);
      barrel(ctx, 24, 0, 14, 5, color);
      break;
    case "plasma":
      plate(ctx, -8, -10, 16, 20, shade(color, 0.4), 4);
      core(ctx, 18, 0, 12, color);
      barrel(ctx, 26, 0, 12, 6, color);
      break;
    case "shockwave":
      ctx.beginPath();
      ctx.arc(4, 0, 16, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      barrel(ctx, 16, 0, 16, 6, color);
      break;
    case "stormgun":
      plate(ctx, -10, -12, 18, 24, shade(color, 0.4), 4);
      for (let i = 0; i < 4; i++) barrel(ctx, 8, -9 + i * 6, 36, 3.4, color);
      break;
    case "dragon":
      plate(ctx, -10, -12, 20, 24, shade(color, 0.38), 4);
      barrel(ctx, 8, -6, 30, 8, color);
      barrel(ctx, 8, 6, 30, 8, color);
      ctx.fillStyle = "#ffb060";
      ctx.beginPath();
      ctx.moveTo(36, -10);
      ctx.lineTo(46, 0);
      ctx.lineTo(36, 10);
      ctx.fill();
      break;
    case "zero":
      plate(ctx, -8, -12, 18, 24, shade(color, 0.5), 4);
      barrel(ctx, 8, -8, 34, 4, color);
      barrel(ctx, 8, 0, 38, 5, color);
      barrel(ctx, 8, 8, 34, 4, color);
      break;
    case "cluster":
      plate(ctx, -12, -16, 22, 32, shade(color, 0.4), 4);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        ctx.fillStyle = c === 1 && r === 1 ? color : "#243040";
        ctx.beginPath();
        ctx.arc(2 + c * 8, -10 + r * 10, 3.2, 0, Math.PI * 2);
        ctx.fill();
        strokeCel(ctx, "#070b16", 1.4);
      }
      break;
    case "thousand":
      ctx.beginPath();
      ctx.arc(2, 0, 16, 0, Math.PI * 2);
      ctx.fillStyle = shade(color, 0.4);
      ctx.fill();
      strokeCel(ctx, "#070b16", 2.4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        poly(ctx, [2 + Math.cos(a) * 10, Math.sin(a) * 10, 2 + Math.cos(a) * 24, Math.sin(a) * 24, 2 + Math.cos(a + 0.22) * 14, Math.sin(a + 0.22) * 14], "#f0e0ff", "#070b16", 1.5);
      }
      break;
    case "starbreaker":
      plate(ctx, -12, -8, 18, 16, shade(color, 0.55), 3);
      barrel(ctx, 6, 0, 44, 7, color);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, -8);
      ctx.lineTo(46, -8);
      ctx.moveTo(12, 8);
      ctx.lineTo(46, 8);
      ctx.stroke();
      break;
    case "sunwheel":
      plate(ctx,-24,-15,48,30,shade(color,.44),6);
      for (const y of [-17,17]) {
        ctx.save();
        ctx.translate(7,y);
        for (let i=0;i<10;i++) {
          ctx.rotate(Math.PI/5);
          poly(ctx,[4,-14,9,-23,16,-6,13,6],metal(ctx,6,-23,12,0,"#472035","#ff661d","#fff2b0"),"#271121",2);
        }
        core(ctx,0,0,13,"#ff6819");
        core(ctx,0,0,6,"#ffed7b");
        ctx.restore();
      }
      break;
    case "arcrail":
      plate(ctx,-32,-17,46,34,shade(color,.4),6);
      for (const side of [-1,1]) {
        ctx.save(); ctx.scale(1,side);
        poly(ctx,[-30,21,-12,29,13,19,44,15,42,6,-20,8],metal(ctx,0,5,0,23,"#131a45","#355acc","#ddfcff"));
        barrel(ctx,4,11,39,6,"#43dfff");
        for (let i=0;i<3;i++) glowBar(ctx,-19+6*i,11,3,9,"#61f5ff");
        ctx.restore();
      }
      glowBar(ctx,5,-2,34,4,"#8fffff");
      break;
    case "acidrain":
      plate(ctx,-27,-27,44,54,shade(color,.32),9);
      for(const i of [-1,1,0]){
        const y=i*19, end=i?23:36;
        barrel(ctx,-8,y,end+8,16,"#7dd354");
        plate(ctx,end-3,y-9,9,18,"#19291e",3);
        core(ctx,end+1,y,6,"#c6ff4d");
        glowBar(ctx,-21,y-4,10,8,"#b0fd4a");
      }
      break;
    case "plague":
      plate(ctx, -10, -12, 18, 24, shade(color, 0.4), 4);
      ctx.beginPath();
      ctx.arc(10, 0, 12, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      barrel(ctx, 20, 0, 16, 6, color);
      core(ctx, 10, 0, 6, color);
      break;
    default:
      barrel(ctx, 8, 0, long, 6, color);
  }
}

export function drawBoss(kind: number): HTMLCanvasElement {
  const [c, ctx] = canvas(192, 192);
  ctx.translate(96, 96);
  if (kind === 0) drawBeetleBoss(ctx);
  else if (kind === 1) drawFurnaceBoss(ctx);
  else if (kind === 2) drawVoidBoss(ctx);
  else if (kind === 3) drawPythonBoss(ctx);
  else drawAbyssBoss(ctx);
  return c;
}

function drawBeetleBoss(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-70, -20, -50, -58, 10, -62, 48, -36, 30, -10, -40, -8], metal(ctx, -40, -60, 30, 0, "#3a1020", "#c42868", "#ffb0d0"), "#100810", 4);
  poly(ctx, [-70, 20, -50, 58, 10, 62, 48, 36, 30, 10, -40, 8], metal(ctx, -40, 0, 30, 60, "#3a1020", "#c42868", "#ffb0d0"), "#100810", 4);
  poly(ctx, [-48, -28, 36, -24, 62, -8, 70, 0, 62, 8, 36, 24, -48, 28, -62, 0], metal(ctx, -30, -28, 50, 28, "#4a1830", "#ff3d8a", "#ffd0e4"), "#100810", 4.2);
  poly(ctx, [40, -18, 78, -28, 86, -10, 64, -4], "#ff7aaa", "#100810", 3);
  poly(ctx, [40, 18, 78, 28, 86, 10, 64, 4], "#ff7aaa", "#100810", 3);
  visor(ctx, 18, 0, 40, 14, "#ffe0f0", 0);
  core(ctx, -8, 0, 16, "#ff3d8a");
  highlight(ctx, -30, -18, 36, 4, 0.4);
  rivet(ctx, -28, -16);
  rivet(ctx, -28, 16);
}

function drawFurnaceBoss(ctx: CanvasRenderingContext2D): void {
  plate(ctx, -64, -52, 128, 104, metal(ctx, -50, -50, 50, 50, "#3a1408", "#c44810", "#ffb070"), 18, "#140804", 4.2);
  plate(ctx, -36, -30, 72, 60, metal(ctx, -24, -28, 28, 28, "#5a1c08", "#ff7a22", "#ffe0b0"), 12, "#140804", 3.4);
  ctx.strokeStyle = "#ffcc66";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-20, -16);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-16, 18);
  ctx.moveTo(8, -20);
  ctx.lineTo(18, 4);
  ctx.lineTo(6, 20);
  ctx.stroke();
  core(ctx, 0, 0, 20, "#ff7a22");
  poly(ctx, [40, -16, 78, -8, 84, 0, 78, 8, 40, 16], "#ff9a3c", "#140804", 3);
  highlight(ctx, -40, -40, 40, 5, 0.35);
}

function drawVoidBoss(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.ellipse(0, 0, 78, 58, 0, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -60, -50, 60, 50, "#1a1030", "#6a48c8", "#d8c8ff");
  ctx.fill();
  strokeCel(ctx, "#0c0818", 4.2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    poly(ctx, [Math.cos(a) * 50, Math.sin(a) * 38, Math.cos(a) * 86, Math.sin(a) * 64, Math.cos(a + 0.2) * 58, Math.sin(a + 0.2) * 44], shade("#9b6bff", 0.55), "#0c0818", 2.4);
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#12081c";
  ctx.fill();
  strokeCel(ctx, "#0c0818", 3);
  core(ctx, 6, 0, 16, "#c9b6ff");
  visor(ctx, 10, 0, 28, 10, "#e0d0ff", 0);
}

function drawPythonBoss(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-70, -16, -40, -36, 20, -32, 58, -14, 70, 0, 58, 14, 20, 32, -40, 36, -70, 16, -78, 0], metal(ctx, -50, -30, 50, 30, "#0c3030", "#1aaa98", "#b8fff4"), "#041210", 4);
  for (let i = 0; i < 4; i++) plate(ctx, -78 + i * 10, 22, 26, 16, shade("#2dffd2", 0.45), 4, "#041210", 2.2);
  visor(ctx, 22, 0, 36, 12, "#d8fff8", -0.05);
  core(ctx, -6, 0, 14, "#2dffd2");
  highlight(ctx, -36, -20, 40, 4, 0.45);
  poly(ctx, [48, -10, 82, -4, 88, 0, 82, 4, 48, 10], "#9effee", "#041210", 2.6);
}

function drawAbyssBoss(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.ellipse(0, 0, 80, 52, 0, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -60, -40, 60, 40, "#2a1020", "#c42868", "#ffd0e4");
  ctx.fill();
  strokeCel(ctx, "#100810", 4.2);
  ctx.beginPath();
  ctx.ellipse(0, 0, 54, 34, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#f4f0ff";
  ctx.fill();
  strokeCel(ctx, "#100810", 3);
  ctx.beginPath();
  ctx.ellipse(8, 0, 22, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#1a0814";
  ctx.fill();
  core(ctx, 10, 0, 14, "#ff4d9a");
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(16, -4, 5, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const a = -0.8 + i * 0.32;
    ctx.strokeStyle = "#ff7aaa";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 70, Math.sin(a) * 46);
    ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 62);
    ctx.stroke();
  }
}

export function drawCutin(id: SnakeId): HTMLCanvasElement {
  const def = SNAKES[id];
  const [c, ctx] = canvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, "#07060d");
  g.addColorStop(1, shade(def.color, 0.28));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.save();
  ctx.translate(150, 128);
  ctx.rotate(-0.12);
  ctx.scale(1.85, 1.85);
  ctx.drawImage(drawHead(id), -64, -64);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.38)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const y = 12 + i * 11;
    ctx.beginPath();
    ctx.moveTo(230, y);
    ctx.lineTo(508, y - 22);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText(def.name, 250, 118);
  ctx.font = "20px sans-serif";
  ctx.fillStyle = def.color;
  ctx.fillText(def.ultName, 250, 154);
  return c;
}


/** 部署后打开四片支腿，使用青色识别灯，与蛇身上的布雷器区分。 */
export function drawDeployedMine(): HTMLCanvasElement {
  const [c, ctx] = canvas(96, 96);
  ctx.translate(48, 48);
  const shell = metal(ctx, 0, -26, 0, 23, "#293655", "#7589ad", "#e0fff9");
  for (let i = 0; i < 4; i++) {
    poly(ctx, [10, 26, 16, 41, 30, 41, 41, 30, 41, 16, 26, 10], shell, "#061328", 5);
    poly(ctx, [25, 32, 32, 25, 36, 29, 29, 36], "#68ffe0", "#162a40", 2);
    ctx.rotate(Math.PI * 0.5);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = shell;
  ctx.fill();
  strokeCel(ctx, "#061328", 5);
  for (let i = 0; i < 4; i++) {
    poly(ctx, [-21, 22, -12, 9, 12, 9, 21, 22, 9, 30, -9, 30], "#174459");
    glowBar(ctx, -11, 20, 22, 6, "#5dffd8");
    ctx.rotate(Math.PI * 0.5);
  }
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#3affca";
  ctx.fill();
  strokeCel(ctx, "#0c1925", 4);
  core(ctx, 0, 0, 13, "#ecffff");
  return c;
}
