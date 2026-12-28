import { ratePoints } from "../config/attackSpeed";
import { readLedger } from "../gameplay/damageLedger";
import { restoreBounty } from "./rewards";
import { restoreTraitBank } from "../gameplay/traitStation";
import { normalizeSupplyOffers, restoreShopSkips } from "../gameplay/supply";
import type { Run } from "../engine/Game";
import { SEG, normalMaxHp, weaponMaxHp } from "../config/segments";
import { ENDLESS_SHOP } from "../config/r5";
import { SNAKE_IDS } from "../config/snakes";
import { CHIPS } from "../config/chips";
import { PACT_IDS } from "../config/threat";
import { PROTOCOL_IDS } from "../config/r12";
import { RIFT_POCKETS, ROUTE_IDS, type RouteId } from "../config/r4";
import { BOMBER } from "../config/bomber";
import { WEAPONS, BASE_WEAPON_IDS, MAX_WEAPON_LEVEL, type WeaponId } from "../config/weapons";
import { SUPPORT_IDS } from "../gameplay/support";
import { arsenalFor, STARTERS } from "../gameplay/arsenal";
import { superTraits } from "../gameplay/superTraits";
import { hasRange, ORBIT_CAP } from "../gameplay/weaponArea";
import { normalizeGunLevel } from "../gameplay/weaponMods";
import { normalizeBody } from "../gameplay/bodyCapacity";
import type { SaveData } from "./migrate";

export const RESUME_KEY = "neonSnakeExpedition_v1";
export const ENDLESS_KEY = "neonSnakeEndless_v1";
const CHECKPOINT_VERSION = 8;
export const STAGES = { wave: "波初", firstClear: "首波奖励", waveReward: "清场奖励", trait: "终极特性", route: "补给站", shop: "补给站", chip: "芯片", hyper: "超维核心", victory: "胜利结算" };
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
    const key = run.endless ? ENDLESS_KEY : RESUME_KEY;
    const payload = JSON.stringify({ ...point, version: CHECKPOINT_VERSION, run: { ...run, shopUndo: null, triads: [] } });
    storage.setItem(key, payload);
    return storage.getItem(key) === payload;
  } catch { return false; }
}

