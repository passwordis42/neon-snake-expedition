import { achievementById, type AchievementId } from "../config/achievements";
import { CAMPAIGN, WAVES_PER_CH } from "../config/campaign";
import { BASE_WEAPON_IDS, triadProgress, type WeaponId } from "../config/weapons";
import type { SaveData } from "../save/migrate";

type ArsenalSave = Pick<SaveData, "stats" | "achievements">;

type Milestone = { id: WeaponId; minWave?: number } & (
  | { type: "clear" | "kills" | "boss"; goal: number }
  | { type: "achievement"; achievement: AchievementId }
);

export const STARTERS: readonly WeaponId[] = ["blaster", "shotgun", "tesla"];
export const MILESTONES: readonly Milestone[] = [
  { id: "frost", type: "boss", goal: 1 },
  { id: "mine", type: "clear", goal: 6 },
  { id: "flamer", type: "kills", minWave: 7, goal: 250 },
  { id: "blade", type: "achievement", minWave: 8, achievement: "flawless_wave" },
  { id: "laser", type: "clear", goal: 9 },
  { id: "missile", type: "boss", goal: 2 },
  { id: "boomerang", type: "clear", goal: 12 },
  { id: "sniper", type: "achievement", minWave: 13, achievement: "armor_break" },
  { id: "plasma", type: "kills", minWave: 14, goal: 900 },
  { id: "shockwave", type: "boss", goal: 3 },
  { id: "poison", type: "boss", goal: 4 },
  { id: "kestrel", type: "boss", goal: 1 },
  { id: "harrier", type: "boss", goal: 2 },
  { id: "kite", type: "boss", goal: 3 },
  { id: "swift", type: "clear", goal: 11 },
  { id: "sawwing", type: "clear", goal: 14 },
  { id: "maul", type: "clear", goal: 18 },
];

export const KILL_MILESTONES = new Set(MILESTONES.flatMap((m) => m.type === "kills" ? [m.goal] : []));

/** 直接使用老存档中永久增长的记录。章节首领按已通关章节判定，避免重复刷第一章或异界首领越级。 */
export function weaponProgress({ stats, achievements }: ArsenalSave) {
  const best = Math.max(stats.bestWave, stats.endlessBest, stats.wins ? CAMPAIGN : 0);
  return MILESTONES.map((m) => {
    const id = m.id;
    if (m.minWave && best < m.minWave) {
      const extra = m.type === "achievement" ? achievementById(m.achievement)!.name : m.type === "kills" ? `累计击杀 ${m.goal} 只` : "";
      return { id, label: `通过第 ${m.minWave} 波`, hint: "同时满足 · " + extra, value: best, goal: m.minWave };
    }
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

/** 角色只自带一把起始主武器，优先选该角色已解锁的型号。 */
export function startingWeapons(preferred: readonly WeaponId[], unlocked: readonly WeaponId[]): WeaponId[] {
  const first = preferred.find(id => unlocked.includes(id)) ?? STARTERS.find(id => unlocked.includes(id));
  return first ? [first] : [];
}

interface Armament {
  weaponId: WeaponId | null;
  weaponLv: number;
  trial?: boolean;
}

/** 商店只出售已解锁的基础型号，已装备的可双挂或改装。上架、重绘、刷新和成交共用同一份校验。 */
export function weaponPool(unlocked: readonly WeaponId[], segs: readonly Armament[]): WeaponId[] {
  return BASE_WEAPON_IDS.filter(id => unlocked.includes(id) && !segs.some(s => s.weaponId === id && s.trial));
}

export interface ShopStock {
  offers: WeaponId[];
  locked: boolean[];
}

/**
 * 新一波只保留锁定商品，普通重绘只补无效空位。主动刷新必须至少换入一件新商品。
 * 优先补齐同协、展示刚解锁的型号。未锁定时始终可轮换。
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
  const missing = new Set(triadProgress(equipped)
    .filter((p) => !p.fused && p.count === 2).map((p) => p.parts.find((w) => !w.lv)!.id));
  if (mode === "reroll") add(pool.filter((id) => !stock.offers.includes(id)));
  if (!offers.some((id) => missing.has(id))) add(pool.filter((id) => missing.has(id)));
  if (mode === "wave") {
    for (const id of [...recent].reverse()) {
      if (!remaining) break;
      place(id, size);
    }
  }
  // 默认货架为改装留一个位置，其他位置优先补新型号。刷新和锁定仍优先。
  const owned = (id: WeaponId) => equipped.some(w => w.id === id);
  const fresh = () => pool.filter(id => !owned(id));
  while (remaining > 1 && fresh().length) add(fresh());
  if (remaining && !offers.some(owned)) add(pool.filter(owned));
  while (remaining) add(pool);
  return { offers, locked };
}
