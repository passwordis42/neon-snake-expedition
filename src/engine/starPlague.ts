import { hasTrait } from "../gameplay/superTraits";
import { TAU } from "../gameplay/math";
import type { Game, Seg, Enemy } from "./Game";

const GOLD = 0xffd163, CYAN = 0x47edff, LIME = 0xb6ff62, MAGENTA = 0xff61d3;
type Area = Game["zones"][number];

/** 副炮有独立的蓝白电轨，沿实际弹道向前逐段点亮。 */
export function lightRails(g: Game, x: number, y: number, aim: number, range: number): void {
  const ux = Math.cos(aim), uy = Math.sin(aim);
  const still = g.settings.reduceMotion;
  const gap = g.quality.profile.softGlow ? 94 : 144;
  for (let d = 44; d < Math.min(900, range); d += gap) {
    g.fxs.emit("novaRail", "over", x + d * ux, y + d * uy, {
      rot: aim, vx: still ? 0 : 144 * ux, vy: still ? 0 : 144 * uy,
      w0: 33, w1: 18, h0: 35, h1: 18, color: CYAN, life: 0.45, delay: still ? 0 : d / 4200,
    });
  }
}

/** 伴星沿爆心与次目标之间划出双尖星芒，保留原弹道的瞬时命中。 */
export function novaSatellite(g: Game, x: number, y: number, e: Enemy, reach: number): void {
  const angle = Math.atan2(e.y - y, e.x - x);
  const d = Math.hypot(e.x - x, e.y - y);
  g.fxs.emit("beam", "under", x, y, { ax: 0, w0: d, h0: 16, h1: 3, color: GOLD, rot: angle, life: 0.52 });
  g.fxs.emit("star", "over", e.x, e.y, {
    w0: 60 * reach, w1: 206 * reach, rot: angle, vr: g.settings.reduceMotion ? 0 : 0.8,
    color: 0xffeb98, delay: 0.08, life: 0.5,
  });
  g.fxs.emit("star", "over", e.x, e.y, {
    w0: 78 * reach, w1: 140 * reach, rot: angle + Math.PI / 4, color: MAGENTA, delay: 0.12, life: 0.42,
  });
}

function drawCorona(g: Game, z: Area, time: number, detail: boolean): void {
  const { x, y, r } = z;
  const k = Math.min(1, z.t * 3);
  // 暗色裂痕、分段能量带和向外脉冲的冠冕标出整个辐射范围。
  g.fxs.draw("scorch", "ground", x, y, 0, 2*r, 2*r, 0x301229, 0.8*k);
  g.fxs.draw("shock", "under", x, y, 0, 2.05*r, 2.05*r, 0xff7f31, 0.55*k);
  g.fxs.draw("star", "under", x, y, time * 0.4, r*1.5, r*1.5, GOLD, 0.84*k);
  const d = r * (0.67 + 0.07 * Math.sin(time * 6));
  for (let i = 0; i < (detail ? 8 : 4); i++) {
    const a = i * TAU / (detail ? 8 : 4) + time * 0.25;
    g.fxs.draw("novaRail", "under", x+Math.cos(a)*d, y+Math.sin(a)*d, a, r*0.42, r*0.52, GOLD, 0.86*k);
    if (detail) g.fxs.draw("spark", "under", x+Math.cos(a)*r*0.38, y+Math.sin(a)*r*0.38, a, r*0.5, 6, MAGENTA, k);
  }
}

