import { controlImmune, type ChillState } from "./chill";
import type { SegKind } from "../config/segments";
import type { WeaponId } from "../config/weapons";

const RELAY_BASE = 12;
export const SUPPORT = {
  medic: { name: "修复无人机", color: "#66ffb4", price: 26, wave: 1, info: "环绕蛇头飞行，受伤时每 2 秒修复 3 点生命。" },
  relay: { name: "火控加速器", color: "#ffcb55", price: 34, wave: 2, info: `紧邻的前、后各一把武器攻速 +${RELAY_BASE}%，对超级武器也生效。` },
  field: { name: "迟滞力场", color: "#83dfff", price: 38, wave: 3, info: "以本节为中心，半径 180 内的非首领敌人移速降低 35%。" },
  amplifier: { name: "弹头增幅器", color: "#ff786d", price: 34, wave: 4, info: "相邻主武器伤害 +18%。" },
  aegis: { name: "护盾电容", color: "#5bafff", price: 42, wave: 5, info: "全身护盾回充速度 +30%。" },
  magnet: { name: "牵引磁极", color: "#c391ff", price: 32, wave: 6, info: "拾取半径 +70。" },
  servo: { name: "尾刃伺服器", color: "#ff984d", price: 38, wave: 7, info: "尾武接触与技能伤害 +40%。" },
} as const;
export type SupportId = keyof typeof SUPPORT;
export const SUPPORT_IDS = Object.keys(SUPPORT) as SupportId[];
export const FIELD_RADIUS = 180;

interface Slot { kind: SegKind; weaponId: WeaponId | null; support?: SupportId; supportLevel?: number; paralyzed?: boolean }

type Mounted = { supportLevel?: number };
const rank = (s: Mounted) => Math.max(0, Math.min(4, (s.supportLevel ?? 1) - 1));
const active = (segs: readonly Slot[], id: SupportId) => segs.find(s => s.support === id && !s.paralyzed);
export function fieldRadius(unit: Mounted) { return FIELD_RADIUS + rank(unit) * 15; }

export function relayBonus(unit: Mounted) { return RELAY_BASE + 2 * rank(unit); }

export function supportDescription(id: SupportId, level = 1) {
  const k = rank({supportLevel: level});
  switch (id) {
    case "medic": return `环绕蛇头，每 2 秒修复 ${3+k} 点生命。`;
    case "relay": return `前后紧邻的武器攻速 +${relayBonus({supportLevel:level})}%，包含超级武器。`;
    case "field": return `半径 ${180+15*k} 内的非首领敌人减速 ${35+4*k}%。`;
    case "amplifier": return `前后紧邻的武器伤害 +${18+4*k}%，包含超级武器。`;
    case "aegis": return `全身护盾回充速度 +${30+10*k}%，受击延迟不变。`;
    case "magnet": return `拾取半径 +${70+20*k}。`;
    case "servo": return `尾武接触与技能伤害 +${40+15*k}%。`;
  }
}

function adjacent(segs: readonly Slot[], i: number, id: SupportId) {
  if (!segs[i]?.weaponId || segs[i].paralyzed) return;
  const a = segs[i-1], b = segs[i+1];
  if (a?.support === id && !a.paralyzed) return a;
  if (b?.support === id && !b.paralyzed) return b;
}
export function relayRate(segs: readonly Slot[], i: number): number {
  const s = adjacent(segs, i, "relay");
  return s ? 1 + relayBonus(s)/100 : 1;
}
export function amplifierPower(segs: readonly Slot[], i: number) {
  const s = adjacent(segs, i, "amplifier");
  return s ? (118 + rank(s)*4)/100 : 1;
}
export function tailPower(segs: readonly Slot[]) {
  const s = active(segs, "servo");
  return s ? (140 + rank(s)*15)/100 : 1;
}
export function shieldRate(segs: readonly Slot[]) {
  const s = active(segs, "aegis");
  return s ? (130 + rank(s)*10)/100 : 1;
}
export function magnetReach(segs: readonly Slot[]) {
  const s = active(segs, "magnet");
  return s ? 70 + rank(s)*20 : 0;
}

export function repairTick(head: {hp: number; maxHp: number}, unit: {cd: number} & Mounted, dt: number, multiplier=1): number {
  if (head.hp <= 0 || head.hp >= head.maxHp) {
    unit.cd = 2;
    return 0;
  }
  unit.cd -= dt;
  if (unit.cd > 1e-6) return 0;
  unit.cd += 2;
  const healed = Math.min((3 + rank(unit))*multiplier, head.maxHp - head.hp);
  head.hp += healed;
  return healed;
}

export function fieldSpeed(field: {x: number; y: number; supportLevel?: number} | undefined, foe: {x: number; y: number; boss: boolean} & Pick<ChillState, "zeroChill" | "thawT">): number {
  return field && !foe.boss && !controlImmune(foe) && (foe.x - field.x) ** 2 + (foe.y - field.y) ** 2 <= fieldRadius(field) ** 2 ? (65 - 4*rank(field))/100 : 1;
}

export const MAX_SUPPORT_LEVEL = 5;

/** 旧机库的永久等级作为下限，局内升级只保留到本次远征结束。 */
export function supportLevel(stored?: number, base = 1) {
  return Math.min(MAX_SUPPORT_LEVEL, Math.max(base, Number.isInteger(stored) ? stored! : 1));
}

/** 货架与实际扣款共用报价，已安装的设备可在满节状态下继续升级。 */
export function unitOffer(segs: readonly Slot[], key: string, best: number, legacy: Partial<Record<SupportId, number>>) {
  if (!Object.hasOwn(SUPPORT, key)) return;
  const id = key as SupportId;
  const index = segs.findIndex(s => s.support === id);
  const owned = index >= 0;
  if (!owned && best < SUPPORT[id].wave) return;
  const level = supportLevel(segs[index]?.supportLevel, legacy[id]);
  const full = owned && level >= MAX_SUPPORT_LEVEL;
  const price = owned ? 6 * (level + 1) : SUPPORT[id].price;
  return { id, index, owned, level, full, price };
}
