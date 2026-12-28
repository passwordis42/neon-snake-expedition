import type { SnakeId } from "../config/snakes";
import { assetUrl } from "../assets/assetUrl";

// Anchors use the original 960 × 540 cut-in coordinates. Keep the optical effects
// on the same plane as the artwork so that zoom, pan and screen rotation stay aligned.
const optics = {
  neon:  { x: 564, y: 257, tint: "#eb57ff", iris: "#27edff", angle: .24 },
  ember: { x: 582, y: 180, tint: "#ff5221", iris: "#ffb32a", angle: .48 },
  volt:  { x: 618, y: 270, tint: "#358fff", iris: "#ffe649", angle: .4 },
  frost: { x: 574, y: 264, tint: "#70caff", iris: "#83fcff", angle: .45 },
  midas: { x: 504, y: 234, tint: "#ffc146", iris: "#49ff87", angle: 0 },
};

// CSS 变量里的相对路径会按打包后的样式表地址解析，需用游戏页作为基准。
export function heroBackground(id: SnakeId): string {
  return `url("${new URL(heroArt(id), document.baseURI).href}")`;
}

export function heroArt(id: SnakeId): string {
  return assetUrl(`cutins/${id}.webp`);
}

// Render the narrow luminous trail and a soft corona in separate passes. No blur
// filters on the full canvas, even on high-DPI phones.
function beam(ctx: CanvasRenderingContext2D, line: Path2D, color: string, strength: number, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 13 * width;
  ctx.globalAlpha = .09 * strength;
  ctx.stroke(line);
  ctx.lineWidth = 4.6 * width;
  ctx.globalAlpha = .42 * strength;
  ctx.stroke(line);
  ctx.lineWidth = 1.25 * width;
  ctx.strokeStyle = "#fff";
  ctx.globalAlpha = strength;
  ctx.stroke(line);
}

function discharge(ctx: CanvasRenderingContext2D, time: number, id: SnakeId) {
  const { tint, iris, x, y, angle } = optics[id];
  const cycle = time % 3.8;
  const peak = Math.exp(-cycle * 3.5) * Math.min(1, cycle * 30);
  const charge = .5 + .5 * Math.cos(3.3 * time);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 94);
  halo.addColorStop(0, "#fff");
  halo.addColorStop(.22, iris);
  halo.addColorStop(1, iris + "00");
  ctx.scale(1.36, .72);
  ctx.fillStyle = halo;
  ctx.globalAlpha = .23 + .26 * charge + .49 * peak;
  ctx.fillRect(-95, -95, 190, 190);
  const length = 90 + charge * 42 + 240 * peak;
  const flare = ctx.createLinearGradient(-length, 0, length, 0);
  flare.addColorStop(0, iris + "00");
  flare.addColorStop(.5, "#fff");
  flare.addColorStop(1, iris + "00");
  ctx.globalAlpha = .4 + .5 * peak;
  ctx.fillStyle = flare;
  ctx.fillRect(-length, -1.35, 2 * length, 2.7);
  ctx.restore();

  if (id === "neon") {
    // Follow the pair of orbital plasma trails already in the illustration.
    for (let n = 0; n < 3; n++) {
      const path = new Path2D();
      const start = (time * 1.55 + n * 2.095) % (Math.PI * 2);
      path.ellipse(592, 272, 385 + 6 * n, 224 + 4 * n, .38, start, start + .58);
      beam(ctx, path, n === 1 ? iris : tint, .64, 1.12);
    }
  } else if (id === "volt") {
    // Seed the branches by time slice so a strike persists across multiple frames.
    for (let n = 0; n < 3; n++) {
      const flash = (time * .95 + n * .33) % 1;
      if (flash > .32) continue;
      const path = new Path2D();
      const ax = [178, 814, 375][n], ay = [0, 540, 540][n];
      const seed = Math.floor(time * 10);
      path.moveTo(ax, ay);
      for (let j = 1; j <= 19; j++) {
        const s = j / 19, noise = (k: number) => Math.sin(j * k + seed) * 21 * Math.sin(Math.PI * s);
        path.lineTo(ax + (x - ax) * s + noise(47), ay + (y - ay) * s + noise(9));
      }
      beam(ctx, path, n ? tint : iris, 1 - flash * 3, 1.25);
    }
  } else if (id === "midas" && cycle < 1.6) {
    const ray = new Path2D();
    ray.moveTo(770, 352);
    ray.lineTo(1000, 352 - 75 * cycle);
    beam(ctx, ray, iris, 1 - cycle / 1.6, 3);
    const pulse = new Path2D();
    pulse.arc(770, 352, 12 + cycle * 131, 0, Math.PI * 2);
    beam(ctx, pulse, tint, .75 * (1 - cycle / 1.6));
  } else if (id === "ember") {
    const fire = ctx.createRadialGradient(576, 335, 8, 576, 335, 174);
    fire.addColorStop(0, "#ffe85d");
    fire.addColorStop(.3, "#ff4715");
    fire.addColorStop(1, "#ff250000");
    ctx.globalAlpha = .20 + .23 * charge + peak * .6 + .07 * Math.sin(time * 18);
    ctx.fillStyle = fire;
    ctx.fillRect(400, 158, 352, 352);
  }
}

/** One animation per mounted hangar. Removing the panel ends its frame chain;
 * changing the preview reuses the same canvas and particle buffers. */
