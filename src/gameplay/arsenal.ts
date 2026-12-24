import { BASE_WEAPON_IDS, triadProgress, type WeaponId } from "../config/weapons";

/** 局内武器池。与 Run.wave 一样从 0 开始，换蛇、重开和每日挑战都走同一张表。 */
export const ARSENAL: { wave: number; ids: WeaponId[] }[] = [
  { wave: 0, ids: ["blaster", "shotgun", "tesla", "frost"] },
  { wave: 1, ids: ["laser", "flamer"] },
  { wave: 3, ids: ["missile", "mine"] },
  { wave: 5, ids: ["blade", "boomerang"] },
  { wave: 7, ids: ["sniper", "plasma"] },
  { wave: 9, ids: ["poison", "shockwave"] },
];

export function unlockWave(id: WeaponId): number {
  return ARSENAL.find((stage) => stage.ids.includes(id))?.wave ?? Infinity;
}

interface Armament {
  weaponId: WeaponId | null;
  weaponLv: number;
  trial?: boolean;
}

/** 已有的角色初始武器在正式解锁前也可以升级。试装和满级都不重复发放。 */
export function weaponPool(wave: number, segs: readonly Armament[]): WeaponId[] {
  return BASE_WEAPON_IDS.filter((id) => {
    const own = segs.find((s) => s.weaponId === id);
    return own ? !own.trial && own.weaponLv < 5 : unlockWave(id) <= wave;
  });
}

/** 拾取时再校验一遍。地上的多个箱子可能都在同一把武器升满前生成。 */
export function crateWeapon(wave: number, segs: readonly Armament[], rng: () => number, previous?: WeaponId): WeaponId | undefined {
  const pool = weaponPool(wave, segs);
  if (previous && pool.includes(previous)) return previous;
  return pool.length ? pool[Math.floor(rng() * pool.length)] : undefined;
}

export interface ShopStock {
  offers: WeaponId[];
  locked: boolean[];
}

/**
 * 新一波只保留锁定商品，普通重绘只补无效空位。主动刷新必须至少换入一件新商品。
 * 留一格帮玩家凑齐同协，再留两格提供同名强化，可以连续买到 Lv5。
 */
export function rollShopStock(
  wave: number, segs: readonly Armament[], stock: ShopStock,
  mode: "wave" | "render" | "reroll", rng: () => number,
): ShopStock {
  const pool = weaponPool(wave, segs);
  const size = Math.min(5, pool.length);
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
  for (let i = offers.filter((id) => owned.has(id)).length; i < 2; i++) add(pool.filter((id) => owned.has(id)));
  if (mode === "wave" && wave > 0 && !offers.some((id) => unlockWave(id) === wave)) {
    add(pool.filter((id) => unlockWave(id) === wave));
  }
  while (remaining) add(pool);
  return { offers, locked };
}
