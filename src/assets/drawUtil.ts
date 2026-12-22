export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  return [c, ctx];
}

export function shade(hex: string, t: number): string {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  const m = (v: number) => Math.round(v * t + 18 * (1 - t));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

export function rgba(hex: string, a: number): string {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export function metal(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, dark: string, mid: string, light: string): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, light);
  g.addColorStop(0.38, mid);
  g.addColorStop(1, dark);
  return g;
}

export function strokeCel(ctx: CanvasRenderingContext2D, color = "#070b16", width = 3.2): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

export function poly(ctx: CanvasRenderingContext2D, pts: number[], fill: string | CanvasGradient, stroke = "#070b16", sw = 3.2): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (sw > 0) strokeCel(ctx, stroke, sw);
}

export function plate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradient,
  cut = 8,
  stroke = "#070b16",
  sw = 3,
): void {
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
  strokeCel(ctx, stroke, sw);
}

export function highlight(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h = 3.2, a = 0.42): void {
  ctx.fillStyle = `rgba(220,245,255,${a})`;
  ctx.fillRect(x, y, w, h);
}

export function rivet(ctx: CanvasRenderingContext2D, x: number, y: number, r = 1.8): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#1a2433";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 0.4, y - 0.4, r * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(210,235,255,0.7)";
  ctx.fill();
}

export function vent(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, len: number, gap = 3.2, color = "#0c1422"): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + i * gap);
    ctx.lineTo(x + len, y + i * gap);
    ctx.stroke();
  }
}

export function core(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  const g = ctx.createRadialGradient(x - r * 0.28, y - r * 0.28, 1, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.28, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function visor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  tilt = -0.18,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.15);
  ctx.lineTo(w * 0.5, -h * 0.55);
  ctx.lineTo(w * 0.42, h * 0.45);
  ctx.lineTo(-w * 0.48, h * 0.28);
  ctx.closePath();
  ctx.fillStyle = "#061018";
  ctx.fill();
  strokeCel(ctx, "#05080f", 2.2);
  const g = ctx.createLinearGradient(-w * 0.4, 0, w * 0.4, 0);
  g.addColorStop(0, rgba(color, 0.25));
  g.addColorStop(0.45, color);
  g.addColorStop(1, "#ffffff");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-w * 0.38, -h * 0.02);
  ctx.lineTo(w * 0.4, -h * 0.38);
  ctx.lineTo(w * 0.32, h * 0.18);
  ctx.lineTo(-w * 0.36, h * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(-w * 0.1, -h * 0.22, w * 0.28, 1.6);
  ctx.restore();
}

export function glowBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = rgba(color, 0.28);
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillRect(x + 1, y, w - 2, Math.max(1, h * 0.35));
}