export function mountHangar(panel: HTMLElement) {
  const stage = panel.querySelector<HTMLElement>(".hangar-stage")!;
  const hero = panel.querySelector<HTMLImageElement>(".menu-hero")!;
  const canvas = panel.querySelector<HTMLCanvasElement>(".hangar-fx")!;
  const ctx = canvas.getContext("2d");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => motion.matches || document.documentElement.classList.contains("reduce-motion");
  const sparks = Array.from({length: window.innerWidth < 700 ? 57 : 102}, () => ({
    x: Math.random(), y: Math.random(), speed: .22 + Math.random(), size: .55 + Math.random() ** 3 * 2.8,
  }));
  let start = 0, last = 0, frame = 0, px = 0, py = 0, tx = 0, ty = 0;
  panel.onpointermove = e => {
    if (e.pointerType !== "mouse") return;
    tx = e.clientX / innerWidth - .5;
    ty = e.clientY / innerHeight - .5;
  };
  panel.onpointerleave = () => { tx = ty = 0; };

  function paint(now: number) {
    frame = 0;
    if (!stage.isConnected || !ctx) return;
    if (reduced()) {
      ctx.clearRect(0, 0, 960, 540);
      stage.style.transform = "";
      return;
    }
    frame = requestAnimationFrame(paint);
    if (now - last < 32 || document.hidden || !hero.complete) return;
    last = now;
    const t = (now - start) / 1000;
    const id = stage.dataset.snake as SnakeId;
    const { tint, iris } = optics[id];
    px += (tx - px) * .086;
    py += (ty - py) * .086;
    const float = Math.sin(t * 1.1);
    stage.style.transform = `translate3d(${-px * 2.5}%,${float * .82 - py * 2.8}%,0) scale(${1.034 + .016 * Math.cos(t * .76)})`;
    ctx.clearRect(0, 0, 960, 540);
    ctx.globalCompositeOperation = "lighter";
    discharge(ctx, t, id);
    // A burst of perspective streaks converges on the new cockpit, then
    // decays within the first half-second of the selection.
    if (t < .52) {
      const {x, y} = optics[id], u = t / .52;
      for (const p of sparks) {
        const angle = p.x * Math.PI * 2;
        const radius = 55 + p.y * 245 + u * 355 * p.speed;
        const dx = Math.cos(angle) * 1.75, dy = Math.sin(angle);
        ctx.globalAlpha = (1 - u) * (p.speed * .46);
        ctx.fillStyle = p.speed > .82 ? tint : "#fff";
        ctx.beginPath();
        ctx.moveTo(x + radius * dx, y + radius * dy);
        ctx.lineTo(x + radius * dx - dy * p.size, y + radius * dy + dx * p.size);
        ctx.lineTo(x + (radius + p.speed * 270) * dx, y + (radius + p.speed * 270) * dy);
        ctx.fill();
      }
    }
    const ice = id === "frost", fire = id === "ember";
    for (const p of sparks) {
      const distance = p.speed * (t * 108 + 226 * (1 - Math.exp(-5 * t)));
      const x = (p.x * 1000 + distance * (fire ? .32 : ice ? .6 : 1.14)) % 1000 - 20;
      const y = (p.y * 580 + distance * (ice ? .84 : fire ? -1.5 : -.48)) % 580;
      const s = p.size * (1 + Math.exp(-6 * t) * 2);
      ctx.globalAlpha = (.46 + .37 * Math.sin(t * 4 + p.y * 98)) * p.speed * .9;
      ctx.fillStyle = p.speed > .88 ? "#ffffff" : p.y > .4 ? tint : iris;
      const cy = (y + 580) % 580 - 20;
      ctx.beginPath();
      ctx.moveTo(x, cy);
      if (ice || id === "midas") {
        const a = (ice ? .62 : .11) + .4 * Math.sin(t + p.x);
        ctx.lineTo(x - s, cy - 3 * s);
        ctx.lineTo(x - 10 * s * a, cy - 10 * s);
        ctx.lineTo(x - 3 * s * a - 2 * s, cy - 3 * s);
      } else {
        ctx.lineTo(x - s, cy - s * .75);
        ctx.lineTo(x - s * (fire ? 2 : 6), cy + s * (fire ? 6 : 2.2));
      }
      ctx.fill();
    }
  }
  return (id: SnakeId) => {
    const returning = !stage.dataset.snake && panel.dataset.returning === "true";
    stage.dataset.snake = id;
    panel.style.setProperty("--ion", optics[id].tint);
    panel.style.setProperty("--iris", optics[id].iris);
    hero.src = heroArt(id);
    start = performance.now() - (returning ? 600 : 0);
    ctx?.clearRect(0, 0, 960, 540);
    if (!reduced()) {
      const layer = stage.parentElement!;
      layer.getAnimations?.().forEach(animation => animation.cancel());
      const approach = {
        neon:"translateX(-9%) scale(1.22)", ember:"translateY(10%) rotate(-7deg) scale(1.31)",
        volt:"translate(15%, -8%) scale(1.4)", frost:"translateY(-6%) scale(1.16)",
        midas:"rotate(4deg) scale(1.45)",
      };
      if (!returning) layer.animate?.([
        {transform:approach[id],opacity:.21},
        {transform:"translateX(-.4%) scale(1.02)",opacity:1,offset:.65},
        {transform:"none",opacity:1},
      ], {duration:540,easing:"cubic-bezier(.19,.84,.32,1)"});
      if (!frame) frame = requestAnimationFrame(paint);
    }
  };
}
