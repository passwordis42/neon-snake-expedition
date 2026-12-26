import type { Run } from "../engine/Game";
import { RESTART } from "../config/segments";
import { restartIfRepaired } from "./heal";

export const BAY = { gold: 12, ult: 30, hold: 0.6, radius: 108, rate: 30, capacity: 150 } as const;
export interface RepairPad { x: number; y: number; bay?: { left: number; wait: number; paid: boolean } }

function threshold(s: Run["segs"][number]) {
  return s.maxHp * (s.kind === "ultimate" ? RESTART.ultimate : RESTART.weapon);
}

/** 与逐帧修复共用优先顺序。库存不足时不会跳过靠前的重型主炮。 */
export function bayPreview(r: Run, pad: RepairPad) {
  const bay = pad.bay;
  if (!bay) return;
  const targets = r.segs.filter(s => (s.weaponId || s.support) && s.hp < s.maxHp);
  let left = bay.left, restart = 0;
  for (const s of targets) if (s.weaponId && s.paralyzed) {
    left -= Math.max(0,threshold(s)-s.hp);
    if (left < -1e-6) break;
    restart++;
  }
  const cost = bay.paid ? "" : r.gold >= BAY.gold ? `${BAY.gold} 金` : r.ult >= BAY.ult ? `${BAY.ult}% 大招` : null;
  return { cost, restart, damaged: targets.length, disabled: targets.filter(s => s.weaponId && s.paralyzed).length };
}

export function bayLabel(r: Run, pad: RepairPad) {
  if (!pad.bay) return "修复站";
  if (pad.bay.paid) return "维修余料 " + Math.ceil(pad.bay.left);
  const plan = bayPreview(r, pad)!;
  if (!plan.damaged) return "维修台 · 无需修复";
  if (!plan.cost) return `维修需 ${BAY.gold} 金或 ${BAY.ult}% 大招`;
  return `盘踞 ${BAY.hold} 秒 · ${plan.cost} · ${plan.disabled ? "重启 " + plan.restart + " 把" : "修耐久"}`;
}

/** 首先让停机的主武器逐件重启，再修辅助与耐久。离开后保留余料，不会再次收费。 */
export function repairBay(r: Run, pad: RepairPad, coiling: boolean, dt: number) {
  const bay = pad.bay;
  if (!bay) return;
  const h = r.segs[0];
  if (Math.hypot(h.x-pad.x,h.y-pad.y) > BAY.radius || !bay.paid && !coiling) {
    bay.wait = 0;
    return;
  }
  const targets = r.segs.filter(s => (s.weaponId || s.support) && s.hp < s.maxHp);
  if (!targets.length) {
    bay.wait = 0;
    return bay.paid ? "done" : undefined;
  }
  if (!bay.paid) {
    if (r.gold < BAY.gold && r.ult < BAY.ult) { bay.wait = 0; return; }
    bay.wait += dt;
    if (bay.wait < BAY.hold - 1e-6) return;
    if (r.gold >= BAY.gold) r.gold -= BAY.gold;
    else r.ult -= BAY.ult;
    bay.paid = true;
    return "started";
  }
  let amount = Math.min(bay.left,dt*BAY.rate);
  const patch = (s: typeof targets[number], limit: number) => {
    const use = Math.min(amount,Math.max(0,limit-s.hp));
    s.hp += use;
    bay.left -= use;
    amount -= use;
    restartIfRepaired(s);
  };
  for (const guns of [true,false]) {
    for (const s of targets) if (!!s.weaponId === guns && s.paralyzed) {
      patch(s,threshold(s));
    }
  }
  for (const s of targets) patch(s,s.maxHp);
  if (bay.left < 1e-6 || targets.every(s => s.maxHp-s.hp < 1e-6)) return "done";
}
