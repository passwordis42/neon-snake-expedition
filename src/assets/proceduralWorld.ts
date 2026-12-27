import { canvas, core, highlight, metal, plate, poly, rgba, rivet, shade, strokeCel, visor } from "./drawUtil";

export const ENEMY_TYPES = [
  "grunt",
  "headhunter",
  "runner",
  "shooter",
  "splitter",
  "mini",
  "tank",
  "bomber",
  "ghost",
  "charger",
  "summoner",
  "sniperE",
  "worm",
  "goldbug",
  "shielder",
  "medicDrone",
  "elite_commander",
] as const;

export function drawEnemy(type: string): HTMLCanvasElement {
  const [c, ctx] = canvas(96, 96);
  ctx.translate(48, 48);
  switch (type) {
    case "headhunter":
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(1, side);
        poly(ctx, [-5,4,-30,36,-37,33,-23,10], metal(ctx,-32,8,0,34,"#5c183b","#fc354c","#ffbf3b"),"#110e23",3);
        poly(ctx, [-19,9,-6,24,19,18,39,4,11,7], "#fe4864","#110e23",3);
        poly(ctx, [-7,19,14,15,28,9,2,12],"#fff0b7","#30101e",1.5);
        ctx.restore();
      }
      poly(ctx, [-36,0,-17,-13,9,-11,35,0,9,11,-17,13],metal(ctx,8,-12,8,12,"#100e1d","#3e2540","#ffac64"));
      for (const x of [-20,-11]) visor(ctx,x,0,4,13,"#ffb42e",0);
      core(ctx,6,0,10,"#ff224a");
      visor(ctx,8,0,15,4,"#fff2be",0);
      break;
    case "runner":
      drawRunner(ctx);
      break;
    case "shooter":
      drawShooter(ctx);
      break;
    case "splitter":
    case "mini":
      drawSplitter(ctx, type === "mini");
      break;
    case "tank":
      drawTank(ctx);
      break;
    case "bomber":
      drawBomber(ctx);
      break;
    case "ghost":
      drawGhost(ctx);
      break;
    case "charger":
      drawCharger(ctx);
      break;
    case "summoner":
      drawSummoner(ctx);
      break;
    case "sniperE":
      drawSniper(ctx);
      break;
    case "worm":
      drawWorm(ctx);
      break;
    case "goldbug":
      drawGoldbug(ctx);
      break;
    case "shielder":
      drawShielder(ctx);
      break;
    case "medicDrone":
      drawMedic(ctx);
      break;
    default:
      drawGrunt(ctx);
  }
  return c;
}

function drawGrunt(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-28, 0, -8, -22, 18, -16, 30, 0, 18, 16, -8, 22], metal(ctx, -20, -20, 20, 20, "#3a1020", "#c42858", "#ffb0c4"), "#100810", 3);
  poly(ctx, [-8, -18, -28, -30, -4, -10], shade("#ff4d6d", 0.7), "#100810", 2.2);
  poly(ctx, [-8, 18, -28, 30, -4, 10], shade("#ff4d6d", 0.7), "#100810", 2.2);
  visor(ctx, 8, 0, 18, 7, "#ffe0ea", 0);
  highlight(ctx, -12, -12, 16, 2.4, 0.4);
  core(ctx, -4, 0, 6, "#ff4d6d");
}

function drawRunner(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-30, 0, -6, -12, 28, -6, 36, 0, 28, 6, -6, 12], metal(ctx, -20, -12, 28, 12, "#3a3010", "#d4a017", "#ffe9a0"), "#141004", 2.8);
  poly(ctx, [-10, -10, -26, -22, 4, -8], "#ffd24a", "#141004", 2);
  poly(ctx, [-10, 10, -26, 22, 4, 8], "#ffd24a", "#141004", 2);
  visor(ctx, 12, 0, 16, 6, "#fff4c0", 0);
}

function drawShooter(ctx: CanvasRenderingContext2D): void {
  plate(ctx, -22, -16, 40, 32, metal(ctx, -16, -16, 16, 16, "#123048", "#2a88b8", "#b8ecff"), 7, "#061018", 3);
  ctx.fillStyle = "#4cc9f0";
  ctx.fillRect(14, -4, 22, 8);
  strokeCel(ctx, "#061018", 2);
  visor(ctx, 2, 0, 16, 7, "#d8f8ff", 0);
  rivet(ctx, -12, -8);
  rivet(ctx, -12, 8);
}

