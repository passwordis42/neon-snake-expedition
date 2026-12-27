/** 掩体战术：敌人的索敌、绕路、包抄与投弹，以及山洞的停留、封口和放烟。Game 只负责调用。 */

import { BRACE, BULKY_ROOM, CAVE, GAS, HUNT, PRESS } from "../config/caves";
import { ARENA } from "../config/movement";
import { GRASS } from "../config/terrain";
import { breachPoints, caveAt, caveGap, caveStage, heatCaves, insideCave, openMouths, pickBombMouth, pickPressers, setPlug, type Cave } from "../gameplay/caves";
import { TAU, clamp, dist } from "../gameplay/math";
import { NavGrid } from "../gameplay/nav";
import { clearPath, pushOutOfWalls, rockNear, wallBetween, type WallPush } from "../gameplay/terrain";
import { heatMods } from "../gameplay/r4";
import { scaleDmgR5 } from "../gameplay/r5";
import { canStartStrike, strike } from "./foes";
import type { Enemy, Game, Seg } from "./Game";

export interface FoeNav {
  t: number;
  clear: boolean;
  wx: number;
  wy: number;
  /** 连续看不见目标的时间 */
  blind: number;
  lob: number;
}

export interface Guide {
  /** 移动方向 */
  ux: number;
  uy: number;
  /** 到目标的直线距离 */
  d: number;
  /** 目标位置，瞄准用 */
  x: number;
  y: number;
}

const PHASING = new Set(["ghost", "worm"]);
const BULKY = new Set(["tank", "shielder"]);
/** 会绕到前面包抄的轻型敌人；重甲、举盾卫只从后面追，不堵蛇头 */
const FLANKERS = new Set(["grunt", "runner", "mini", "splitter"]);
/** 靠贴身伤人的敌人，在岩边要排队围攻 */
const MELEE = new Set(["headhunter", "grunt", "runner", "mini", "splitter", "tank", "shielder", "charger", "leech", "jammer", "elite_commander"]);

export class Tactics {
  /** 蛇头所在的有顶盖山洞 */
  cave: Cave | null = null;
  /** 敌人已经跟丢，只会去洞口守着 */
  lost = false;
  /** 当前能被追击的蛇节：正常是蛇头，蛇头进洞后是还露在外面的那一节 */
  mark: Seg | null = null;
  lastSeen = { x: 0, y: 0 };
  private grid = new NavGrid();
  private main = this.grid.field();
  private flank = this.grid.field();
  private gather = [{ x: 0, y: 0, a: 0 }];
  private refresh = 0;
  private odd = false;
  /** 首领在场时小怪不绕前包抄，压迫交给首领 */
  private boss = false;
  private lobGap = 0;
  /** 蛇头在岩边或洞里，退路被岩体挡掉一部分 */
  private tight = false;
  private pressers = new Set<number>();
  private pressT = 0;

  reset(): void {
    this.cave = null;
    this.lost = false;
    this.mark = null;
    this.refresh = 0;
    this.lobGap = 0;
    this.tight = false;
    this.pressers.clear();
    this.pressT = 0;
  }

  update(g: Game, dt: number): void {
    const R = g.run!;
    const h = R.segs[0];
    const T = g.terrain;
    this.boss = g.enemies.some((e) => e.boss && !e.dead);
    for (const c of T.caves) if (this.boss && !c.ruined) this.collapse(g, c);
    for (const s of R.segs) {
      s.cover = !!caveAt(T, s.x, s.y);
      s.brace = !s.cover && rockNear(T, s.x, s.y, s.radius + BRACE.gap);
    }
    this.cave = h.cover ? caveAt(T, h.x, h.y) : null;
    if (g.phase === "fight" || (g.phase === "cleanup" && g.pickupT === undefined && g.pocket?.returnT === undefined)) this.tickCaves(g, dt);

    const covered = !!this.cave;
    const bare = covered ? null : h;
    if (this.lost !== !bare) this.refresh = 0;
    this.lost = !bare;
    this.mark = bare || h;
    if (!covered) this.lastSeen = { x: h.x, y: h.y };
    this.lobGap = Math.max(0, this.lobGap - dt);
    this.tight = covered || rockNear(T, h.x, h.y, PRESS.gap);
    this.pressT -= dt;
    if (this.tight && this.pressT <= 0) {
      this.pressT = PRESS.refresh;
      this.pressers = pickPressers(g.enemies.filter((e) => !e.dead && !e.boss && MELEE.has(e.type)), h.x, h.y, this.pressers);
    }
    this.refresh -= dt;
    if (this.refresh <= 0 && g.enemies.length) {
      this.refresh = HUNT.refresh / 2;
      this.odd = !this.odd;
      this.flood(g);
    }
  }

