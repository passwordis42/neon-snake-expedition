import { isBossWave } from "../config/campaign";
import { ARENA } from "../config/movement";
import { SPAWN_SAFE } from "../config/r15";
import { dist, TAU } from "../gameplay/math";
import { POCKET_GOAL, pocketDestination, RIFT } from "../gameplay/pocketFlow";
import { BAY, bayPreview } from "../gameplay/repairBay";
import { wallAt, wallBetween } from "../gameplay/terrain";
import type { Game } from "./Game";

/** 清场一段时间后，每次只召回一只落在远处或隔墙的敌人。原怪保留血量、状态和掉落。 */
export function recallStraggler(g: Game): void {
  const run = g.run!;
  const h = run.segs[0];
  if (h.cover) return;
  const e = g.enemies.find((e) => !e.dead && !e.boss && e.mind?.phase !== "latched" &&
    (dist(h.x, h.y, e.x, e.y) > 510 || wallBetween(g.terrain, h.x, h.y, e.x, e.y)));
  if (!e) return;
  const bearing = Math.atan2(e.y - h.y, e.x - h.x);
  for (let i = 0; i < 16; i++) {
    const angle = bearing + (i * TAU) / 16;
    const x = h.x + Math.cos(angle) * 250;
    const y = h.y + Math.sin(angle) * 250;
    if (x < 60 || x > ARENA.width - 60 || y < 60 || y > ARENA.height - 60) continue;
    if (wallAt(g.terrain, x, y, e.r + 6) || wallBetween(g.terrain, h.x, h.y, x, y)) continue;
    if (run.segs.some((s) => dist(s.x, s.y, x, y) < s.radius + e.r + SPAWN_SAFE.pad)) continue;
    if (g.enemies.some((o) => !o.dead && o !== e && dist(o.x, o.y, x, y) < o.r + e.r)) continue;
    g.fxs.ring(e.x, e.y, 0xffd24a, 42, 4, 0.25);
    e.x = x;
    e.y = y;
    e.armT = SPAWN_SAFE.telegraph;
    e.nav = e.mind = e.charger = undefined;
    e.kx = e.ky = e.charge = e.windup = 0;
    if (e.trail) e.trail.length = 0;
    for (const s of e.segs ?? []) Object.assign(s, { x, y });
    g.fxs.ring(x, y, 0xffd24a, 4, 48, SPAWN_SAFE.telegraph);
    return;
  }
}

/** 指向最近敌人或中央补给站。放在计时器内，手机不用展开小地图也能跟随。 */
export function clearanceHud(g: Game): string {
  const pk = g.pocket;
  if (!pk && g.phase === "cleanup" && g.pickupT !== undefined) {
    const label = isBossWave(g.run!.wave) ? "首领击破" : "清场完成";
    return `<div class="objective station-guide pickup-count">${label} · ${Math.ceil(g.pickupT)}秒</div>
      <div class="objective-hint">拾取掉落后结算</div>`;
  }
  if (pk?.returnT !== undefined) {
    const label = pk.retreat === "boss" ? "首领撤退" : pk.retreat ? "敌军撤退" : "清场完成";
    return `<div class="objective station-guide">${label} · ${Math.ceil(pk.returnT)}秒</div>
      <div class="objective-hint">拾取掉落后${pocketDestination(pk)}</div>`;
  }
  if (pk) {
    const left = Math.ceil(pk.timeLeft);
    const foes = g.enemies.filter(e => !e.dead);
    const warn = left <= 10 && foes.length > 0;
    const cleanup = g.phase === "cleanup";
    const hint = warn ? foes.some(e=>e.boss) ? "首领即将撤退" : "敌军即将撤退"
      : cleanup ? "增援停止，清掉剩余敌人" : POCKET_GOAL[pk.type];
    const h = g.run!.segs[0];
    const target = cleanup && g.nearest(h.x,h.y,Infinity);
    const arrow = target ? `<i class="objective-arrow" aria-hidden="true" style="transform:rotate(${Math.atan2(target.y-h.y,target.x-h.x).toFixed(2)}rad)"></i>` : "";
    return `<div class="objective${warn ? " evacuation-warn" : ""}">撤离倒计时 ${left} 秒</div>
      <div class="objective-hint">${hint}</div>
      <div class="objective-hint">${cleanup ? `<span class="cleanup-count">${arrow}剩余 ${foes.length} 只</span> · ` : ""}${pocketDestination(pk)}</div>`;
  }
  if (g.phase === "fight" && g.run) {
    const head = g.run.segs[0];
    const pad = g.repairPad;
    if (pad?.bay && !pad.bay.paid && dist(head.x,head.y,pad.x,pad.y) < BAY.radius + 40) {
      const plan = bayPreview(g.run,pad)!;
      if (plan.damaged) return `<div class="objective station-guide">${plan.disabled ? "可重启 " + plan.restart + " 把" : "维修装备"}</div>
        <div class="objective-hint">${plan.cost ? "盘踞 " + BAY.hold + " 秒 · 扣 " + plan.cost : "需 " + BAY.gold + " 金或 " + BAY.ult + "% 大招"}</div>`;
    }
    const portal = g.portals.find(p => p.life > 0 && dist(p.x,p.y,head.x,head.y) < RIFT.radius + 85);
    if (portal) return `<div class="objective station-guide">盘踞 ${RIFT.hold} 秒进入</div>
      <div class="objective-hint">${POCKET_GOAL[portal.type]} · 返回原波</div>`;
  }
  if (g.phase !== "cleanup" && g.phase !== "rest") return "";
  const h = g.run!.segs[0];
  const returning = g.phase === "rest";
  const targets = g.enemies.filter((e) => !e.dead);
  const target = returning ? g.station : g.nearest(h.x, h.y, Infinity);
  const angle = target ? Math.atan2(target.y - h.y, target.x - h.x) : 0;
  const arrow = `<i class="objective-arrow" aria-hidden="true" style="transform:rotate(${angle.toFixed(2)}rad)"></i>`;
  if (!returning) {
    const hint = "消灭剩余敌人";
    return `<div class="objective cleanup-count">${arrow}剩余 ${targets.length} 只</div><div class="objective-hint">${hint}</div>`;
  }
  if (g.run!.pendingRift) return `<div class="objective station-guide">${arrow}盘踞 ${RIFT.hold} 秒进入</div>
    <div class="objective-hint">${POCKET_GOAL[g.run!.pendingRift]} · 返回后开始下一波</div>`;
  return `<div class="objective station-guide">${arrow}中央出发圈</div>
    <div class="objective-hint">进圈或点击开始下一波</div>`;
}
