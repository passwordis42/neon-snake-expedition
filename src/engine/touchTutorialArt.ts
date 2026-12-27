import { MOVE_RING_EXTRA, STICK } from "./input";
import type { Game } from "./Game";
import type { PracticeStick, LessonStage } from "./touchTutorial";
import { snakeArt, type SnakeArt } from "./snakeArt";
import { COIL } from "../config/coil";
import type { CoilState } from "../gameplay/coil";

const yellow = "#fcee0a", cyan = "#2de2e6", mint = "#3df5a0", tau = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(n, 1));

/** 手势演示始终画在固定位置，真实触点另画。按住屏幕也能看见操作路径。 */
export class TutorialArt {
  private readonly hand = new Path2D("M-5 21V2a5 5 0 0 1 10 0v11a5 5 0 0 1 9 3a5 5 0 0 1 9 3q8-2 8 6v8q0 8-7 16H2L-14 29q-4-7 2-8q2-1 7 5Z");
  private readonly ctx: CanvasRenderingContext2D;
  private readonly art: SnakeArt;
  private x = 0;
  private y = 0;
  private time = 0;
  radius = 48;
  get moveRadius() { return this.radius + MOVE_RING_EXTRA; }

  constructor(private readonly g: Game, private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.art = snakeArt(g, [{ kind: "head" }, { kind: "weapon", weaponId: "blaster" }, { kind: "normal" }, { kind: "normal" }]);
  }

