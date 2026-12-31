import { isBossWave } from "../config/campaign";
import { dist } from "../gameplay/math";
import { POCKET_GOAL, pocketDestination, RIFT } from "../gameplay/pocketFlow";
import { BAY, bayPreview } from "../gameplay/repairBay";
import type { Enemy, Game } from "./Game";

/** 只决定是否沿寻路方向追赶。位移、减速和碰墙仍由战斗循环按帧处理。 */
export function cleanupPursuit(e: Enemy, distance: number): boolean {
  if (e.boss || e.charge || e.mind?.phase === "latched" || e.mind?.phase === "fuse" ||
      e.mind?.phase === "leap" || e.type === "ghost") return false;
  return e.type === "goldbug" || e.type === "summoner" || distance > 320 || e.nav?.clear === false;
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