  /** 两张流场轮流刷新：一张直追，一张去蛇头前方或另一个洞口。 */
  private flood(g: Game): void {
    const R = g.run!;
    const T = g.terrain;
    this.grid.sync(T);
    if (this.lost && this.cave) {
      this.gather = openMouths(this.cave).map((m) => ({ x: m.x + Math.cos(m.ang) * HUNT.gather, y: m.y + Math.sin(m.ang) * HUNT.gather, a: m.ang }));
      const p = this.gather[this.odd ? 0 : this.gather.length - 1];
      this.grid.flood(this.odd ? this.main : this.flank, p.x, p.y);
      return;
    }
    const m = this.mark!;
    if (this.odd) this.grid.flood(this.main, m.x, m.y);
    else {
      const ahead = m.kind === "head" ? HUNT.flankAhead : 0;
      this.grid.flood(this.flank, clamp(m.x + Math.cos(R.heading) * ahead, 60, ARENA.width - 60), clamp(m.y + Math.sin(R.heading) * ahead, 60, ARENA.height - 60));
    }
  }

  nav(e: Enemy): FoeNav {
    return (e.nav ||= { t: (e.id % 8) * 0.02, clear: true, wx: e.x, wy: e.y, blind: 0, lob: HUNT.lobEvery * (0.4 + (e.id % 5) * 0.15) });
  }

  /** 岩边贴身的名额满了，这只敌人要在外圈等位：不靠近，也不扑击、不践踏。 */
  waits(e: Enemy): boolean {
    return this.tight && !e.boss && MELEE.has(e.type) && !this.pressers.has(e.id);
  }