export function readCheckpoint(storage: Storage, save: SaveData, key = RESUME_KEY): Checkpoint | null {
  try {
    const data = JSON.parse(storage.getItem(key) || "null");
    if (!Number.isInteger(data?.version) || data.version < 1 || data.version > CHECKPOINT_VERSION ||
        !Object.hasOwn(STAGES, data.stage) || !save.stats.runs) return null;
    const { run: r, routes, discoveries } = data as Checkpoint;
    // 旧断点无法回推溢出量，保留原战报并标明口径，避免刷新新纪录。
    if (r.overkill === undefined && r.dmgAcc > 0) r.legacyDamage = true;
    for (const field of ["overkill","partDamage","dmgAcc","freezeCoverage"] as const) {
      if (!Number.isFinite(r[field]) || (r[field] ?? 0) < 0) r[field] = 0;
    }
    if (!Number.isSafeInteger(r.routeGold) || (r.routeGold ?? 0)<0) delete r.routeGold;
    if (r.crateLog && (typeof r.crateLog!=="object" || Array.isArray(r.crateLog) ||
        Object.values(r.crateLog).some(x=>!x || !Number.isSafeInteger(x.picked) || x.picked<0 ||
          !Number.isSafeInteger(x.spawned) || x.spawned<x.picked)))delete r.crateLog;
    // 进行中的远征使用出发时的武器清单，旧档第一次恢复时建立快照。
    const permanent = arsenalFor(save);
    const unlocked = Array.isArray(r.arsenal)
      ? permanent.filter(id => STARTERS.includes(id) || r.arsenal!.includes(id)) : permanent;
    r.arsenal = unlocked;
    if (r.shopWave === r.wave && r.shopSkips) r.shopSkips = restoreShopSkips(r.shopSkips, unlocked);
    else delete r.shopSkips;
    // 早期远征可能没有装配数组，旧图鉴及合法背包由 SaveManager 合并到本地仓库。
    if (data.version === 1 && r.chips === undefined) r.chips = [];
    if ((data.stage === "waveReward" || data.stage === "trait") && (!r.reward || !Number.isInteger(r.reward.seed)
        || !Number.isFinite(r.reward.luck) || typeof r.reward.boss !== "boolean" || typeof r.reward.hyper !== "boolean")) return null;
    if (data.stage === "trait" && (!r.reward?.boss || (r.reward.pocketReturn && r.reward.pocketReturn !== "rest"))) return null;
    // 旧版鹞式允许额外挂载 8 枚。仅折算当时合法的整数，保留其余改装和远征进度。
    if (Array.isArray(r.segs)) for (const s of r.segs) {
      if (s.support !== "medic" || s.medicTwin !== true) delete s.medicTwin;
      if (s.weaponId !== "harrier" || !s.mods) continue;
      const load = s.mods.bombLoad;
      if (load !== undefined && Number.isInteger(load) && load > BOMBER.extra && load <= 8) s.mods.bombLoad = BOMBER.extra;
    }
    const valid = !r.daily && SNAKE_IDS.includes(r.char) && save.chars[r.char] && PROTOCOL_IDS.includes(r.protocol)
      && [r.wave,r.gold,r.uid,r.kills,r.wavesCleared,r.heat,r.runT,r.energy,r.level,r.xp].every(n => Number.isFinite(n) && n >= 0)
      && Number.isSafeInteger(r.wave) && r.heat <= 10 && (!r.route || ROUTE_IDS.includes(r.route))
      && (!discoveries || (Array.isArray(discoveries) && discoveries.every(id => BASE_WEAPON_IDS.includes(id))))
      && (!routes || (routes.length === 2 && routes.every(id => ROUTE_IDS.includes(id))))
      && Array.isArray(r.segs) && r.segs[0].hp > 0 && Number.isFinite(r.segs[0].coreCapacity) && r.segs[0].coreCapacity! >= 0
        && (r.segs[0].weaponShield === undefined || (Number.isSafeInteger(r.segs[0].weaponShield) && r.segs[0].weaponShield >= 0))
      && (r.segs[0].bodyHp === undefined || (Number.isFinite(r.segs[0].bodyHp) && r.segs[0].bodyHp >= 0 && r.segs[0].bodyHp < r.segs[0].maxHp))
      && r.segs.every((s,i) =>
        (i === 0 ? s.kind === "head" : ["normal","heavy","weapon","ultimate","support"].includes(s.kind))
        && [s.id,s.hp,s.maxHp,s.shield,s.shieldMax,s.radius,s.cd,s.weaponLv].every(Number.isFinite)
        && (s.bodyDefense === undefined || (i > 0 && s.bodyDefense &&
            [s.bodyDefense.hp,s.bodyDefense.shield,s.bodyDefense.armor].every(n=>Number.isSafeInteger(n) && n >= 0)
            && s.bodyDefense.hp < s.maxHp && s.bodyDefense.shield < s.shieldMax!))
        && (s.kind !== "support" || (s.support && SUPPORT_IDS.includes(s.support)))
        && (s.kind !== "weapon" && s.kind !== "ultimate" || s.weaponId)
        && (!s.weaponId || Object.hasOwn(WEAPONS, s.weaponId))
        && (s.grade === undefined || [0,1,2,3].includes(s.grade))
        && (s.copies === undefined || [1,2].includes(s.copies))
        && (s.mods === undefined || ([s.mods.damage, s.mods.rate, s.mods.range].every(x => Number.isFinite(x) && x >= 0)
          && (s.mods.orbit === undefined || (Number.isFinite(s.mods.orbit) && s.mods.orbit >= 0 && s.mods.orbit <= ORBIT_CAP))
          && (s.mods.area === undefined || (Number.isFinite(s.mods.area) && s.mods.area >= 0))
          && (s.mods.bombLoad === undefined || (Number.isInteger(s.mods.bombLoad) && s.mods.bombLoad>=0 && s.mods.bombLoad<=BOMBER.extra))
          && (s.mods.flightSpeed === undefined || (Number.isFinite(s.mods.flightSpeed) && s.mods.flightSpeed >= 0))
          && (s.mods.chillRate === undefined || (Number.isFinite(s.mods.chillRate) && s.mods.chillRate >= 0))
          && (s.mods.special === undefined || [0, 1, 2].includes(s.mods.special) || (s.mods.special===3 && s.grade===3 && s.kind==="weapon" && s.weaponId && !WEAPONS[s.weaponId].evo))
          && (s.mods.variant === undefined || s.mods.variant === 3 || s.mods.variant === 4))))
      && (r.chipBag === undefined || (r.chipBag && typeof r.chipBag === "object" && !Array.isArray(r.chipBag)
        && Object.entries(r.chipBag).every(([id, tier]) => Object.hasOwn(CHIPS,id) && Number.isInteger(tier) && tier >= 0 && tier <= 3)))
      && (r.chipFinds === undefined || (Array.isArray(r.chipFinds) && r.chipFinds.every(id => Object.hasOwn(CHIPS,id))))
      && (r.purchaseWave === undefined || (Number.isSafeInteger(r.purchaseWave) && r.purchaseWave >= -1 && r.purchaseWave <= r.wave))
      && (r.bagUnlocked === undefined || typeof r.bagUnlocked === "boolean")
      && Array.isArray(r.chips) && r.chips.every(id => Object.hasOwn(CHIPS,id)) && r.pacts.every(id => PACT_IDS.includes(id))
      && [r.pendingBranches,r.bountyDone].every(Array.isArray)
      && r.perks && typeof r.perks === "object" && !Array.isArray(r.perks)
      && (r.perks.allRate === undefined || (Number.isFinite(r.perks.allRate) && r.perks.allRate >= 0))
      && r.dmgByWeapon && r.chipPulse;
    if (!valid) return null;
    // 旧版 range 同时影响距离与范围。只在读旧档时拆分，不让新射程卡重复增加范围。
    if (data.version < 3) {
      if (r.perks.allRange) r.perks.allArea ??= r.perks.allRange;
      for (const s of r.segs) if (s.weaponId && s.mods?.range) {
        s.mods.area ??= s.mods.range;
        if (!hasRange(s.weaponId)) s.mods.range = 0;
      }
    }
    // 老版商店出现在裂隙回程之后。此时不能再把玩家送进一次裂隙。
    if (r.route === "rift_zone") {
      if (!r.pendingRift || !RIFT_POCKETS.includes(r.pendingRift)) {
        r.route = null;
        delete r.pendingRift;
      }
    } else delete r.pendingRift;
    // 旧版已购武器保留到本局结束。过期试装还原为普通节，过期货架按当前进度重建。
    for (const s of r.segs) {
      if (!s.trial) continue;
      const hp = normalMaxHp(r.wave) + (s.bodyDefense?.hp ?? 0);
      Object.assign(s, { kind: "normal", trial: false, weaponId: null, weaponLv: 1, hp, maxHp: hp, hpLag: hp,
        grade: undefined, copies: undefined, twin: false, bladePose: undefined,
        radius: SEG.normal.radius, armor: SEG.normal.armor, paralyzed: false, mods: undefined, branch3: undefined, branch5: undefined });
    }
    // 旧局的长度加成已计入生命和上限，保留原数值及开局护甲，不随此后长短变化重算。
    delete r.segs[0].bodyHp;
    r.segs[0].armor ??= 0;
    if (data.version < 8) r.segs[0].legacyGrowth = data.version < 6 || r.segs[0].legacyGrowth === true;
    r.segs = normalizeBody(r.segs);
    // 纳米装甲按每层购买时的耐久取整。只收回超出合法上限的旧武器耐久，不补血或重启离线武器。
    const nano = ENDLESS_SHOP.nano;
    let maxGunHp = weaponMaxHp(MAX_WEAPON_LEVEL);
    for (let i = 0; i < Math.min(r.nanoArmor ?? 0, nano.maxCount); i++) {
      maxGunHp = Math.round(maxGunHp * (1 + nano.hp));
    }
    for (const s of r.segs) {
      if (s.kind !== "weapon" || !s.weaponId || WEAPONS[s.weaponId].evo) continue;
      if (s.weaponLv > MAX_WEAPON_LEVEL && s.maxHp > maxGunHp) {
        const scale = maxGunHp / s.maxHp;
        s.hp = Math.min(maxGunHp, s.hp * scale);
        if (s.hpLag !== undefined) s.hpLag = Math.min(maxGunHp, s.hpLag * scale);
        s.maxHp = maxGunHp;
      }
      normalizeGunLevel(s);
    }
    // 先按旧规则收回超十级的词条，再将累计的攻速百分点折半。按层数保存的加成随当前配置结算。
    if (data.version < 5) {
      if (r.perks.allRate !== undefined) r.perks.allRate /= 2;
      for (const s of r.segs) if (s.mods) s.mods.rate /= 2;
    }
    // v7 只换算已累计的攻速百分点。品质、辅助和尾武均按当前配置读取，不能重复打折。
    if (data.version < 7) {
      if (r.perks.allRate !== undefined) r.perks.allRate = ratePoints(r.perks.allRate * 0.8);
      for (const s of r.segs) if (s.mods) s.mods.rate = ratePoints(s.mods.rate * 0.8);
    }
    // 同款再合成仍从本局特性表恢复。旧存档没有这个表时，只保留该型号池内的特性。
    const traits: NonNullable<Run["traits"]> = {};
    for (const [key, value] of Object.entries(r.traits ?? {})) {
      const id = key as WeaponId;
      if (Object.hasOwn(WEAPONS, id) && superTraits(id).some(t => t.id === value)) traits[id] = value;
    }
    for (const s of r.segs) {
      const id = s.weaponId;
      if (id && WEAPONS[id].evo) {
        if (s.superTrait && superTraits(id).some(t => t.id === s.superTrait)) traits[id] ??= s.superTrait;
        s.superTrait = traits[id];
      } else delete s.superTrait;
    }
    if (Object.keys(traits).length) r.traits = traits;
    else delete r.traits;
    restoreTraitBank(r);
    r.pendingBranches = [];
    // 旧版分类货架及锁定位置不能当作新版抽卡。保留余额、限购与本波刷新记录。
    if (data.version < 4 || !Array.isArray(r.shopOffers)) {
      r.shopOffers = [];
      delete r.shopModSeed;
      delete (r as {shopLocked?:unknown}).shopLocked;
    } else {
      const seen = new Set<string>();
      r.shopOffers = normalizeSupplyOffers(r.shopOffers).filter(c => {
        if (c.kind==="weapon" && !unlocked.includes(c.id)) return false;
        const key = c.kind + "/" + c.id + (c.kind === "weapon" ? "/" + (c.grade ?? 0) + "/" + (c.stat ?? "damage") : "");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).slice(0, 5);
    }
    data.discoveries = discoveries?.filter(id => unlocked.includes(id));
    if (!Number.isSafeInteger(r.runId) || !r.runId || r.runId < 1) r.runId = Math.max(1,save.stats.runs);
    restoreBounty(save, r);
    data.version = CHECKPOINT_VERSION;
    r.damageLedger=readLedger(r);
    return data;
  } catch { return null; }
}
