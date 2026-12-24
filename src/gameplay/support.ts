import type { SegKind } from "../config/segments";
import type { WeaponId } from "../config/weapons";

export const SUPPORT = {
  medic: { name: "修复无人机", color: "#66ffb4", price: 26, wave: 1, info: "环绕蛇头飞行，受伤时每 2 秒修复 3 点生命。" },
  relay: { name: "火控加速器", color: "#ffcb55", price: 34, wave: 2, info: "紧邻的前、后各一把武器攻速 +30%，对超级武器也生效。" },
  field: { name: "迟滞力场", color: "#83dfff", price: 38, wave: 3, info: "以本节为中心，半径 180 内的非首领敌人移速降低 35%。" },
} as const;
export type SupportId = keyof typeof SUPPORT;
export const SUPPORT_IDS = Object.keys(SUPPORT) as SupportId[];
export const FIELD_RADIUS = 180;

interface Slot { kind: SegKind; weaponId: WeaponId | null; support?: SupportId; paralyzed?: boolean }

export function relayRate(segs: readonly Slot[], i: number): number {
  const active = (s?: Slot) => s?.support === "relay" && !s.paralyzed;
  return segs[i]?.weaponId && !segs[i].paralyzed && (active(segs[i - 1]) || active(segs[i + 1])) ? 1.3 : 1;
}

export function repairTick(head: {hp: number; maxHp: number}, unit: {cd: number}, dt: number): number {
  if (head.hp <= 0 || head.hp >= head.maxHp) {
    unit.cd = 2;
    return 0;
  }
  unit.cd -= dt;
  if (unit.cd > 1e-6) return 0;
  unit.cd += 2;
  const healed = Math.min(3, head.maxHp - head.hp);
  head.hp += healed;
  return healed;
}

export function fieldSpeed(field: {x: number; y: number} | undefined, foe: {x: number; y: number; boss: boolean}): number {
  return field && !foe.boss && (foe.x - field.x) ** 2 + (foe.y - field.y) ** 2 <= FIELD_RADIUS ** 2 ? 0.65 : 1;
}

export function canMount(segs: readonly Slot[], id: string, best: number, gold: number, limitReached: boolean): id is SupportId {
  if (!SUPPORT_IDS.includes(id as SupportId) || limitReached) return false;
  const mod = SUPPORT[id as SupportId];
  return best >= mod.wave && gold >= mod.price && !segs.some(s => s.support === id);
}