function drawSplitter(ctx: CanvasRenderingContext2D, mini: boolean): void {
  const s = mini ? 0.72 : 1;
  ctx.scale(s, s);
  poly(ctx, [0, -26, 22, -8, 14, 20, -14, 20, -22, -8], metal(ctx, -16, -20, 16, 20, "#0c3830", "#2aaa88", "#c8fff0"), "#041410", 3);
  core(ctx, -8, 0, 7, "#80ffdb");
  core(ctx, 8, 0, 7, "#80ffdb");
  highlight(ctx, -10, -14, 14, 2.2, 0.45);
}

function drawTank(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.arc(-8, 0, 28, Math.PI * 0.55, Math.PI * 1.45);
  ctx.strokeStyle = "#d8b0ff";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = "rgba(180,120,255,0.45)";
  ctx.lineWidth = 12;
  ctx.stroke();
  plate(ctx, -18, -22, 44, 44, metal(ctx, -12, -20, 20, 20, "#2a1840", "#7a3cb0", "#e0c0ff"), 8, "#100818", 3.2);
  visor(ctx, 8, 0, 16, 8, "#f0e0ff", 0);
  core(ctx, -2, 0, 8, "#9d4edd");
}

function drawBomber(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -16, -16, 16, 16, "#3a2008", "#d46810", "#ffd0a0");
  ctx.fill();
  strokeCel(ctx, "#140804", 3);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    poly(ctx, [Math.cos(a) * 18, Math.sin(a) * 18, Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a + 0.25) * 18, Math.sin(a + 0.25) * 18], "#ff9f1c", "#140804", 1.8);
  }
  ctx.fillStyle = "#ff3355";
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-1.5, -1.5, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawGhost(ctx: CanvasRenderingContext2D): void {
  ctx.globalAlpha = 0.88;
  poly(ctx, [-18, -16, 16, -20, 24, 0, 16, 22, 4, 14, -8, 24, -22, 8], metal(ctx, -16, -16, 16, 20, "#2a2a48", "#8a8ad0", "#f0f0ff"), "#101020", 2.8);
  visor(ctx, 4, -2, 16, 7, "#ffffff", 0);
  ctx.globalAlpha = 1;
}

function drawCharger(ctx: CanvasRenderingContext2D): void {
  plate(ctx, -24, -18, 42, 36, metal(ctx, -16, -16, 18, 16, "#3a1028", "#c42868", "#ffb0d0"), 8, "#140810", 3.2);
  poly(ctx, [12, -14, 36, -6, 40, 0, 36, 6, 12, 14], "#ff7aaa", "#140810", 2.6);
  poly(ctx, [8, -20, 22, -30, 18, -10], "#ff3d8a", "#140810", 2.2);
  poly(ctx, [8, 20, 22, 30, 18, 10], "#ff3d8a", "#140810", 2.2);
  visor(ctx, 4, 0, 16, 7, "#ffe0f0", 0);
}

function drawSummoner(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -16, -16, 16, 16, "#301028", "#a01888", "#ffb0e8");
  ctx.fill();
  strokeCel(ctx, "#140818", 3);
  ctx.strokeStyle = "#f0a0e0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0.2, Math.PI * 1.2);
  ctx.stroke();
  core(ctx, 0, 0, 10, "#b5179e");
  visor(ctx, 6, 0, 14, 6, "#ffe0f8", 0);
}

function drawSniper(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-26, 0, -8, -18, 16, -12, 22, 0, 16, 12, -8, 18], metal(ctx, -16, -16, 16, 16, "#301028", "#c42878", "#ffc0e0"), "#140818", 3);
  ctx.fillStyle = "#f4f7ff";
  ctx.fillRect(16, -2.5, 28, 5);
  strokeCel(ctx, "#140818", 2);
  visor(ctx, 2, 0, 14, 6, "#ffd0ea", 0);
}

function drawWorm(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -20, -14, 20, 14, "#0c3028", "#1aaa78", "#b8ffe8");
  ctx.fill();
  strokeCel(ctx, "#041410", 3);
  visor(ctx, 10, 0, 16, 7, "#d8fff0", 0);
  core(ctx, -6, 0, 7, "#06d6a0");
}

function drawGoldbug(ctx: CanvasRenderingContext2D): void {
  poly(ctx, [-22, 0, -8, -16, 16, -12, 26, 0, 16, 12, -8, 16], metal(ctx, -16, -14, 18, 14, "#3a2c08", "#d4a017", "#fff0b0"), "#141004", 3);
  poly(ctx, [-6, -14, -20, -26, 4, -10], "#ffd24a", "#141004", 2);
  poly(ctx, [-6, 14, -20, 26, 4, 10], "#ffd24a", "#141004", 2);
  core(ctx, 0, 0, 7, "#ffe27a");
}