function drawCollapse(g: Game, z: Area, time: number, still: boolean): void {
  const { x, y, r } = z;
  const remaining = Math.max(0, z.t / 0.4);
  const arm = still ? 1.8 * r : (1.2 + 2 * remaining) * r;
  g.fxs.draw("novaPull", "ground", x, y, -time * 4.6, arm, arm, 0xb76bff, 0.86);
  g.fxs.draw("novaPull", "under", x, y, -time * 4.6 + 0.22, arm * 0.72, arm * 0.72, 0xff89eb, 0.84);
  g.fxs.draw("ring", "under", x, y, 0, 2.2*r, 2.2*r, 0xc197ff, 0.25);
  g.fxs.draw("core", "ground", x, y, 0, r*0.55, r*0.55, 0x10051e, 0.96);
  g.fxs.draw("ring", "under", x, y, 0, r*0.48, r*0.48, 0xefd4ff, 1);
  const d = r * (still ? 0.86 : 0.26 + 1.77 * remaining);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 - time * 1.2;
    g.fxs.draw("streak", "under", x+Math.cos(a)*d, y+Math.sin(a)*d, a+Math.PI, r*0.65, 10, 0xe1afff, 0.85);
  }
}

function drawNest(g: Game, z: Area, time: number, detail: boolean): void {
  const { x, y, r } = z;
  const alpha = Math.min(1, z.t * 2.5);
  g.fxs.draw("smoke", "ground", x, y, time * 0.3, r*2.2, r*2.2, 0x56a027, 0.72*alpha);
  g.fxs.draw("sporeCell", "under", x, y, 0, r*0.67, r*0.67, LIME, 0.94*alpha);
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) * TAU / 6;
    const dx = Math.cos(a)*r, dy = Math.sin(a)*r;
    const size = (0.64 + Math.sin(i*3 + time*4)*0.06)*r;
    g.fxs.draw("sporeCell", "under", x+dx*0.53, y+dy*0.53, 0, size, size, 0x88ed3d, 0.52*alpha);
    if (detail) {
      const life = (i * 0.36 + time * 0.85) % 1;
      const dim = 12+17*life;
      g.fxs.draw("bubble", "under", x+dx*0.72, y+dy*0.72-40*life, 0, dim, dim, LIME, Math.sin(life*Math.PI)*alpha);
    }
  }
  g.fxs.draw("bubble", "under", x, y, 0, 2*r, 2*r, 0xb6ff62, 0.38*alpha);
}

// 仅记录实际参与回收的头三/四个敌人的坐标。回流终点每帧跟随炮台或蛇头，换局后自动释放。
interface Intake {
  start: number;
  shield: boolean;
  ends: number[];
}
const intakes = new WeakMap<Seg, Intake>();

export function clearSporeIntake(s: Seg): void {
  intakes.delete(s);
}

export function collectSpore(g: Game, s: Seg, e: Enemy, hit: number): void {
  const shield = hasTrait(s.superTrait, "plague_shield");
  if (!g.run || (!shield && !hasTrait(s.superTrait, "plague_charge")) || hit > (shield ? 4 : 3)) return;
  const flow = intakes.get(s) ?? { shield, start: 0, ends: [] as number[] };
  if (hit === 1) {
    flow.shield = shield;
    flow.start = g.run.runT;
    flow.ends.length = 0;
    intakes.set(s, flow);
  }
  flow.ends.push(e.x, e.y);
}

