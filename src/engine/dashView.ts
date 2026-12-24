/** 冲刺只描画蛇头走过的弧线。独立图层保证残影始终在机体和敌弹下方。 */
import { Container, type Texture } from "pixi.js";
import { DASH_GHOST } from "../config/r11";
import type { Game } from "./Game";
import { SpriteBook } from "./spriteBook";

const JET = 0x32e9ff;
const ICE = 0xc4ffff;

export class DashWake {
  readonly layer = new Container();
  private readonly echoes: SpriteBook;
  private origin = 0;
  private nextImprint = 0;

  constructor(texture: (key: string) => Texture) {
    this.echoes = new SpriteBook(this.layer, texture);
  }

  start(length: number): void {
    this.origin = this.nextImprint = length;
  }

  // 霓虹零号机额外留下持续伤害路径。仅隔一段标记一个机头，低帧率也保持间距。
  imprint(length: number, heading: number): number | undefined {
    if (length < this.nextImprint) return;
    this.nextImprint = length + 50;
    return heading;
  }

  draw(g: Game): void {
    this.echoes.begin();
    if (g.run?.char === "neon" && !g.settings.reduceMotion && g.ghosts.length) {
      const skin = g.skinOf("heads/neon", { tint: 0x3dffd0, rim: ICE, gain: 0.35 });
      for (const p of g.ghosts) {
        if (p.ang === undefined) continue;
        const alpha = Math.min(0.38, p.t * 0.48);
        this.echoes.put(`trace${this.echoes.idOf(p)}`, skin.key, p.x, p.y, p.ang, 40 * skin.grow, alpha, true);
        g.fxs.draw("glow", "under", p.x, p.y, 0, 72, 58, 0x3dffd0, alpha);
      }
    }
    if (g.run && g.dashHeld) {
      const h = g.run.segs[0];
      const a = g.run.heading;
      const dx = Math.cos(a), dy = Math.sin(a);
      // 减弱动态也保留朝向和真实冲刺状态，无需靠抖动辨认。
      for (const r of [44, 54]) {
        const x = h.x + r * dx, y = h.y + r * dy;
        g.headMark.moveTo(x - 8 * dx - 9 * dy, y - 8 * dy + 9 * dx).lineTo(x, y)
          .lineTo(x - 8 * dx + 9 * dy, y - 8 * dy - 9 * dx)
          .stroke({ width: 3.4, color: r === 44 ? ICE : JET, alpha: 1 });
      }
      if (!g.settings.reduceMotion) this.drawJets(g);
    }
    this.echoes.end();
  }

  private drawJets(g: Game): void {
    const R = g.run!;
    const h = R.segs[0];
    const dx = Math.cos(R.heading), dy = Math.sin(R.heading);
    const distance = g.trail.length - this.origin;
    const skin = g.skinOf(`heads/${R.char}`, { tint: JET, rim: ICE, gain: 0.48 });
    // 沿实走轨迹采样，等距向两侧分开，直线时也能看见机头轮廓。
    for (let i = 0; i < DASH_GHOST.layers; i++) {
      const behind = 38 + i * 36;
      const fade = Math.min(1, (distance - behind) / 18);
      if (fade <= 0) break;
      const p = g.trail.sampleBehind(behind);
      for (const side of [-1, 1]) {
        const offset = side * (26 + 5 * i);
        const x = p.x - Math.sin(p.ang) * offset;
        const y = p.y + Math.cos(p.ang) * offset;
        this.echoes.put(`echo${i}:${side}`, skin.key, x, y, p.ang, (46 - i * 4) * skin.grow, (0.62 - 0.16 * i) * fade, true);
      }
    }
    for (const side of [-1, 1]) {
      const x = h.x - dx * 20 - dy * 20 * side;
      const y = h.y - dy * 20 + dx * 20 * side;
      g.fxs.draw("streak", "under", x, y, R.heading, 112, 18, JET, 0.96);
      g.fxs.draw("streak", "under", x, y, R.heading, 76, 6, ICE, 1);
    }
    const tail = R.segs[R.segs.length - 1];
    const x = tail.x - Math.cos(tail.ang) * 56;
    const y = tail.y - Math.sin(tail.ang) * 56;
    g.fxs.draw("streak", "under", x, y, tail.ang, 160, 40, JET, 0.94);
    g.fxs.draw("streak", "under", x, y, tail.ang, 100, 13, ICE, 1);
  }
}
