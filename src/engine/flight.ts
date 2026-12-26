import { routeLesson } from "./chapterRoute";
import { POCKET_GOAL, pocketDestination } from "../gameplay/pocketFlow";
import { showGameDialog, closeGameDialog } from "../ui/gameDialog";
import { ROUTES, type RouteId } from "../config/r4";
import { V2_TILES } from "../assets/LayeredSpriteRegistry";
import { CAMPAIGN, chapterOf, CHAPTERS, POCKETS, type PocketId } from "../config/campaign";
import { snakeArt, type Pose, type SnakeArt } from "./snakeArt";
import type { Game } from "./Game";
import { DISTRICTS, districtTile } from "./districtArt";
import type { District } from "../gameplay/district";
import { guardDialogClick } from "./input";
import "../styles/flight.css";

interface World {
  name: string;
  color: string;
  tile?: CanvasPattern | null;
}

function smooth(t: number) {
  t = Math.min(1, Math.max(0, t));
  return t*t*(3-2*t);
}

/** 借用游戏时钟，转场中不推进战斗或休整，也不另开动画循环。 */
export class MapFlight {
  private paint?: (dt: number) => void;
  private close?: () => void;
  get active() { return !!this.paint; }
  step(elapsed: number) { this.paint?.(elapsed); }
  skip() { this.close?.(); }

  play(g: Game, rift?: { id: PocketId; returning: boolean; destination?: string }, zone?: RouteId) {
    if (!g.run) return;
    const wave = g.run.wave;
    const next = chapterOf(wave);
    const last = chapterOf(Math.max(0, wave-1));
    const local = !rift && !!zone;
    this.skip();
    const dialog = document.createElement("dialog");
    dialog.className = "map-flight";
    guardDialogClick(dialog);
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return;
    const world = (i: number): World => {
      const tile = g.registry.image("tiles/" + V2_TILES[i]);
      return { name: CHAPTERS[i].name, color: CHAPTERS[i].accent, tile: tile && ctx.createPattern(tile,"repeat") };
    };
    const special = (id: District, name: string): World => ({
      name, color: "#" + DISTRICTS[id].neon[0].toString(16).padStart(6,"0"),
      tile: ctx.createPattern(districtTile(id, g.registry.image("tiles/" + V2_TILES[next])), "repeat"),
    });
    const pocket = rift && special(rift.id, POCKETS[rift.id].name);
    const home = g.run.route && g.run.route !== "rift_zone" ? special(g.run.route, ROUTES[g.run.route].name) : world(next);
    const from = rift ? (rift.returning ? pocket! : home) : world(last);
    const to = rift && !rift.returning ? pocket! : home;
    const route = rift ? (rift.returning ? "返回主世界" : "异界跃迁") : local ? `战区 ${wave+1}` : wave >= CAMPAIGN ? "无尽远征" : `第 ${next+1} 章`;
    const reduced = g.settings.reduceMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? 0.48 : rift ? 1.22 : local ? 0.96 : 1.72;
    const art = snakeArt(g);
    dialog.style.setProperty("--arrival", to.color);
    const brief = rift && !rift.returning && g.pocket
      ? POCKET_GOAL[rift.id] + " · " + pocketDestination(g.pocket)
      : rift?.destination ?? routeLesson[wave];
    // 目的地作为对话框名称，战术提示单独朗读，不改变目的地。
    dialog.setAttribute("aria-label", [route,to.name].join(" · "));
    if (brief)dialog.setAttribute("aria-describedby","flight-brief");
    dialog.innerHTML = `<div class="flight-destination"><span>${from.name}　→　${route}</span>
      <b>${to.name}</b>${brief ? `<span id="flight-brief" class="flight-brief">${brief}</span>` : ""}</div><button type="button" class="alt">跳过 <span aria-hidden="true">»</span></button>`;
    dialog.prepend(ctx.canvas);
    const label = dialog.querySelector<HTMLElement>(".flight-destination")!;
    const key = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      e.preventDefault();
      if (!e.repeat && ["Escape","Space","Enter"].includes(e.code)) this.skip();
    };
    this.close = () => {
      window.removeEventListener("keydown",key,true);
      closeGameDialog(dialog);
      dialog.remove();
      g.clearCombatInput();
      this.paint = this.close = undefined;
    };
    dialog.addEventListener("click", () => this.skip());
    dialog.addEventListener("cancel", () => this.skip());
    window.addEventListener("keydown", key, true);
    document.getElementById("app")!.append(dialog);
    showGameDialog(dialog);
    g.clearCombatInput();
    g.audio.travel();
    let time = 0, ready = false;
    this.paint = dt => {
      time += dt;
      if (time >= duration) return this.skip();
      const t = time / duration;
      // 在遮罩仍完全不透明时绘制一次目的地，淡出时不会又露出离开的地图。
      if (!ready && t >= .6) {
        ready = true;
        g.renderWorld();
        g.renderHud();
      }
      const w = g.viewW, h = g.viewH;
      const scale = Math.min(devicePixelRatio, 1.5, 1440 / Math.max(w,h));
      const width = Math.ceil(w*scale), height = Math.ceil(h*scale);
      const resized = ctx.canvas.width !== width || ctx.canvas.height !== height;
      const enter = reduced ? 1 : smooth(t / 0.12);
      dialog.style.opacity = String((0.3 + 0.7*enter) * (1-smooth((t-0.83)/0.17)));
      label.style.transform = `translateX(${(enter-1)*38}px)`;
      if (reduced && time > 0 && !resized) return;
      if (resized) {
        ctx.canvas.width = width;
        ctx.canvas.height = height;
      }
      ctx.setTransform(scale,0,0,scale,0,0);
      drawTransit(ctx,w,h,reduced ? 0.45 : t,from,to,art,!!rift?.returning);
    };
    this.step(0);
  }
}