function drawIntake(g: Game, s: Seg, flow: Intake, still: boolean): void {
  const elapsed = g.run!.runT - flow.start;
  if (elapsed < 0 || elapsed >= 0.68) return;
  const target = flow.shield ? g.run!.segs[0] : s;
  const {x,y} = target;
  const color = flow.shield ? CYAN : GOLD;
  const amount = flow.ends.length / 2;
  const active = flow.shield || amount === 3;
  const k = Math.min(1, elapsed / 0.39);
  const fade = Math.min(1, (0.68-elapsed)*6);
  for (let i = 0; i < (flow.shield ? amount : 3); i++) {
    const a = flow.shield ? (i + 0.5)*TAU/amount : -Math.PI/2 + (i-1) * 0.56 + s.aim;
    const tx = x+Math.cos(a)*37, ty = y+Math.sin(a)*37;
    // 充能需要三个目标。空槽只显示轮廓，不能误报回复成功。
    const filled = i < amount;
    g.fxs.draw("sporeCell", "over", tx, ty, a, 17, 17, color, fade * (filled ? 1 : 0.24));
    if (!active || still || k === 1) continue;
    const dx = tx-flow.ends[i*2], dy = ty-flow.ends[i*2+1];
    const lift = (i%2 ? -1 : 1)*Math.sin(k*Math.PI)*0.16;
    const px = tx - dx*(1-k) - dy*lift, py = ty - dy*(1-k) + dx*lift;
    g.fxs.draw("streak", "over", px, py, Math.atan2(dy,dx), 46, 8, color, 0.87, 0.9);
    g.fxs.draw("sporeCell", "over", px, py, a+k*3, 19, 19, color);
  }
  if (active && (still || k > 0.65)) {
    if (flow.shield) g.fxs.draw("bubble", "over", x, y, 0, 87, 87, CYAN, 0.81*fade);
    else g.fxs.draw("star", "over", x, y, s.aim, 98, 98, GOLD, 0.87*fade);
  }
}

export function drawStarPlague(g: Game): void {
  if (!g.run) return;
  const still = g.settings.reduceMotion;
  const time = still ? 0 : g.run.runT;
  const detail = !still && g.quality.profile.softGlow;
  for (const z of g.zones) {
    if (z.kind === "starbreaker") {
      if (z.blast !== undefined) drawCollapse(g, z, time, still);
      else drawCorona(g, z, time, detail);
    } else if (hasTrait(z.superTrait, "plague_cloud")) drawNest(g, z, time, detail);
  }
  for (const e of g.enemies) {
    if (e.dead) continue;
    if ((e.starMarkT || 0) > 0) {
      const size = 2.7 * e.r + 29 + (still ? 0 : 6 * Math.cos(time*8));
      g.fxs.draw("novaLock", "body", e.x, e.y, 0, size+5, size+5, 0x260718, 0.9);
      g.fxs.draw("novaLock", "over", e.x, e.y, 0, size, size, 0xff67b4, 1);
    }
    if ((e.plagueSlowT || 0) > 0) {
      const size = e.r * 2.55 + 23;
      const angle = 0.12*Math.sin(time*5+e.id);
      g.fxs.draw("sporeWeb", "body", e.x, e.y, angle, size+4, size+4, 0x082421, 0.96);
      g.fxs.draw("sporeWeb", "over", e.x, e.y, angle, size, size, 0x5dff94, 0.96);
    }
    if (e.plagueStack && e.infection?.src === "plague") {
      const k = Math.min(1, e.infection.t*3);
      const two = e.plagueStack === 2;
      const y = e.y+e.r+5;
      for (let j=0; j<e.plagueStack; j++) {
        const x = e.x + (two ? (j ? 8 : -8) : 0);
        g.fxs.draw("core", "body", x, y, 0, 19, 19, 0x1d112e, k);
        g.fxs.draw("sporeCell", "over", x, y, time*(j ? -1 : 1), 19, 19, two ? 0xeb8bff : LIME, k);
      }
    }
  }
  for (const s of g.run.segs) {
    if (s.paralyzed) continue;
    if (hasTrait(s.superTrait, "plague_charge") || hasTrait(s.superTrait, "plague_shield")) {
      const flow = intakes.get(s);
      if (flow) drawIntake(g, s, flow, still);
    } else if (hasTrait(s.superTrait, "star_satellite")) {
      // 未命中其他敌人时，保持两颗伴星在炮口两侧的待发姿态。
      for (let i = 0; i < 2; i++) {
        const a = time*2.4 + i*Math.PI;
        const x = s.x+Math.cos(a)*39, y = s.y+Math.sin(a)*39;
        g.fxs.draw("star", "over", x, y, a, 27, 27, GOLD);
        if (detail) g.fxs.draw("streak", "over", x, y, a+Math.PI/2, 22, 6, MAGENTA, 0.8, 0.85);
      }
    }
  }
}
