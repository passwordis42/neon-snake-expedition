import type { Run } from "../engine/Game";
import { SEG, normalMaxHp } from "../config/segments";
import { SNAKE_IDS } from "../config/snakes";
import { CHIPS } from "../config/chips";
import { PACT_IDS } from "../config/threat";
import { PROTOCOL_IDS } from "../config/r12";
import { ROUTE_IDS, type RouteId } from "../config/r4";
import { WEAPONS, BASE_WEAPON_IDS, type WeaponId } from "../config/weapons";
import { SUPPORT_IDS } from "../gameplay/support";
import { arsenalFor, STARTERS } from "../gameplay/arsenal";
import type { SaveData } from "./migrate";

export const RESUME_KEY = "neonSnakeExpedition_v1";
export const STAGES = { wave: "波初", firstClear: "首波奖励", route: "选区", shop: "补给站", chip: "芯片", hyper: "超维核心", victory: "胜利结算" };
export type Stage = keyof typeof STAGES;
export interface Checkpoint {
  stage: Stage;
  run: Run;
  routes?: [RouteId, RouteId] | null;
  discoveries?: WeaponId[];
}

// 不保存战场对象、动画、临时撤销栈和派生的同协数据。每日挑战独立，不能覆盖普通远征。
export function writeCheckpoint(storage: Storage, point: Checkpoint): boolean {
  const { run } = point;
  if (run.daily || run.segs[0]?.hp <= 0) return true;
  try {
    storage.setItem(RESUME_KEY, JSON.stringify({ ...point, version: 2, run: { ...run, shopUndo: null, triads: [] } }));
    return true;
  } catch { return false; }
}

export function readCheckpoint(storage: Storage, save: SaveData): Checkpoint | null {
  try {
    const data = JSON.parse(storage.getItem(RESUME_KEY) || "null");
    if (![1, 2].includes(data?.version) || !Object.hasOwn(STAGES, data.stage) || !save.stats.runs) return null;
    const { run: r, routes, discoveries } = data as Checkpoint;
    // 进行中的远征使用出发时的武器清单，旧档第一次恢复时建立快照。
    const permanent = arsenalFor(save);
    const unlocked = Array.isArray(r.arsenal)
      ? permanent.filter(id => STARTERS.includes(id) || r.arsenal!.includes(id)) : permanent;
    r.arsenal = unlocked;
    // 早期远征可能没有装配数组，旧图鉴及合法背包由 SaveManager 合并到本地仓库。
    if (data.version === 1 && r.chips === undefined) r.chips = [];
    const valid = !r.daily && SNAKE_IDS.includes(r.char) && save.chars[r.char] && PROTOCOL_IDS.includes(r.protocol)
      && [r.wave,r.gold,r.uid,r.kills,r.wavesCleared,r.heat,r.runT,r.energy,r.level,r.xp].every(n => Number.isFinite(n) && n >= 0)
      && Number.isSafeInteger(r.wave) && r.heat <= 10 && (!r.route || ROUTE_IDS.includes(r.route))
      && (!discoveries || (Array.isArray(discoveries) && discoveries.every(id => BASE_WEAPON_IDS.includes(id))))
      && (!routes || (routes.length === 2 && routes.every(id => ROUTE_IDS.includes(id))))
      && Array.isArray(r.segs) && r.segs[0].hp > 0 && r.segs[0].coreCapacity && r.segs.every((s,i) =>
        (i === 0 ? s.kind === "head" : ["normal","heavy","weapon","ultimate","support"].includes(s.kind))
        && [s.id,s.hp,s.maxHp,s.shield,s.shieldMax,s.radius,s.cd,s.weaponLv].every(Number.isFinite)
        && (s.kind !== "support" || (s.support && SUPPORT_IDS.includes(s.support)))
        && (s.kind !== "weapon" && s.kind !== "ultimate" || s.weaponId)
        && (!s.weaponId || Object.hasOwn(WEAPONS, s.weaponId))
        && (s.mods === undefined || ([s.mods.damage, s.mods.rate, s.mods.range].every(x => Number.isFinite(x) && x >= 0)
          && (s.mods.variant === undefined || s.mods.variant === 3 || s.mods.variant === 4))))
      && (r.chipBag === undefined || (r.chipBag && typeof r.chipBag === "object" && !Array.isArray(r.chipBag)
        && Object.entries(r.chipBag).every(([id, tier]) => Object.hasOwn(CHIPS,id) && Number.isInteger(tier) && tier >= 0 && tier <= 3)))
      && (r.chipFinds === undefined || (Array.isArray(r.chipFinds) && r.chipFinds.every(id => Object.hasOwn(CHIPS,id))))
      && (r.purchaseWave === undefined || (Number.isSafeInteger(r.purchaseWave) && r.purchaseWave >= -1 && r.purchaseWave <= r.wave))
      && (r.bagUnlocked === undefined || typeof r.bagUnlocked === "boolean")
      && Array.isArray(r.chips) && r.chips.every(id => Object.hasOwn(CHIPS,id)) && r.pacts.every(id => PACT_IDS.includes(id))
      && r.shopOffers.every(id => BASE_WEAPON_IDS.includes(id))
      && [r.pendingBranches,r.shopLocked,r.bountyDone].every(Array.isArray)
      && r.perks && r.dmgByWeapon && r.chipPulse;
    if (!valid) return null;
    // 旧版已购武器保留到本局结束。过期试装还原为普通节，过期货架按当前进度重建。
    for (const s of r.segs) {
      if (!s.trial) continue;
      const hp = normalMaxHp(r.wave);
      Object.assign(s, { kind: "normal", trial: false, weaponId: null, weaponLv: 1, hp, maxHp: hp,
        radius: SEG.normal.radius, armor: SEG.normal.armor, paralyzed: false, mods: undefined, branch3: undefined, branch5: undefined });
    }
    r.pendingBranches = [];
    if (r.shopOffers.some(id => !unlocked.includes(id))) {
      const keep = r.shopOffers.map(id => unlocked.includes(id));
      r.shopOffers = r.shopOffers.filter((_, i) => keep[i]);
      r.shopLocked = r.shopLocked.filter((_, i) => keep[i]);
    }
    data.discoveries = discoveries?.filter(id => unlocked.includes(id));
    return data;
  } catch { return null; }
}
