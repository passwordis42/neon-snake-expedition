import { achievementById, type AchievementId } from "../config/achievements";
import { CAMPAIGN, WAVES_PER_CH } from "../config/campaign";
import { BASE_WEAPON_IDS, triadProgress, type WeaponId } from "../config/weapons";
import type { SaveData } from "../save/migrate";

type ArsenalSave = Pick<SaveData, "stats" | "achievements">;

type Milestone = { id: WeaponId } & (
  | { type: "clear" | "kills" | "boss"; goal: number }
  | { type: "achievement"; achievement: AchievementId }
);

export const STARTERS: readonly WeaponId[] = ["blaster", "shotgun", "tesla"];
export const MILESTONES: readonly Milestone[] = [
  { id: "frost", type: "clear", goal: 1 },
  { id: "flamer", type: "kills", goal: 100 },
  { id: "laser", type: "clear", goal: 3 },
  { id: "missile", type: "boss", goal: 1 },
  { id: "mine", type: "kills", goal: 400 },
  { id: "boomerang", type: "clear", goal: 7 },
  { id: "sniper", type: "boss", goal: 2 },
  { id: "plasma", type: "kills", goal: 1200 },
  { id: "shockwave", type: "boss", goal: 3 },
  { id: "blade", type: "achievement", achievement: "flawless_wave" },
  { id: "poison", type: "achievement", achievement: "armor_break" },
];

export const KILL_MILESTONES = new Set(MILESTONES.flatMap((m) => m.type === "kills" ? [m.goal] : []));

/** 直接使用老存档中永久增长的记录。章节首领按已通关章节判定，避免重复刷第一章或异界首领越级。 */
export function weaponProgress({ stats, achievements }: ArsenalSave) {
  const best = Math.max(stats.bestWave, stats.endlessBest, stats.wins ? CAMPAIGN : 0);
  return MILESTONES.map((m) => {
    const id = m.id;
    if (m.type === "achievement") {
      const a = achievementById(m.achievement)!;
      const flag = achievements[m.achievement];
      return { id, label: "成就 · " + a.name, hint: a.desc, value: flag?.unlocked ? a.goal : flag?.progress || 0, goal: a.goal };
    }
    const goal = m.goal;
    if (m.type === "kills") return { id, label: "累计击杀", value: stats.kills, goal };
    if (m.type === "boss") return { id, label: "击败第 " + goal + " 章首领", value: Math.floor(best / WAVES_PER_CH), goal };
    return { id, label: "通过第 " + goal + " 波", value: best, goal };
  });
}

export function arsenalFor(save: ArsenalSave): WeaponId[] {
  return [...STARTERS, ...weaponProgress(save).filter((m) => m.value >= m.goal).map((m) => m.id)];
}

/** 保持初始武器节数量一致，每个尚未开放的槽位由不同的入门武器代替。 */
export function startingWeapons(preferred: readonly WeaponId[], unlocked: readonly WeaponId[]): WeaponId[] {
  const available = preferred.filter((id) => unlocked.includes(id));
  const fallback = STARTERS.filter((id) => !available.includes(id));
  return preferred.map((id) => unlocked.includes(id) ? id : fallback.shift()!);
}

interface Armament {
  weaponId: WeaponId | null;
  weaponLv: number;
  trial?: boolean;
}

export function weaponPool(unlocked: readonly WeaponId[], segs: readonly Armament[]): WeaponId[] {
  return BASE_WEAPON_IDS.filter((id) => {
    if (!unlocked.includes(id)) return false;
    const own = segs.find((s) => s.weaponId === id);
    return !own || (!own.trial && own.weaponLv < 5);
  });
}

/** 拾取时再校验一遍。地上的多个箱子可能都在同一把武器升满前生成。 */
export function crateWeapon(unlocked: readonly WeaponId[], segs: readonly Armament[], rng: () => number, previous?: WeaponId): WeaponId | undefined {
  const pool = weaponPool(unlocked, segs);
  if (previous && pool.includes(previous)) return previous;
  return pool.length ? pool[Math.floor(rng() * pool.length)] : undefined;
}

export interface ShopStock {
  offers: WeaponId[];
  locked: boolean[];
}

/**
 * 新一波只保留锁定商品，普通重绘只补无效空位。主动刷新必须至少换入一件新商品。
 * 三件中优先补齐同协、新解锁和已有武器的升级。未锁定时始终可轮换。
 */
export function rollShopStock(
  unlocked: readonly WeaponId[], segs: readonly Armament[], stock: ShopStock,
  mode: "wave" | "render" | "reroll", rng: () => number, recent: readonly WeaponId[] = [],
): ShopStock {
  const pool = weaponPool(unlocked, segs);
  const size = Math.min(3, pool.length);
  const offers = new Array<WeaponId>(size);
  const locked = Array<boolean>(size).fill(false);
  let remaining = size;
  const place = (id: WeaponId, index: number, lock = false) => {
    const k = pool.indexOf(id);
    if (k < 0) return;
    const slot = index < size && !offers[index] ? index : offers.findIndex((v) => !v);
    if (slot < 0) return;
    offers[slot] = id;
    locked[slot] = lock;
    pool.splice(k, 1);
    remaining--;
  };
  // 货架缩短时，先给末尾锁定的武器留位。
  stock.offers.forEach((id, i) => { if (stock.locked[i]) place(id, i, true); });
  if (mode === "render") stock.offers.forEach((id, i) => place(id, i));
  if (!remaining) return { offers, locked };

  const add = (choices: WeaponId[]) => {
    if (remaining && choices.length) place(choices[Math.floor(rng() * choices.length)], size);
  };
  const equipped = segs.flatMap((s) => s.weaponId && !s.trial ? [{ id: s.weaponId, lv: s.weaponLv }] : []);
  const owned = new Set(equipped.map((w) => w.id));
  const missing = new Set(triadProgress(equipped)
    .filter((p) => !p.fused && p.count === 2).map((p) => p.parts.find((w) => !w.lv)!.id));
  if (mode === "reroll") add(pool.filter((id) => !stock.offers.includes(id)));
  if (!offers.some((id) => missing.has(id))) add(pool.filter((id) => missing.has(id)));
  if (mode === "wave") {
    // 击杀与清场可能同波解锁。先展示刚达成的目标，给已装备武器留一个升级机会。
    const reserve = pool.some(id => owned.has(id)) && !offers.some(id => owned.has(id)) ? 1 : 0;
    for (const id of [...recent].reverse()) {
      if (remaining <= reserve) break;
      place(id, size);
    }
  }
  for (let i = offers.filter((id) => owned.has(id)).length; i < 2; i++) add(pool.filter((id) => owned.has(id)));

  while (remaining) add(pool);
  return { offers, locked };
}
