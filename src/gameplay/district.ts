import type { PocketId } from "../config/campaign";
import type { RouteId } from "../config/r4";
import { ARENA } from "../config/movement";
import { BARREL, WALL } from "../config/terrain";
import type { Keepout, Terrain } from "./terrain";

export type District = Exclude<RouteId, "rift_zone"> | PocketId;

/** 入口、四方通道和章节机关留空。图案由可破坏的墙、可引爆的罐和可冻结的水池组成。 */
export function layDistrict(t: Terrain, id: District, keep: Keepout[]): void {
  const cx = ARENA.width / 2, cy = ARENA.height / 2;
  function reserve(dx: number, dy: number, r: number) {
    const x = cx + dx, y = cy + dy;
    if (keep.some(k => Math.hypot(k.x - x, k.y - y) < k.r + r)) return false;
    keep.push({ x, y, r });
    return true;
  }
  function wall(dx: number, dy: number, horizontal: boolean, n: number) {
    if (!reserve(dx, dy, n * WALL.long / 2 + 12)) return;
    for (let i = 0; i < n; i++) {
      const offset = WALL.long * (i - (n - 1) / 2);
      const w = horizontal ? WALL.long : WALL.thick, h = horizontal ? WALL.thick : WALL.long;
      const x = cx + dx - w / 2 + (horizontal ? offset : 0);
      const y = cy + dy - h / 2 + (horizontal ? 0 : offset);
      t.walls.push({ id: t.walls.length + 1, x, y, w, h, hp: WALL.hp, maxHp: WALL.hp, shakeT: 0 });
    }
  }
  function tank(dx: number, dy: number) {
    if (reserve(dx, dy, 48)) t.barrels.push({ id: t.barrels.length + 1,
      x: cx + dx, y: cy + dy, hp: BARREL.hp, fuse: 0, mine: true, dead: false });
  }
  function pond(dx: number, dy: number, r: number) {
    if (!reserve(dx, dy, r + 45)) return;
    const x = cx + dx, y = cy + dy;
    t.pools.push({ id: t.pools.length + 1, x, y, blobs: [{ x, y, r }, { x: x + 45, y, r: r * .75 }],
      reach: r + 45, iceT: 0, shockT: 0, shockGate: 0 });
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    switch (id) {
      case "repair_zone": // 四座维修坞和冷却槽
        wall(a*330, b*185, false, 2);
        pond(a*180, b*455, 80);
        break;
      case "black_market_zone": // 错列货架，罐子放在货道端头
        for (const x of [285, 620, 1000]) {
          wall(a*x, b*245, true, 3);
          tank(a*x, b*465);
        }
        break;
      case "elite_zone": // 十字火力网，开放中轴
        wall(a*210, b*315, true, 2);
        wall(a*515, b*160, false, 2);
        tank(a*345, b*165);
        break;
      case "treasure": // 内外两层断开的金库门
        for (const radius of [370, 800]) {
          wall(a*160, b*radius, true, 2);
          wall(a*radius, b*160, false, 2);
          tank(a*radius, b*radius);
        }
        break;
      case "trial": // 三条贯穿竞技场的纵向跑道
        for (const x of [350, 1010]) for (const y of [240, 760]) {
          wall(a*x, b*y, false, 3);
          tank(a*(x+220), b*y);
        }
        break;
      case "orchard": // 灌溉带与草丛，蛇可穿行、隐蔽
        for (const x of [320, 900, 1410]) for (const y of [260, 800]) {
          pond(a*x, b*y, 100);
          for (let j = -2; j <= 2; j++) for (let i = 0; i < 3; i++) {
            t.tufts.push({ x: cx + a*x + 41*j, y: cy + b*(y+145+31*i), seed: (j+2+i*5)/15, state: "alive", t: 0, spreadT: 0 });
          }
        }
        break;
      case "cursed": // 深渊首领需要开阔的回旋区，远端才出现掩体
        wall(a*790, b*520, false, 3);
        wall(a*520, b*790, true, 3);
        pond(a*1160, b*355, 120);
        break;
    }
  }
}
