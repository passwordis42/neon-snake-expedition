import { CHIP_IDS, minChipGrade } from "../config/chips";
import type { SnakeId } from "../config/snakes";
import { EVOS, ingredients, type WeaponId } from "../config/weapons";
import { weaponProgress } from "./arsenal";
import type { Run } from "../engine/Game";
import type { SaveData } from "../save/migrate";
import { restoreKit, type Loadout } from "./chipKit";
import { grantHeadShield } from "./headChips";

export const SIGNATURE: Record<Exclude<SnakeId, "neon">, WeaponId> = {
  ember: "dragon", volt: "stormgun", frost: "zero", midas: "cluster",
};

export function missingSignature(d: SaveData, id: SnakeId): WeaponId | null {
  if (d.chars[id] || id === "neon") return null;
  const superId = SIGNATURE[id];
  return d.evos[superId] ? null : superId;
}

/** 只提示进度与最近一个条件，尚未解锁的型号和图标不提前公开。 */
export function signatureGoal(d: SaveData, id: WeaponId): string {
  const ev = EVOS.find(row => row.to === id);
  if (!ev) return "";
  const ids = ingredients(ev);
  const missing = weaponProgress(d).filter(row => ids.includes(row.id) && !d.unlockedWeapons.includes(row.id));
  const next = missing[0];
  if (!next) return "材料 3/3 · 同局将三件升至 Lv.10 合成";
  if (missing.some(row => row.value >= row.goal)) return `材料 ${3-missing.length}/3 · 前往武器研发解锁配方材料`;
  const hint = next.hint?.replace("同时满足 · ", "");
  return `材料 ${3-missing.length}/3 · ${next.label}${hint ? "，" + hint : ""}`;
}

/** 老断点可能比图鉴中的记录品质更高。只合并库存，不能覆盖玩家刚在机库做的装配。 */
export function importLegacyChips(d: SaveData, r: Run): boolean {
  if (r.bagUnlocked !== undefined) return false;
  let changed = false;
  for (const id of CHIP_IDS) {
    const grade = r.chipBag?.[id] ?? (r.chips.includes(id) ? 0 : undefined);
    if (d.chipStacks[id] || grade === undefined || grade < minChipGrade(id) || (d.chipVault[id] ?? -1) >= grade) continue;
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
  // 断点可能早于这一波的升品。恢复永久背包时不能绕过补给站确认。
  const kit = permanentKit(d);
  if (!r.chipInUse || typeof r.chipInUse !== "object" || Array.isArray(r.chipInUse)) delete r.chipInUse;
  if (r.bagUnlocked) for (const id of r.chips) {
    const before = r.chipBag?.[id] ?? 0;
    if (kit.chips.includes(id) && before < (d.chipVault[id] ?? 0)) (r.chipInUse ??= {})[id] ??= before;
  }
  Object.assign(r, kit);
  restoreKit(r);
  if (!hadShield && r.chips.includes("heavy_shield")) grantHeadShield(r);
}

export function saveKit(d: SaveData, kit: Loadout): void {
  d.chipLoadout = [...kit.chips];
  d.chipUnread = [...(kit.chipFinds ?? [])];
}