function drawShielder(ctx: CanvasRenderingContext2D): void {
  plate(ctx, -20, -18, 40, 36, metal(ctx, -16, -16, 16, 16, "#102038", "#2a78b8", "#b8e8ff"), 8, "#061018", 3);
  ctx.strokeStyle = "#4cc9f0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 26, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  visor(ctx, 4, 0, 14, 6, "#d8f8ff", 0);
}

function drawMedic(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = metal(ctx, -14, -14, 14, 14, "#103028", "#2aaa78", "#c8ffe8");
  ctx.fill();
  strokeCel(ctx, "#041410", 2.6);
  ctx.fillStyle = "#7dff9a";
  ctx.fillRect(-3, -10, 6, 20);
  ctx.fillRect(-10, -3, 20, 6);
}

export function drawPickup(kind: "magnet" | "gem" | "coin" | "apple" | "crate" | "xp" | "relic" | "portal"): HTMLCanvasElement {
  const [c, ctx] = canvas(64, 64);
  ctx.translate(32, 32);
  if (kind === "magnet") {
    // 切角金边与两极之间的金币提示吸附对象。使用整数像素保持小尺寸轮廓。
    plate(ctx, -30, -30, 60, 60, "#09162d", 11, "#060911", 4);
    plate(ctx, -28, -28, 56, 56, "#09162d", 10, "#ffdc66", 2.5);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = side < 0 ? "#ff365b" : "#1ca4ff";
      ctx.fillRect(8, -11, 12, 23);
      ctx.fillRect(4, 10, 12, 7);
      ctx.fillRect(0, 12, 11, 9);
      ctx.fillStyle = side < 0 ? "#ff94a4" : "#78f3ff";
      ctx.fillRect(8, -11, 3, 21);
      ctx.fillRect(0, 10, 8, 3);
      ctx.fillStyle = "#b2d7ff";
      ctx.fillRect(8, -20, 12, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(8, -20, 9, 5);
      ctx.restore();
    }
    ctx.fillStyle = "#ffb414";
    ctx.fillRect(-5, -11, 10, 8);
    ctx.fillRect(-3, -13, 6, 12);
    ctx.fillStyle = "#fff699";
    ctx.fillRect(-2, -11, 3, 7);
  } else if (kind === "apple") {
    poly(ctx, [0, -18, 14, -6, 10, 16, -10, 16, -14, -6], metal(ctx, -10, -16, 10, 16, "#1a4030", "#3ad08a", "#d8ffe8"), "#061410", 2.6);
    core(ctx, 0, 0, 10, "#7dff9a");
    ctx.fillStyle = "#b8ffd0";
    ctx.fillRect(-2, -20, 4, 6);
  } else if (kind === "coin") {
    poly(ctx, [0, -16, 14, -8, 14, 8, 0, 16, -14, 8, -14, -8], metal(ctx, -10, -14, 10, 14, "#4a3808", "#e0b020", "#fff4c0"), "#141004", 2.6);
    ctx.strokeStyle = "#fff4c0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === "crate") {
    plate(ctx, -30, -22, 60, 44, metal(ctx, -20, -20, 16, 16, "#152337", "#4e5a6b", "#b7c4d1"), 6, "#070c18", 3);
    plate(ctx, -24, -18, 48, 28, metal(ctx, -18, -16, 16, 10, "#c0730c", "#ffc431", "#ffef94"), 4, "#17181a", 2);
    for (const x of [-9, 0, 9]) {
      poly(ctx, [x - 3, 5, x - 3, -8, x, -13, x + 3, -8, x + 3, 5], "#0c101a", "#151719", 1);
    }
    plate(ctx, -7, 8, 14, 14, "#172531", 3, "#090c18", 2);
    ctx.fillStyle = "#76ffef";
    ctx.fillRect(-4, 12, 8, 5);
  } else if (kind === "relic") {
    poly(ctx, [0, -16, 12, -6, 8, 16, -8, 16, -12, -6], metal(ctx, -10, -14, 10, 14, "#2a1840", "#8a5cff", "#e0d0ff"), "#100818", 2.4);
    core(ctx, 0, 0, 6, "#c9a0ff");
  } else if (kind === "portal") {
    ctx.strokeStyle = "#c9a0ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    core(ctx, 0, 0, 6, "#e0d0ff");
  } else {
    poly(ctx, [0, -14, 12, 0, 0, 14, -12, 0], metal(ctx, -8, -12, 8, 12, "#0c3830", "#3ad0b0", "#e8fff8"), "#061410", 2.4);
    core(ctx, 0, 0, 6, "#7dffcf");
  }
  return c;
}