  /** 给出这只敌人此刻该往哪走、目标在哪。能直走就直走，被挡住就沿流场绕。 */
  guide(g: Game, e: Enemy, dt: number): Guide {
    const at = this.chase(g, e, dt);
    if (!this.waits(e)) return at;
    const h = g.run!.segs[0];
    const dx = h.x - e.x;
    const dy = h.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > PRESS.ring + PRESS.slack) return at;
    // 站定时仍朝着蛇头；距离报得很远，冲锋者就不会起冲
    const go = d < PRESS.ring ? -1 : 0.02;
    return { ux: (dx / d) * go, uy: (dy / d) * go, d: 1e4, x: at.x, y: at.y };
  }

  private chase(g: Game, e: Enemy, dt: number): Guide {
    const n = this.nav(e);
    // 清场时包抄点可能隔着墙，改走追击路线。失去视野时仍分守洞口。
    const flank = (g.phase !== "cleanup" || this.lost) && !this.boss && FLANKERS.has(e.type) && e.id % HUNT.flankMod === 1;
    const m = this.mark!;
    let tx = m.x;
    let ty = m.y;
    if (this.lost && !e.boss) {
      if (this.cave && insideCave(this.cave, e.x, e.y)) {
        tx = g.run!.segs[0].x;
        ty = g.run!.segs[0].y;
      } else {
        const p = this.gather[flank ? this.gather.length - 1 : 0];
        // 守在洞口两侧，正前方留一条出洞的路
        const side = Math.floor(e.id / HUNT.flankMod) % 2 ? 1 : -1;
        const a = p.a + side * (HUNT.guardAng + Math.sin(g.time * 0.5 + e.id * 2.4) * 0.15);
        const far = HUNT.gather + (e.id % 4) * 36;
        tx = p.x + Math.cos(a) * far - Math.cos(p.a) * HUNT.gather;
        ty = p.y + Math.sin(a) * far - Math.sin(p.a) * HUNT.gather;
      }
    }
    if (!this.lost && g.run!.char === "neon" && !e.boss && e.id % 3 === 0 && g.ghosts.length) {
      const lure = g.ghosts[Math.floor(g.ghosts.length*0.3)];
      if (dist(lure.x,lure.y,e.x,e.y) < 300) {
        tx = lure.x;
        ty = lure.y;
      }
    }
    const dx = tx - e.x;
    const dy = ty - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (e.boss || PHASING.has(e.type)) return { ux: dx / d, uy: dy / d, d, x: tx, y: ty };
    const w = this.waypoint(g, e, n, tx, ty, flank ? this.flank : this.main, dt);
    const wd = Math.hypot(w.x - e.x, w.y - e.y) || 1;
    // 到了守候点就停下，别原地抖
    const hold = this.lost && d < 26 ? 0.05 : BULKY.has(e.type) && rockNear(g.terrain, e.x, e.y, BULKY_ROOM + 4) ? HUNT.bulkySlow : 1;
    return { ux: ((w.x - e.x) / wd) * hold, uy: ((w.y - e.y) / wd) * hold, d, x: tx, y: ty };
  }

  /** 大块头挤不进岩体边上，给贴岩走的蛇留一条缝。 */
  keepRoom(g: Game, e: Enemy): void {
    if (!BULKY.has(e.type)) return;
    const p = pushOutOfWalls(g.terrain, e.x, e.y, BULKY_ROOM, true);
    const d = dist(p.x, p.y, e.x, e.y);
    if (d < 0.01) return;
    const k = Math.min(1, 6 / d);
    e.x += (p.x - e.x) * k;
    e.y += (p.y - e.y) * k;
  }

  /** 去任意一点的下一步方向，给不直奔蛇头的敌人用。 */
  heading(g: Game, e: Enemy, tx: number, ty: number): number {
    const n = this.nav(e);
    if (n.clear || clearPath(g.terrain, e.x, e.y, tx, ty, e.r * 0.8)) return Math.atan2(ty - e.y, tx - e.x);
    return Math.atan2(n.wy - e.y, n.wx - e.x);
  }

  private waypoint(g: Game, e: Enemy, n: FoeNav, tx: number, ty: number, field: Uint16Array, dt: number): { x: number; y: number } {
    n.t -= dt;
    if (n.t <= 0) {
      n.t = HUNT.sightEvery;
      n.clear = clearPath(g.terrain, e.x, e.y, tx, ty, Math.min(30, e.r * 0.9));
      if (!n.clear) {
        const p = this.grid.next(g.terrain, field, e.x, e.y, Math.min(30, e.r * 0.8));
        n.wx = p ? p.x : tx;
        n.wy = p ? p.y : ty;
      }
    }
    return n.clear ? { x: tx, y: ty } : { x: n.wx, y: n.wy };
  }

  /** 远程敌人能否看到目标：进洞即丢失，草丛只藏蛇头。 */
  sees(g: Game, e: Enemy, d: number): boolean {
    if (this.lost && !e.boss) return false;
    const m = this.mark!;
    if (m.kind === "head" && g.footing.hidden && d > GRASS.sight) return false;
    return !wallBetween(g.terrain, e.x, e.y, m.x, m.y);
  }

  /** 看不见蛇的射手往最后看见的位置投弹，落点有预警，离开原地就躲得掉。 */
  lob(g: Game, e: Enemy, dt: number, sees: boolean): void {
    if (!g.run || g.run.wave < 5) return;
    const n = this.nav(e);
    n.lob -= dt;
    n.blind = sees ? 0 : n.blind + dt;
    const p = this.lastSeen;
    if (n.blind < HUNT.lobAfter || n.lob > 0 || this.lobGap > 0 || dist(e.x, e.y, p.x, p.y) > HUNT.lobRange || !canStartStrike(g)) return;
    n.lob = HUNT.lobEvery;
    this.lobGap = HUNT.lobGap;
    strike(g, p.x, p.y, HUNT.lobR, HUNT.lobWarn, e.dmg, 0xff4d9a, "投掷弹", { shell: true });
    g.fxs.flash(e.x, e.y, 0xff8ac0, 50, 0.12);
  }

  /** 敌弹飞进顶盖下就被挡掉。 */
  stopsShot(g: Game, x: number, y: number): boolean {
    return !!caveAt(g.terrain, x, y);
  }

  /** 蛇头撞上打不碎的岩体。返回 true 表示已处理，后续的出击撞停也可以接在这里。 */
  headBlocked(g: Game, hit: WallPush, dashing: boolean): boolean {
    if (!hit.wall?.indestructible) return false;
    const h = g.run!.segs[0];
    const a = g.run!.heading;
    const along = Math.cos(a) * -hit.ny + Math.sin(a) * hit.nx;
    const slide = (along >= 0 ? 1 : -1) * (1 - Math.abs(along)) * (dashing ? 3.2 : 2);
    h.x = clamp(hit.x - hit.ny * slide, ARENA.margin, ARENA.width - ARENA.margin);
    h.y = clamp(hit.y + hit.nx * slide, ARENA.margin, ARENA.height - ARENA.margin);
    g.noteFirstToast("rock");
    if (Math.random() < (dashing ? 0.7 : 0.2)) g.fxs.sparks(h.x - hit.nx * h.radius, h.y - hit.ny * h.radius, 0xffe0b0, dashing ? 4 : 1, 260);
    return true;
  }

  // ---- 山洞 ----

  private tickCaves(g: Game, dt: number): void {
    const R = g.run!;
    const h = R.segs[0];
    const caves = g.terrain.caves;
    const before = this.cave ? caveStage(this.cave) : "quiet";
    heatCaves(caves, this.cave, dt);
    if (this.cave) {
      g.noteFirstToast("cave");
      if (before === "quiet" && caveStage(this.cave) === "alarm") {
        g.showBanner("位置暴露，洞口要被炸了");
        g.audio.warn();
      }
    }
    for (const c of caves) {
      if (c.ruined) continue;
      const here = c === this.cave;
      if (here && c.target < 0 && c.gasT <= 0 && c.heat >= CAVE.bombAt && openMouths(c).length > 1 && canStartStrike(g)) {
        c.target = pickBombMouth(c, h.x, h.y, R.segs);
        if (c.target >= 0) {
          const m = c.mouths[c.target];
          c.bombT = CAVE.bombWarn;
          strike(g, m.x, m.y, CAVE.bombR, CAVE.bombWarn, CAVE.bombDmg * scaleDmgR5(R.wave), 0xff5a2c, "洞口爆破", { shell: true });
        }
      }
      if (c.target >= 0 && (c.bombT -= dt) <= 0) {
        const m = c.mouths[c.target];
        c.target = -1;
        if (!R.segs.some((s) => dist(s.x, s.y, m.x, m.y) < m.r)) {
          setPlug(m, true);
          c.plugT = CAVE.plugT;
          c.gasX = m.x;
          c.gasY = m.y;
          g.fxs.smoke(m.x, m.y, 0x8a8076, 12, 90, 0.6, 1.1);
        }
      }
      for (const m of c.mouths) if (m.plugged && m.plug.filter((w) => w.hp > 0).length < 3) m.plugged = false;
      if (here && c.heat >= CAVE.gasAt && c.gasT <= 0) this.startGas(g, c);
      if (c.gasT > 0) this.tickGas(g, c, dt);
      if (c.plugT > 0 && !here && (c.plugT -= dt) <= 0) for (const m of c.mouths) if (m.plugged) {
        setPlug(m, false);
        g.fxs.smoke(m.x, m.y, 0x8a8076, 8, 70, 0.5, 0.8);
      }
    }
  }

  private startGas(g: Game, c: Cave): void {
    c.gasT = 0.01;
    c.gasTick = 0;
    if (!c.mouths.some((m) => m.plugged)) {
      // 没炸成洞口时从离蛇头最远的洞口放烟，留出逃生方向
      const h = g.run!.segs[0];
      const m = [...c.mouths].sort((a, b) => dist(b.x, b.y, h.x, h.y) - dist(a.x, a.y, h.x, h.y))[0];
      c.gasX = m.x;
      c.gasY = m.y;
    }
    g.showBanner("毒烟灌进来了，从另一头出去");
    g.audio.warn();
  }

  /** 毒烟从被炸的一侧推进，停留越久越疼；蛇头出洞并冷却后散去。 */
  private tickGas(g: Game, c: Cave, dt: number): void {
    const R = g.run!;
    if (c === this.cave) c.gasT += dt;
    else if (c.heat < CAVE.alarmAt) {
      c.gasT = 0;
      return;
    }
    c.gasTick -= dt;
    if (c.gasTick > 0) return;
    c.gasTick = CAVE.gasTick;
    const reach = this.gasReach(c);
    const amp = heatMods(R.heat).enemyDmg;
    for (const seg of R.segs) {
      if (!seg.cover || dist(seg.x, seg.y, c.gasX, c.gasY) > reach || !insideCave(c, seg.x, seg.y)) continue;
      const rate = seg.kind === "head" ? CAVE.gasHead + CAVE.gasHeadRamp * c.gasT : CAVE.gasBody;
      g.hurtSeg(seg, seg.maxHp * rate * CAVE.gasTick * amp + seg.armor, GAS, true);
    }
  }

  gasReach(c: Cave): number {
    return 60 + c.gasT * CAVE.gasSpeed;
  }

  /** 首领登场震塌顶盖，洞壁裂成几段断墙：能当掩体，但不再是会被两头堵住的走廊。 */
  private collapse(g: Game, c: Cave): void {
    c.ruined = true;
    c.heat = c.gasT = c.plugT = 0;
    c.target = -1;
    for (const m of c.mouths) setPlug(m, false);
    const walls = g.terrain.rocks.find((r) => r.cave === c.id)?.walls || [];
    for (const p of breachPoints(c)) for (const w of walls) if (dist(w.x + w.w / 2, w.y + w.h / 2, p.x, p.y) < CAVE.breachR) w.hp = 0;
    for (const n of c.nodes) {
      g.fxs.smoke(n.x, n.y, 0x6b6660, 4, n.r, 0.5, 1);
      g.fxs.shards(n.x, n.y, 0x8a8480, 5, 220, 12);
    }
  }

  /** 洞内状态：烟、停留计时圈、被锁定的洞口。 */
  draw(g: Game): void {
    const h = g.run?.segs[0];
    if (!h) return;
    let braced = false;
    for (const s of g.run!.segs) if (s.brace) {
      g.dangerFx.circle(s.x, s.y, s.radius + 3);
      braced = true;
    }
    if (braced) g.dangerFx.stroke({ width: 2.5, color: 0xffe0b0, alpha: 0.6 });
    for (const c of g.terrain.caves) {
      if (c.ruined || c.gasT <= 0) continue;
      const reach = this.gasReach(c);
      for (const [i, j] of c.edges) {
        const a = c.nodes[i];
        const b = c.nodes[j];
        const n = Math.max(1, Math.round(dist(a.x, a.y, b.x, b.y) / 70));
        for (let k = 0; k <= n; k++) {
          const x = a.x + ((b.x - a.x) * k) / n;
          const y = a.y + ((b.y - a.y) * k) / n;
          const near = clamp((reach - dist(x, y, c.gasX, c.gasY)) / 90, 0, 1);
          if (near <= 0) continue;
          const w = a.r * 2.3;
          const q = g.time * 0.7 + i * 1.7 + k;
          g.fxs.draw("smoke", "over", x + Math.sin(q) * 14, y + Math.cos(q * 0.8) * 12, q * 0.3, w, w, 0xa6d84a, 0.3 * near);
        }
      }
    }
    const c = this.cave;
    if (!c) return;
    const k = clamp(c.heat / CAVE.gasAt, 0, 1);
    const color = c.heat < CAVE.alarmAt ? 0x5dffb0 : c.heat < CAVE.gasAt ? 0xffc23d : 0xff3355;
    g.dangerFx.circle(h.x, h.y, 42).stroke({ width: 5, color: 0x05070c, alpha: 0.6 });
    g.dangerFx.moveTo(h.x, h.y - 42).arc(h.x, h.y, 42, -Math.PI / 2, -Math.PI / 2 + TAU * k).stroke({ width: 5, color, alpha: 0.95 });
  }

  /** 顶盖透明度：蛇头在里面几乎全透，只有身子或敌人在里面时半透。 */
  roofAlpha(g: Game, c: Cave): number {
    if (c.ruined) return 0;
    if (c === this.cave) return 0.07;
    if (g.run?.segs.some((s) => s.cover && caveGap(c, s.x, s.y) < 0)) return 0.42;
    return g.enemies.some((e) => !e.dead && insideCave(c, e.x, e.y)) ? 0.5 : 1;
  }
}
