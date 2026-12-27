import { VALKYRIE } from "../config/ultimate";
import { dist2, segDist } from "../gameplay/math";
import type { Enemy, Game } from "./Game";

type Zone = Game["zones"][number];
const cuts = VALKYRIE.cuts;
const duration = cuts[cuts.length - 1].at;

export interface RiftCombo {
  target: Enemy;
  aim: number;
  next: number;
  damage: number;
  chillOnce?: Set<number>;
}

/** 跟随同一轮的战斗时钟。换场、清靶时与其他延时攻击一起清空。 */
export function startRift(g: Game, target: Enemy, aim: number, damage: number, area: number, credit: string, chillOnce?: Set<number>) {
  const r = VALKYRIE.radius * area;
  g.zones.push({
    kind: "valkyrie", credit, x: target.x, y: target.y, r, t: duration, dps: 0, color: "#ffdc60",
    rift: { target, aim, next: 0, damage, chillOnce },
  });
  g.fxs.emit("wbLock", "under", target.x, target.y, {
    w0: r * 1.1, w1: r * 0.6, life: duration, rot: aim, color: 0x75fff9, alpha: 0.72,
  });
}

/** 青、紫两道薄刃交错停留，最后一刀沿金色切线劈开整圈。 */
function drawCut(g: Game, z: Zone, a: number, i: number, finish: boolean) {
  const { x, y, r } = z, fx = g.fxs;
  const reduced = g.settings.reduceMotion;
  const length = 2 * r;
  const color = finish ? 0xffcf4d : i ? 0xbe82ff : 0x4eefff;
  const life = finish ? .24 : duration - cuts[i].at + .15;
  fx.emit("spark", "over", x, y, {
    rot: a, w0: length, w1: length * 1.15, h0: finish ? 26 : 16, h1: 1, color, life,
  });
  fx.emit("beam", "over", x, y, {
    rot: a, w0: length, w1: length * .93, h0: finish ? 9 : 5, h1: 1, color: 0xffffff, life: life * .78,
  });
  if (finish) {
    fx.ring(x, y, color, reduced ? r : r * .5, r, .21, .7);
    for (const side of [-1, 1]) {
      fx.emit("slash", "over", x, y, {
        rot: a + side * Math.PI / 2, w0: length, w1: length, h0: r, h1: length,
        vx: reduced ? 0 : side * Math.cos(a) * r * 2, vy: reduced ? 0 : side * Math.sin(a) * r * 2,
        color, life: .23, alpha: .85,
      });
    }
  }
  if (reduced || !g.quality.profile.softGlow) return;
  const dx = Math.cos(a), dy = Math.sin(a);
  fx.emit("star", "over", x - dx * r, y - dy * r, {
    rot: a, vx: dx * length / .075, vy: dy * length / .075, w0: 54, w1: 20, color, life: .075,
  });
  if (!finish) return;
  for (let j = 0; j < 8; j++) {
    const angle = a + j * Math.PI / 4;
    fx.emit("shard", "over", x, y, {
      rot: angle, vr: j % 2 ? -6 : 6, vx: Math.cos(angle) * r * 4, vy: Math.sin(angle) * r * 4,
      w0: 16, w1: 1, h0: 8, h1: 1, life: .24, color: j % 2 ? 0x85fffb : 0xffec92,
    });
  }
}

/** 两次交叉线斩都穿过主目标，终斩打满圆面。主目标阵亡或瞬移时留在上一个命中点。 */
export function tickRift(g: Game, z: Zone) {
  const combo = z.rift!;
  const { target, aim, damage, chillOnce } = combo;
  const zones = g.zones;
  if (!target.dead && dist2(target.x, target.y, z.x, z.y) <= z.r ** 2) {
    z.x = target.x;
    z.y = target.y;
  }
  const { x, y, r } = z;
  // 单帧跨过多个出刀时刻也逐刀结算，不用真实时间的定时器。
  while (combo.next < cuts.length && duration - z.t + 1e-8 >= cuts[combo.next].at) {
    const i = combo.next++, cut = cuts[i], finish = i === cuts.length - 1;
    const a = aim + cut.angle, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    drawCut(g, z, a, i, finish);
    const enemies = g.enemies;
    for (let n = 0, count = enemies.length; n < count && n < enemies.length; n++) {
      const e = enemies[n];
      if (e.dead || (e.armT ?? 0) > 0 || dist2(e.x, e.y, x, y) > (r + e.r) ** 2) continue;
      if (!finish && segDist(e.x, e.y, x - dx, y - dy, x + dx, y + dy) > r * .19 + e.r) continue;
      g.hurtEnemy(e, damage * cut.damage * (chillOnce && e.boss ? 1.4 : 1), {
        src: "valkyrie", credit: z.credit, fromX: x - dx, fromY: y - dy,
        freeze: chillOnce && !e.boss ? 1 : 0, chill: 2, chillOnce,
      });
      if (zones !== g.zones) return;
    }
  }
  if (combo.next === cuts.length) z.t = 0;
}
