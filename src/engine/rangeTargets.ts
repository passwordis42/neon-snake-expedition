import { BOSSES } from "../config/campaign";
import { ENEMY } from "../config/enemies";
import { ARENA } from "../config/movement";
import { clamp, circlesHit } from "../gameplay/math";
import type { Enemy, Game } from "./Game";

export const RANGE_TARGET_CAP = 50;
export const RANGE_TARGETS: { id: string; name: string }[] = [
  { id: "dummy", name: "无限训练靶" },
  ...Object.entries(ENEMY).map(([id, def]) => ({ id, name: def.name })),
  ...BOSSES.map((def, i) => ({ id: "boss" + i, name: "首领 · " + def.name })),
];

type Point = { x: number; y: number };

// 从指定落点向外逐圈补空位。反复点同一位置也能摆出可重复的穿透、连锁和爆炸阵型。
const offsets: Point[] = [];
for (let y = -10; y <= 10; y++) {
  for (let x = -10; x <= 10; x++) offsets.push({ x, y });
}
offsets.sort((a, b) => (a.x*a.x + a.y*a.y) - (b.x*b.x + b.y*b.y));

/** 静止时也要展开多节敌人的身体。按 moveWorm 的每节 6 帧间隔补齐开场轨迹。 */
function layOutBody(e: Enemy, origin: Point): void {
  if (!e.segs?.length) return;
  const n = e.segs.length * 6;
  const radius = e.boss ? 66 : 36;
  const dx = e.x > origin.x + 310 ? -1 : 1;
  const dy = e.y > origin.y ? -1 : 1;
  e.trail = Array.from({ length: n + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / n);
    return {
      x: clamp(e.x + dx * radius * Math.sin(a), e.r, ARENA.width - e.r),
      y: clamp(e.y + dy * radius * (1 - Math.cos(a)), e.r, ARENA.height - e.r),
    };
  });
  e.segs.forEach((s, i) => Object.assign(s, e.trail![n - (i + 1) * 6]));
}

export function spawnRangeTargets(g: Game, kind: string, count: number, distance: number, at?: Point): number {
  const origin = g.run?.segs[1];
  if (!origin || !RANGE_TARGETS.some(t => t.id === kind)) return 0;
  const boss = BOSSES.findIndex((_, i) => kind === "boss" + i);
  // 首领部件、二阶段与预警共用一个主目标。
  if (boss >= 0 && g.enemies.some(e => e.boss && !e.dead)) return 0;
  const wanted = Math.min(Math.floor(count), RANGE_TARGET_CAP - g.enemies.length, boss >= 0 ? 1 : Infinity);
  const center = at ?? { x: origin.x + distance, y: origin.y };
  if (!(wanted > 0) || !Number.isFinite(center.x) || !Number.isFinite(center.y)) return 0;
  const type = kind === "dummy" ? "tank" : kind;
  const r = boss >= 0 ? BOSSES[boss].radius : ENEMY[type].r;
  const step = Math.max(36, 2 * r + 6);
  const x0 = clamp(center.x, r, ARENA.width - r);
  const y0 = clamp(center.y, r, ARENA.height - r);
  let added = 0;
  for (const offset of offsets) {
    if (added >= wanted) break;
    const x = x0 + offset.x * step, y = y0 + offset.y * step;
    if (x < r || y < r || x > ARENA.width - r || y > ARENA.height - r) continue;
    if (!at && (x < origin.x - 170 + r || x > origin.x + 420 - r || Math.abs(y - origin.y) > 185 - r)) continue;
    if (g.enemies.some(e => !e.dead && circlesHit(x, y, r + 2, e.x, e.y, e.r))) continue;
    const index = g.enemies.length;
    if (boss >= 0) g.spawnBoss(boss);
    else g.spawnEnemy(type, false, { x, y });
    const e = g.enemies[index];
    if (!e) break;
    // 正常出怪会避开蛇头。测试允许贴身放置，以验证地雷、环刃等近距离武器。
    Object.assign(e, { x, y, ang: Math.atan2(origin.y - y, origin.x - x), armT: 0, noLoot: true });
    if (kind === "dummy") e.rangeDummy = true;
    layOutBody(e, origin);
    if (e.boss) g.updateBossParts(0);
    added++;
  }
  return added;
}
