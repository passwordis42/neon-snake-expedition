import { validFusionPoints } from "./fusionPower";
import { BODY } from "../config/segments";
import { WEAPONS, type WeaponId } from "../config/weapons";
import type { Seg } from "../engine/Game";

/** 增减蛇节不改蛇头生命。仅按主武器实体数调整护盾，旧远征沿用原护盾。 */
export function syncLoadout(segs: readonly Seg[], head = segs[0]) {
  if (head.legacyGrowth !== undefined || head.coreCapacity === undefined) return;
  let weapons = 0;
  for (const s of segs) if (s.weaponId) weapons++;
  const next = weapons * BODY.shieldPerWeapon;
  const delta = next - (head.weaponShield ?? 0);
  if (!delta) return;
  const old = head.shieldMax ?? 0;
  const max = Math.max(0, old + delta);
  head.shield = old ? Math.min(1, (head.shield ?? 0) / old) * max : max;
  head.shieldMax = max;
  // 芯片和局内储盾叠在核心容量之上，不随武器数重复结算。
  head.coreCapacity = Math.max(0, head.coreCapacity + delta);
  head.weaponShield = next;
}

/** 补给优先用空装甲节，再替换重甲节。预览、成交和邻接模拟共用位置。 */
export function supplyMount<T extends { kind: string }>(segs: readonly T[]) {
  return segs.find(s => s.kind === "normal") ?? segs.find(s => s.kind === "heavy");
}

/** 原有超长编组不拆装备。只有空闲的装甲可复用，并且已装武器与辅助的总数不能继续越过上限。 */
export function canFitEquipment(segs: readonly Pick<Seg, "kind">[], capacity: number) {
  return segs.filter(s => s.kind === "weapon" || s.kind === "ultimate" || s.kind === "support").length < capacity;
}

/** 只迁移老版的单体词条，保留新特性和本局全体增益。重复同款只保留一个实体。 */
export function normalizeBody(segs: Seg[]): Seg[] {
  const seen = new Set<WeaponId>();
  const body = segs.filter(s => {
    if (!s.weaponId || !WEAPONS[s.weaponId].evo) {
      delete s.fusionPoints;
      return true;
    }
    if (seen.has(s.weaponId)) return false;
    seen.add(s.weaponId);
    s.kind = "ultimate";
    s.weaponLv = 1;
    if (s.fusionPoints !== undefined) s.fusionPoints=validFusionPoints(s.fusionPoints);
    s.twin = false;
    delete s.grade;
    delete s.copies;
    delete s.branch3;
    delete s.branch5;
    delete s.mods;
    return true;
  });
  syncLoadout(body);
  return body;
}
