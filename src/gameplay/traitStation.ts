import { CAMPAIGN, WAVES_PER_CH } from "../config/campaign";
import { ARENA } from "../config/movement";
import { EVOS, WEAPONS } from "../config/weapons";
import type { Run, Seg } from "../engine/Game";
import { caveAt } from "./caves";
import { mulberry32 } from "./r8";
import { drawTraits } from "./rewards";
import { talentValue } from "../config/talents";
import { traitCapacity } from "./chipKit";
import { superTraits, traitIds } from "./superTraits";
import { wallAt, type Terrain } from "./terrain";

export const TRAIT_RADIUS = 72;
export const MAX_TRAIT_POINTS = CAMPAIGN / WAVES_PER_CH - 1;
function openingPoints(r: Bank) {
  return talentValue("traitReserve", Number.isSafeInteger(r.traitBonus) ? r.traitBonus! : 0);
}
type Point = { x: number; y: number };
type Bank = Pick<Run, "wave" | "traitPoints" | "traits" | "traitSeed" | "traitBonus" | "reward">;

/** wave 是已结算的波数。仅在主线章节结算时调用，不经由单个敌人死亡或异界奖励。 */
export function awardTraitPoint(r: Bank, seed: number): boolean {
  if (r.wave < WAVES_PER_CH || r.wave >= CAMPAIGN || r.wave % WAVES_PER_CH) return false;
  r.traitPoints = Math.min(MAX_TRAIT_POINTS + openingPoints(r), (r.traitPoints ?? 0) + 1);
  r.traitSeed ??= seed;
  return true;
}

/** 旧存档按已通过章节补回未花的点。曾经选过的特性始终保留。 */
export function restoreTraitBank(r: Bank): void {
  r.traitBonus = openingPoints(r);
  const earned = r.traitBonus + Math.min(MAX_TRAIT_POINTS, Math.floor(r.wave / WAVES_PER_CH));
  const spent = Object.values(r.traits ?? {}).reduce((sum, value) => sum + traitIds(value).length, 0);
  const balance = Number.isSafeInteger(r.traitPoints) ? r.traitPoints! : earned - spent;
  r.traitPoints = Math.max(0, Math.min(earned - spent, balance));
  // 老断点也要固定候选，避免读档后的下一个首领给同一把武器换牌。
  if (!Number.isSafeInteger(r.traitSeed)) {
    if (earned) r.traitSeed = r.reward?.seed ?? 0;
    else delete r.traitSeed;
  }
}

export function eligibleGuns(r: Pick<Run, "segs" | "traits" | "chips" | "chipBag" | "chipInUse">) {
  const capacity = traitCapacity(r);
  return r.segs.filter((s): s is Seg & { weaponId: NonNullable<Seg["weaponId"]> } =>
    !!s.weaponId && !!WEAPONS[s.weaponId].evo && superTraits(s.weaponId).length >= 3 &&
    traitIds(r.traits?.[s.weaponId] ?? s.superTrait).length < capacity);
}

/** 关掉面板、换枪、换地图、出售再合成、重新读档都不能无限重抽。 */
export function traitChoices(r: Bank, id: NonNullable<Seg["weaponId"]>) {
  const salt = EVOS.findIndex(ev => ev.to === id) + 1;
  return drawTraits(id, mulberry32((r.traitSeed ?? 0) ^ Math.imul(salt, 0x9e3779b9)), traitIds(r.traits?.[id]));
}

/** 从四角向内找空地，装置和接近路径都留出余量，不能堵在岩体、传送门或熔岩喷口里。 */
export function placeTraitStation(terrain: Terrain, wave: number, hazards: readonly (Point & { w: number; h: number })[], gizmos: readonly Point[]) {
  const obstacles = [
    ...hazards.map(h => ({ x: h.x + h.w / 2, y: h.y + h.h / 2, r: Math.hypot(h.w, h.h) / 2 + 65 })),
    ...gizmos.map(g => ({ x:g.x, y:g.y, r:85 })),
    ...terrain.barrels.map(b => ({ x:b.x, y:b.y, r:80 })),
    ...terrain.pools.flatMap(p => p.blobs),
  ];
  for (let offset = 0; offset <= 800; offset += 100) {
    for (let side = 0; side < 4; side++) {
      const corner = (wave + side) % 4;
      for (let dx = 0; dx <= offset; dx += 100) {
        const x = corner & 1 ? ARENA.width - 220 - dx : 220 + dx;
        const y = corner & 2 ? ARENA.height - 220 - offset + dx : 220 + offset - dx;
        if (wallAt(terrain, x, y, TRAIT_RADIUS + 50) || caveAt(terrain, x, y)) continue;
        if (obstacles.some(p => Math.hypot(x - p.x, y - p.y) < TRAIT_RADIUS + p.r)) continue;
        if (terrain.tufts.some(t => Math.hypot(t.x - x, t.y - y) < TRAIT_RADIUS + 12)) continue;
        return { x, y };
      }
    }
  }
  return null;
}