  private ring(x: number, y: number, r: number, color: string, line = 2, progress = 1) {
    const c = this.ctx;
    c.beginPath();
    c.arc(x, y, r, -tau / 4, tau * (progress - 0.25));
    if (!line) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.lineWidth = line;
      c.strokeStyle = color;
      c.stroke();
    }
  }

  private path(x: number, y: number, dx: number, dy: number, color: string) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(dy, dx));
    const length = Math.hypot(dx, dy);
    c.lineWidth = 3;
    c.strokeStyle = color;
    c.setLineDash([4, 7]);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(length, 0);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(length - 9, -7);
    c.lineTo(length, 0);
    c.lineTo(length - 9, 7);
    c.stroke();
    c.restore();
  }

  private demo(x: number, y: number, r: number, stage: LessonStage, right: boolean, stick: PracticeStick) {
    const c = this.ctx;
    const active = right ? stage === "aim" : stage === "move" || stage === "boost";
    const color = right ? cyan : yellow;
    // 指尖盖住了示范时，移到同一侧的空白处，避免画出两个相交的摇杆。
    if (stick.id !== null) {
      if (!active) return;
      r *= .74;
      const upper = stick.y > this.g.viewH * .50;
      const portrait = this.g.viewH > this.g.viewW;
      y = this.g.viewH * (upper ? (portrait ? .51 : .34) : .70);
      if (portrait) x = this.g.viewW * (right ? .85 : .15);
      if (Math.hypot(stick.x - x, stick.y - y) < r + this.radius + 12) {
        x = this.g.viewW * (right ? .89 : .11);
        if (Math.abs(x - stick.x) < r) x = this.g.viewW * (right ? .73 : .27);
      }
      c.save();
      c.font = "600 12px sans-serif";
      c.fillStyle = color;
      c.textAlign = "center";
      c.fillText("示范", x, y - r - 9);
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.rotate(-0.32);
    c.globalAlpha = active ? 1 : 0.48;
    this.ring(0, 0, r, color + "0e", 0);
    this.ring(0, 0, r, color + "99", 1.5);
    this.ring(0, 0, r - 5, color + "35", 4);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = color;
      c.fillRect(0, -r - 2, 1.5, i % 4 ? 4 : 9);
      c.rotate(tau / 16);
    }
    this.ring(0, 0, r * .25, color + "36", 0);
    this.ring(0, 0, r * .25, color, 1.5);
    this.ring(0, 0, 4, color, 0);
    if (active) {
      const t = this.g.settings.reduceMotion ? 0.55 : (this.time / 1.6) % 1;
      const move = (1 - Math.cos(Math.PI * clamp((t - .10) / .66))) / 2;
      const distance = stage === "move" ? r * .7 : r;
      this.path(9, 0, distance - 9, 0, color);
      const tip = distance * move;
      c.translate(tip, 0);
      c.rotate(.32);
      this.ring(0, 0, r * .32, color + "2c", 0);
      this.ring(0, 0, r * .32, color, 2);
      c.scale((right ? -1 : 1) * r / 65, r / 65);
      c.fillStyle = "#0a1724";
      c.strokeStyle = "#edf8ff";
      c.lineWidth = 2.6;
      c.fill(this.hand);
      c.stroke(this.hand);
    }
    c.restore();
  }

  private live(s: PracticeStick, right: boolean) {
    if (s.id === null) return;
    const r = right ? this.radius : this.moveRadius, color = right ? cyan : yellow;
    const x = s.x + s.dx * r, y = s.y + s.dy * r;
    this.ring(s.x, s.y, r, "#050914c9", 0);
    this.ring(s.x, s.y, r, color, 2);
    if (!right) this.ring(s.x, s.y, r * STICK.boost, yellow + "44", 5);
    this.ring(s.x, s.y, r / 4, color + "4d", 0);
    this.ring(x, y, 16, color + "a0", 0);
    this.ring(x, y, 16, "#ffffff", 1.5);
  }

  draw(stage: LessonStage, elapsed: number, dt: number, move: PracticeStick, aim: PracticeStick,
    heading: number, angle: number, coil: CoilState, boost: boolean, dragAngle: number | null, launch: PracticeStick) {
    const c = this.ctx, w = this.g.viewW, h = this.g.viewH;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.radius = h > w ? (w <= 340 ? 50 : Math.min(71, Math.max(56, w * .16))) :
        Math.min(65, Math.max(54, h * .16));
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.lineCap = "round";
    c.lineJoin = "round";
    this.time += dt;
    const done = stage === "done";
    const portrait = h > w;
    const r = this.radius;
    const progress = clamp(coil.heldT / COIL.holdTime);
    const y = h * (portrait ? .445 : .55);
    const pitch = portrait ? Math.min(w * .09, h * .053, 44) : Math.min(w * .052, h * .116, 52);
    const moving = move.id !== null && stage !== "charge" && stage !== "launch" && !done;
    const rate = clamp(dt * 8);
    this.x += ((moving ? move.dx : 0) * pitch - this.x) * rate;
    this.y += ((moving ? move.dy : 0) * pitch - this.y) * rate;
    const burst = done && !this.g.settings.reduceMotion ? 1 - clamp(elapsed * 2) : 0;
    const shoot = stage !== "move" && stage !== "charge" && stage !== "launch" && !done;
    c.save();
    c.translate(w / 2 + this.x + Math.cos(heading) * pitch * burst * 2, y + this.y + Math.sin(heading) * pitch * burst * 2);
    const bend = done ? 0 : coil.amt;
    const points = Array.from({ length: 4 }, (_, i) => {
      const dir = heading - i * 1.08;
      const len = pitch * (1.5 - i) * (1 - bend);
      return { x: Math.cos(heading) * len + Math.sin(dir) * pitch * bend,
        y: Math.sin(heading) * len - Math.cos(dir) * pitch * bend, angle: heading - i * 1.08 * bend };
    });
    if ((boost && moving) || burst) {
      c.save();
      c.rotate(heading);
      c.fillStyle = mint + "99";
      for (let i = -2; i <= 2; i++) c.fillRect(-pitch * (2 + Math.abs(i) * .4 + burst), i * pitch / 6, pitch * (1.3 + burst), 2);
      c.restore();
    }
    if (shoot && (aim.id !== null || stage !== "aim")) {
      c.save();
      c.translate(points[1].x, points[1].y);
      c.rotate(angle);
      c.fillStyle = cyan;
      for (let i = 0; i < 3; i++) c.fillRect(pitch * (.45 + i + (this.time * 4) % 1), -2, pitch * .4, 4);
      c.restore();
    }
    this.art.spine(c, points, pitch);
    for (let i = points.length - 1; i >= 0; i--) this.art.parts[i](c, points[i], pitch);
    if (stage === "charge" || stage === "launch") {
      this.ring(0, 0, pitch * 2, mint + "55", 2);
      this.ring(0, 0, pitch * 2, mint, 4, progress);
      // 方向预览绘在蛇身外侧，不会被按住按钮的手指遮住。
      if (dragAngle !== null) {
        c.save();
        c.rotate(dragAngle);
        const edge = pitch * 2 + 6;
        const span = Math.min(pitch * 1.05, 38);
        c.fillStyle = stage === "launch" ? yellow : mint;
        c.beginPath();
        c.moveTo(edge, -4);
        c.lineTo(edge + span - 11, -4);
        c.lineTo(edge + span - 11, -9);
        c.lineTo(edge + span, 0);
        c.lineTo(edge + span - 11, 9);
        c.lineTo(edge + span - 11, 4);
        c.lineTo(edge, 4);
        c.fill();
        c.restore();
      }
    }
    c.restore();
    if (done) return;
    // 等待拖动时示范松手方向。只有实际拖出起点后才显示战蛇的冲刺箭头。
    if (stage === "launch" && dragAngle === null && launch.id !== null) {
      const slide = this.g.settings.reduceMotion ? .85 : clamp((elapsed % 1.4) / .83);
      const end = Math.min(85, w - launch.x - 14);
      this.path(launch.x + 21, launch.y - 26, end - 21, -54, yellow);
      c.save();
      c.translate(launch.x + end * slide, launch.y - 80 * slide);
      c.scale(-.72,.72);
      c.lineWidth = 3;
      c.fillStyle = "#081123";
      c.strokeStyle = "#fff";
      c.fill(this.hand);
      c.stroke(this.hand);
      c.restore();
    }
    const inset = portrait ? w * .235 : w * .195;
    const padY = portrait ? h * .74 : y;
    if (stage !== "charge" && stage !== "launch") {
      this.demo(inset, padY, this.moveRadius, stage, false, move);
      this.live(move, false);
    }
    if (stage === "aim") {
      this.demo(w - inset, padY, r * .78, stage, true, aim);
      this.live(aim, true);
    }
  }
}
