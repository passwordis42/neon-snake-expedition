import { CHIP_IDS } from "../config/chips";
import type { SnakeId } from "../config/snakes";
import type { WeaponId } from "../config/weapons";
import type { Run } from "../engine/Game";
import type { SaveData } from "../save/migrate";
import { restoreKit, type Loadout } from "./chipKit";
import { grantHeadShield } from "./headChips";
import { SUPPORT, SUPPORT_IDS, type SupportId } from "./support";

export const SIGNATURE: Record<Exclude<SnakeId, "neon">, WeaponId> = {
  ember: "dragon", volt: "stormgun", frost: "zero", midas: "cluster",
};

export function missingSignature(d: SaveData, id: SnakeId): WeaponId | null {
  if (d.chars[id] || id === "neon") return null;
  const superId = SIGNATURE[id];
  return d.evos[superId] ? null : superId;
}

export const supportCost = (lv: number) => 3 * lv;

export function upgradeSupport(d: SaveData, arg: string): boolean {
  const id = arg as SupportId;
  if (!SUPPORT_IDS.includes(id) || d.stats.bestWave < SUPPORT[id].wave) return false;
  const lv = d.supportLevels[id] ?? 1;
  if (lv >= 5 || d.scrap < supportCost(lv)) return false;
  d.scrap -= supportCost(lv);
  d.supportLevels[id] = lv + 1;
  return true;
}

/** 老断点可能比图鉴中的记录品质更高。只合并库存，不能覆盖玩家刚在机库做的装配。 */
export function importLegacyChips(d: SaveData, r: Run): boolean {
  if (r.bagUnlocked !== undefined) return false;
  let changed = false;
  for (const id of CHIP_IDS) {
    const grade = r.chipBag?.[id] ?? (r.chips.includes(id) ? 0 : undefined);
    if (grade === undefined || (d.chipVault[id] ?? -1) >= grade) continue;
    d.chipVault[id] = grade;
    d.chipsOwned[id] = true;
    changed = true;
  }
  return changed;
}

export function permanentKit(d: SaveData): Loadout {
  return {
    bagUnlocked: !!d.meta.bag,
    socketUpgrades: d.meta.sockets || 0,
    chipBag: { ...d.chipVault },
    chipFinds: [...d.chipUnread],
    chips: d.meta.bag ? [...d.chipLoadout] : [],
  };
}

export function loadKit(d: SaveData, r: Run): void {
  const hadShield = r.chips.includes("heavy_shield");
  importLegacyChips(d, r);
  Object.assign(r, permanentKit(d));
  restoreKit(r);
  if (!hadShield && r.chips.includes("heavy_shield")) grantHeadShield(r);
}

export function saveKit(d: SaveData, kit: Loadout): void {
  d.chipLoadout = [...kit.chips];
  d.chipUnread = [...(kit.chipFinds ?? [])];
}