function drawTransit(c: CanvasRenderingContext2D, w: number, h: number, t: number, from: World, to: World, art: SnakeArt, reverse: boolean) {
  c.save();
  if (reverse) { c.translate(w,0); c.scale(-1,1); }
  const side = Math.min(w,h);
  const gateX = w*0.8, gateY = h*0.37;
  const r = side * (0.1 + 0.24*smooth(t*3)) + Math.max(w,h)*1.95*smooth((t-0.63)/0.36);
  const floor = (world: World, shift: number) => {
    c.fillStyle = "#070b17";
    c.fillRect(0,0,w,h);
    if (!world.tile) return;
    c.save();
    c.translate(-shift,0);
    c.fillStyle = world.tile;
    c.fillRect(shift,0,w,h);
    c.restore();
  };
  floor(from, w*t*0.45);
  const aura = c.createRadialGradient(gateX,gateY,0,gateX,gateY,r*1.9);
  aura.addColorStop(0,to.color + "de");
  aura.addColorStop(0.45,to.color + "58");
  aura.addColorStop(1,from.color + "20");
  c.fillStyle = aura;
  c.fillRect(0,0,w,h);
  const portal = new Path2D();
  portal.ellipse(gateX,gateY,r*0.57,r,0.22,0,Math.PI*2);
  c.save();
  c.clip(portal);
  floor(to, w*t*0.16);
  c.fillStyle = to.color + "34";
  c.fillRect(0,0,w,h);
  c.restore();

  // 不消耗战斗随机数。远近两层光线沿视轴掠过。
  c.save();
  c.translate(gateX,gateY);
  c.rotate(0.22);
  for (let i=0; i<96; i++) {
    const x = w * (0.4 - ((i*0.419 + t*(i%3+1)*0.87) % 1)*1.9);
    const y = Math.sin(i*7.58) * h;
    c.fillStyle = i%3 ? from.color + "59" : to.color + "9a";
    c.fillRect(x,y,side*(0.018 + (i%4)*0.07),i%5 ? 1 : 2);
  }
  c.scale(0.57,1);
  c.shadowColor = to.color;
  c.shadowBlur = 16;
  for (const [radius, width, stroke, dash] of [[1,5,"#f6ffff",0],[1.08,10,to.color,44],[1.2,3,to.color,5]] as const) {
    c.beginPath();
    c.arc(0,0,r*radius,0,Math.PI*2);
    c.setLineDash(dash ? [dash,dash*0.5] : []);
    c.lineDashOffset = t*380;
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
  c.restore();

  // 门内显示目标地面。穿过门的部分藏到远端光圈后面，尾巴仍在原图飞行。
  if (t < 0.8) {
    portal.rect(0,0,gateX,h);
    c.clip(portal);
    c.globalAlpha = 1-smooth((t-0.67)/0.13);
    flySnake(c, w, h, side, t, art);
  }
  c.restore();
}

function flySnake(c: CanvasRenderingContext2D, w: number, h: number, side: number, t: number, art: SnakeArt) {
  // 沿同一条弧线回溯等长距离，转向时尾部不会伸缩或同时转头。
  const pitch = Math.min(side*0.19,w*0.59/Math.min(art.parts.length,8)) * (0.78 + 0.33*Math.sin(t*Math.PI));
  const arc = (x: number) => h*0.37 + side*(0.38*(0.8-x/w) - 0.11*Math.sin((x/w-0.8)*Math.PI*2.5));
  let x = w*(0.09 + 1.22*t - 0.09*Math.sin(2*Math.PI*t) + 1.2*smooth((t-0.65)/0.35));
  const points: Pose[] = art.parts.map(() => {
    const y = arc(x);
    const angle = Math.atan2(arc(x+1) - arc(x-1),2);
    let back = x-pitch;
    for (let k=0; k<3; k++) back = x-(x-back)*pitch/Math.hypot(x-back,y-arc(back));
    const p = { x,y,angle };
    x = back;
    return p;
  });
  const tail = points[points.length-1];
  c.save();
  c.translate(tail.x,tail.y);
  c.rotate(tail.angle);
  const exhaust = c.createLinearGradient(-side*0.55,0,0,0);
  exhaust.addColorStop(0,art.color+"00");
  exhaust.addColorStop(1,art.color);
  c.globalAlpha *= 0.5;
  c.fillStyle = exhaust;
  c.beginPath();
  c.moveTo(0,-pitch*0.16);
  c.lineTo(-side*0.55,0);
  c.lineTo(0,pitch*0.16);
  c.fill();
  c.restore();
  art.spine(c,points,pitch);
  c.shadowColor = art.color;
  c.shadowBlur = pitch*0.25;
  for (let i=points.length-1; i>=0; i--) art.parts[i](c,points[i],pitch);
}
