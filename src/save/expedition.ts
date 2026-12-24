import type { Run } from "../engine/Game";
import { SNAKE_IDS } from "../config/snakes";
import { CHIPS } from "../config/chips";
import { PACT_IDS } from "../config/threat";
import { PROTOCOL_IDS } from "../config/r12";
import { ROUTE_IDS, type RouteId } from "../config/r4";
import { WEAPONS, BASE_WEAPON_IDS, type WeaponId } from "../config/weapons";
import { SUPPORT_IDS } from "../gameplay/support";
import { arsenalFor } from "../gameplay/arsenal";
import type { SaveData } from "./migrate";

export const RESUME_KEY = "neonSnakeExpedition_v1";
export const STAGES = { wave: "波初", route: "选区", shop: "补给站", chip: "芯片", hyper: "超维核心", victory: "胜利结算" };
export type Stage = keyof typeof STAGES;
export interface Checkpoint {
  stage: Stage;
  run: Run;
  routes?: [RouteId, RouteId] | null;
  eliteReward?: boolean;
  discoveries?: WeaponId[];
}

// 不保存战场对象、动画、临时撤销栈和派生的同协数据。每日挑战独立，不能覆盖普通远征。
export function writeCheckpoint(storage: Storage, point: Checkpoint): boolean {
  const { run } = point;
  if (run.daily || run.segs[0]?.hp <= 0) return true;
  try {
    storage.setItem(RESUME_KEY, JSON.stringify({ ...point, version: 1, run: { ...run, shopUndo: null, triads: [] } }));
    return true;
  } catch { return false; }
}

export function readCheckpoint(storage: Storage, save: SaveData): Checkpoint | null {
  try {
    const data = JSON.parse(storage.getItem(RESUME_KEY) || "null");
    if (data?.version !== 1 || !Object.hasOwn(STAGES, data.stage) || !save.stats.runs) return null;
    const { run: r, routes, discoveries } = data as Checkpoint;
    const unlocked = arsenalFor(save);
    const valid = !r.daily && SNAKE_IDS.includes(r.char) && save.chars[r.char] && PROTOCOL_IDS.includes(r.protocol)
      && [r.wave,r.gold,r.uid,r.kills,r.wavesCleared,r.heat,r.runT,r.energy,r.level,r.xp].every(n => Number.isFinite(n) && n >= 0)
      && Number.isSafeInteger(r.wave) && r.heat <= 10 && (!r.route || ROUTE_IDS.includes(r.route))
      && (!discoveries || (Array.isArray(discoveries) && discoveries.every(id => unlocked.includes(id))))
      && (!routes || (routes.length === 2 && routes.every(id => ROUTE_IDS.includes(id))))
      && Array.isArray(r.segs) && r.segs[0].hp > 0 && r.segs[0].coreCapacity && r.segs.every((s,i) =>
        (i === 0 ? s.kind === "head" : ["normal","heavy","weapon","ultimate","support"].includes(s.kind))
        && [s.id,s.hp,s.maxHp,s.shield,s.shieldMax,s.radius,s.cd,s.weaponLv].every(Number.isFinite)
        && (s.kind !== "support" || (s.support && SUPPORT_IDS.includes(s.support)))
        && (s.kind !== "weapon" && s.kind !== "ultimate" || s.weaponId)
        && (!s.weaponId || (Object.hasOwn(WEAPONS,s.weaponId) && (!BASE_WEAPON_IDS.includes(s.weaponId) || unlocked.includes(s.weaponId)))))
      && r.chips.every(id => Object.hasOwn(CHIPS,id)) && r.pacts.every(id => PACT_IDS.includes(id))
      && r.shopOffers.every(id => unlocked.includes(id)) && (!r.shopChip || Object.hasOwn(CHIPS,r.shopChip))
      && [r.pendingBranches,r.shopLocked,r.bountyDone].every(Array.isArray)
      && r.perks && r.dmgByWeapon && r.chipPulse;
    return valid ? data : null;
  } catch { return null; }
}
