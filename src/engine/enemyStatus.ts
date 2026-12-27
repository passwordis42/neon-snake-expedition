import type { Enemy, Game } from "./Game";
import { CHILL, controlImmune } from "../gameplay/chill";
import { FLAMES } from "./statusArt";

/** 接触火焰只产生短暂余焰。武器灼烧由已有的 poisonT 计时，毒环用独立的 infection。 */
export function fireContact(src?: string, flame = false, dot = false): number {
  if (src === "fire" || src === "vent" || src === "lava" || src === "dragon") return dot ? 0.14 : 0.26;
  return !dot && (flame || src === "flamer") ? 0.26 : 0;
}

function inView(g: Game, e: Enemy): boolean {
  const margin = e.r + 78;
  return Math.abs(e.x - g.cam.x) <= g.viewW / (2 * g.zoom) + margin &&
    Math.abs(e.y - g.cam.y) <= g.viewH / (2 * g.zoom) + margin;
}

/** 仅状态结束或击碎时调用，不能在渲染循环中反复发射。 */
export function shatterIce(g: Game, e: Enemy): void {
  if (g.settings.reduceMotion || e.boss || e.mind?.phase === "fade" || !inView(g, e)) return;
  const n = g.quality.profile.softGlow ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const a = e.id * 0.47 + i * 2 * Math.PI / n;
    const dx = Math.cos(a), dy = Math.sin(a);
    g.fxs.emit("shard", "status", e.x + dx * e.r, e.y + dy * e.r, {
      vx: dx * 105, vy: dy * 105 - 14, rot: a, vr: i % 2 ? -7 : 7, drag: 3.8,
      w0: e.r * 0.66, h0: e.r * 0.94, w1: 1, h1: 2, life: 0.23, color: i % 2 ? 0x6bddff : 0xddffff,
    });
  }
}

/** 冰火可以共存。沿敌人位置逐帧绘制，暂停时使用停住的局内时间。 */
export function drawEnemyStatus(g: Game, e: Enemy, width: number): void {
  const fire = Math.max(e.poisonT, e.fireTouchT ?? 0);
  const frozen = e.freezeT > 0;
  const immune = controlImmune(e);
  const slowed = !immune && (e.slowT>0 || (e.plagueSlowT??0)>0 || !!e.chill);
  if ((!immune && !frozen && !slowed && fire <= 0) || e.dead || e.part || e.mind?.phase === "fade" || !inView(g, e)) return;
  const { x, y, boss } = e;
  const fx = g.fxs;
  const reduced = g.settings.reduceMotion;
  const detail = g.quality.profile.softGlow && !reduced;
  const t = (reduced ? 0 : g.run!.runT) + (e.id % 17) * 0.127;
  const size = Math.max(width, 30);
  if (immune) {
    // 解冻后的琥珀色短杠每秒熄灭一格，避开敌人身上的受击区域。
    const left = e.thawT!;
    for (let i = 0; i < CHILL.immune; i++) {
      fx.draw("core", "status", x + (i - 1) * 9, y - size * .54, 0, 9, 4, 0xffc45e,
        .24 + .76 * Math.max(0, Math.min(1, left - i)));
    }
  }
  if (!frozen && slowed) {
    // 减速只画脚下双箭头。差一层冻结时两侧收拢冰棱，低画质也保留轮廓。
    const near=(e.chill??0)>=CHILL.max-1;
    if (near) {
      const pulse=reduced ? 1 : .9+.1*Math.sin(t*10);
      for (const side of [-1,1]) {
        fx.draw("crystal","status",x+side*size*.42,y,-side*.28,size*.31,size*.82,0x8df4ff,pulse);
      }
    } else {
      const cy=y+size*.37;
      for(const offset of [0,5]) g.fx.moveTo(x-6,cy+offset).lineTo(x,cy+offset+3)
        .lineTo(x+6,cy+offset).stroke({width:2,color:0x85d9ff,alpha:.83});
    }
  }
  if (!frozen && e.chill) {
    // 四瓣冰晶逐渐点亮。浅色外沿对应寒霜层数，完整冰壳只在真的冻结后出现。
    const fraction = e.chill / CHILL.max;
    const step = Math.max(8, Math.min(14, size * 0.23));
    const top = y - size * .53;
    if (detail) fx.draw("glow", "under", x, y, 0, size * 1.8, size * 1.8, 0x30bfff, fraction * .48);
    for (let i = 0; i < CHILL.max; i++) {
      const u = i - 1.5, cx = x + step * u, cy = top + u*u * 1.35;
      const charge = Math.min(1, Math.max(0, e.chill - i));
      fx.draw("crystal", "status", cx, cy, u*.18, step*1.2, step*1.4, 0x32688a, .6);
      if (charge) fx.draw("crystal", "status", cx, cy, u*.18, step*1.32, step*1.62, 0xc4fcff, .45 + charge*.55);
    }
  }
  if (frozen) {
    if (detail) fx.draw("glow", "under", x, y, 0, size * 2.3, size * 2.3, 0x15bdff, 0.72);
    if (boss) {
      // 首领仍能行动，在外缘结霜，保留身上的弱点和前摇。
      fx.draw("crystal", "status", x - size * 0.37, y - size * 0.28, 0, 38, 38, 0x90fcff, 0.98);
      fx.draw("crystal", "status", x + size * 0.32, y - size * 0.22, 0.4, 23, 23, 0xc6ffff, 0.94);
    } else {
      const scale = size * 1.38;
      fx.draw("iceShell", "status", x, y, 0, scale, scale, 0xffffff);
      if (e.freezeT < 0.2) fx.draw("iceCrack", "status", x, y, 0, scale, scale, 0xffffff, Math.min(1, (0.2 - e.freezeT) * 8));
      const flake = Math.max(17, size * 0.42);
      fx.draw("crystal", "status", x - size * 0.37, y - size * 0.39, 0, flake, flake, 0xf1ffff);
      if (detail) {
        const glint = size * (0.25 + 0.14 * Math.sin(7 * t));
        fx.draw("star", "status", x + size * 0.35, y - size * 0.31, 0.2, glint, glint, 0xffffff);
      }
    }
  }
  if (fire <= 0) return;
  const alpha = Math.min(1, fire / 0.12);
  const frame = FLAMES[Math.floor(t * 15) % FLAMES.length];
  const span = boss ? 0.65 * size : 1.13 * size;
  const h = span * (frozen ? 0.71 : 0.96);
  const base = y + size * (boss ? 0.31 : frozen ? 0.27 : 0.16);
  if (detail) fx.draw("glow", "under", x, base, 0, span * 2, span * 1.5, 0xff4f08, 0.95 * alpha);
  fx.draw(frame, "status", x, base, 0, span, h, 0xffffff, alpha);
  if (!detail) return;
  for (let i = 0; i < 3; i++) {
    const k = (t * 1.8 + i / 3) % 1;
    const dx = ((i - 1) * 0.32 + 0.08 * Math.sin(6 * k + i)) * span;
    fx.draw("core", "status", x + dx, base - h * (0.22 + k * 0.64), 0.28, 3, 6, 0xffc335, alpha * (1 - k));
  }
}