export function drawFloorTile(chapter: number): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  if (chapter === 0) {
    ctx.fillStyle = "#0a0814";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#100c1c";
    ctx.fillRect(8, 8, 116, 116);
    ctx.fillRect(132, 8, 116, 116);
    ctx.fillRect(8, 132, 116, 116);
    ctx.fillRect(132, 132, 116, 116);
    ctx.strokeStyle = "rgba(80,50,120,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 116, 116);
    ctx.strokeRect(132, 8, 116, 116);
    ctx.strokeRect(8, 132, 116, 116);
    ctx.strokeRect(132, 132, 116, 116);
    ctx.strokeStyle = "rgba(90,70,140,0.22)";
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (chapter === 1) {
    ctx.fillStyle = "#120804";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(70,40,24,0.55)";
    ctx.lineWidth = 3;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(140,40,16,0.28)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, 40);
    ctx.lineTo(70, 90);
    ctx.lineTo(50, 140);
    ctx.moveTo(160, 30);
    ctx.lineTo(200, 80);
    ctx.lineTo(180, 150);
    ctx.stroke();
  } else if (chapter === 2) {
    ctx.fillStyle = "#080614";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(80,60,140,0.28)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(128, 128, 18 + i * 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(120,90,180,0.2)";
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#06100e";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#0a1814";
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        ctx.fillRect(x + 4, y + 4, 56, 56);
        ctx.strokeStyle = "rgba(40,80,70,0.4)";
        ctx.strokeRect(x + 4, y + 4, 56, 56);
      }
    }
    ctx.fillStyle = "rgba(40,90,80,0.18)";
    ctx.fillRect(0, 120, 256, 8);
  }
  return c;
}

export function drawSegmentPart(kind: "tail_thruster" | "seg_joint"): HTMLCanvasElement {
  const [c, ctx] = canvas(64, 64);
  ctx.translate(32, 32);
  if (kind === "tail_thruster") {
    poly(ctx, [-18, -10, 10, -8, 20, 0, 10, 8, -18, 10], metal(ctx, -16, -10, 18, 10, "#102030", "#2a88a8", "#b8f0ff"), "#061018", 2.4);
    ctx.fillStyle = "#7dffe8";
    ctx.fillRect(-22, -4, 8, 8);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = metal(ctx, -10, -10, 10, 10, "#1a2430", "#4a6880", "#c8d8e8");
    ctx.fill();
    strokeCel(ctx, "#070b16", 2.4);
    rivet(ctx, 0, 0, 2.2);
  }
  return c;
}

export function drawHazardSprite(kind: "boost" | "vent" | "gate" | "tower" | "supply"): HTMLCanvasElement {
  const [c, ctx] = canvas(128, 96);
  if (kind === "boost") {
    ctx.fillStyle = "#0c2430";
    ctx.fillRect(4, 20, 120, 56);
    ctx.strokeStyle = "#2a88a8";
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 20, 120, 56);
    ctx.fillStyle = "rgba(80,220,255,0.55)";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(18 + i * 26, 48);
      ctx.lineTo(34 + i * 26, 36);
      ctx.lineTo(34 + i * 26, 44);
      ctx.lineTo(46 + i * 26, 44);
      ctx.lineTo(46 + i * 26, 52);
      ctx.lineTo(34 + i * 26, 52);
      ctx.lineTo(34 + i * 26, 60);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === "vent") {
    ctx.translate(64, 48);
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fillStyle = "#2a1008";
    ctx.fill();
    strokeCel(ctx, "#140804", 3);
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#5a2010";
    ctx.fill();
    core(ctx, 0, 0, 10, "#ff5a22");
  } else if (kind === "gate") {
    ctx.translate(64, 48);
    ctx.strokeStyle = "#9b6bff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(200,170,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 14, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    core(ctx, 0, 0, 8, "#c9b6ff");
  } else if (kind === "supply") {
    plate(ctx, 18, 16, 92, 64, metal(ctx, 20, 18, 100, 70, "#102418", "#2a8a58", "#b8ffd0"), 8, "#061410", 3);
    core(ctx, 64, 48, 10, "#7dff9a");
  } else {
    ctx.fillStyle = "#123830";
    ctx.fillRect(48, 10, 32, 76);
    ctx.strokeStyle = "#2dffd2";
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 10, 32, 76);
    ctx.fillStyle = "#1d6a62";
    ctx.fillRect(40, 18, 48, 16);
    core(ctx, 64, 26, 8, "#7dffe8");
    rivet(ctx, 54, 70);
    rivet(ctx, 74, 70);
  }
  return c;
}
