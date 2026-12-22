/** 策划案 v1.0：14 基础武器、7 究极合体、站位与邻接共鸣 */

export type WeaponSchool = "kinetic" | "melee" | "pierce" | "element" | "blast";

export type WeaponFx =
  | "kinetic"
  | "scatter"
  | "pierce"
  | "blast"
  | "lightning"
  | "fire"
  | "frost"
  | "orbit"
  | "trap"
  | "sniper"
  | "boomerang"
  | "poison"
  | "plasma"
  | "shock";

export type WeaponTag = WeaponSchool;

export type WeaponId =
  | "blaster"
  | "shotgun"
  | "laser"
  | "missile"
  | "tesla"
  | "flamer"
  | "frost"
  | "blade"
  | "mine"
  | "sniper"
  | "boomerang"
  | "poison"
  | "plasma"
  | "shockwave"
  | "stormgun"
  | "dragon"
  | "zero"
  | "cluster"
  | "thousand"
  | "starbreaker"
  | "plague";

export interface WeaponDef {
  id: WeaponId;
  name: string;
  tag: WeaponSchool;
  fx: WeaponFx;
  dmg: number;
  cd: number;
  range: number;
  desc: string;
  evo?: boolean;
  color: string;
  melee?: boolean;
  rear?: boolean;
}

export const WEAPON_SCHOOLS: WeaponSchool[] = ["kinetic", "melee", "pierce", "element", "blast"];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  blaster: { id: "blaster", name: "脉冲枪", tag: "kinetic", fx: "kinetic", dmg: 14, cd: 0.52, range: 360, desc: "动能弹幕，Lv3/Lv5 各多 1 发", color: "#3dffd0" },
  shotgun: { id: "shotgun", name: "霰弹炮", tag: "melee", fx: "scatter", dmg: 6.5, cd: 0.95, range: 220, desc: "近距扇形散射，每级 +1 弹丸", color: "#ffd24a", melee: true },
  laser: { id: "laser", name: "激光炮", tag: "pierce", fx: "pierce", dmg: 36, cd: 1.35, range: 440, desc: "瞬发贯穿光束", color: "#ff4d8d" },
  missile: { id: "missile", name: "追踪导弹", tag: "blast", fx: "blast", dmg: 30, cd: 1.45, range: 480, desc: "自动锁敌命中溅射", color: "#ff9a3c", rear: true },
  tesla: { id: "tesla", name: "特斯拉线圈", tag: "element", fx: "lightning", dmg: 16, cd: 1.0, range: 280, desc: "命中后跳跃连锁", color: "#8af6ff" },
  flamer: { id: "flamer", name: "火焰喷射器", tag: "melee", fx: "fire", dmg: 4.5, cd: 0.15, range: 165, desc: "高频穿透灼烧", color: "#ff6a1a", melee: true },
  frost: { id: "frost", name: "冰霜射线", tag: "element", fx: "frost", dmg: 16, cd: 0.88, range: 350, desc: "穿透冰锥并减速 45%", color: "#b8f4ff" },
  blade: { id: "blade", name: "回旋刃", tag: "melee", fx: "orbit", dmg: 13, cd: 0, range: 78, desc: "绕本节旋转割草，每级 +1 刃", color: "#c9a0ff", melee: true },
  mine: { id: "mine", name: "地雷", tag: "blast", fx: "trap", dmg: 54, cd: 1.65, range: 0, desc: "在蛇尾轨迹布设感应雷", color: "#ff5d78", rear: true },
  sniper: { id: "sniper", name: "狙击炮", tag: "pierce", fx: "sniper", dmg: 72, cd: 1.95, range: 680, desc: "超远射程高暴击多穿透", color: "#f4f7ff", rear: true },
  boomerang: { id: "boomerang", name: "回旋镖", tag: "melee", fx: "boomerang", dmg: 22, cd: 1.18, range: 290, desc: "飞出折返双段穿透", color: "#e0a36a" },
  poison: { id: "poison", name: "剧毒瓶", tag: "element", fx: "poison", dmg: 13, cd: 1.55, range: 310, desc: "投掷后留持续毒区", color: "#9dff4a" },
  plasma: { id: "plasma", name: "等离子球", tag: "kinetic", fx: "plasma", dmg: 34, cd: 1.75, range: 400, desc: "慢速巨型能量球持续碾压", color: "#e070ff" },
  shockwave: { id: "shockwave", name: "震荡波", tag: "melee", fx: "shock", dmg: 32, cd: 1.9, range: 115, desc: "环形击退，保护武器节", color: "#ffe27a", melee: true },
  stormgun: { id: "stormgun", name: "风暴加特林", tag: "kinetic", fx: "kinetic", dmg: 14, cd: 0.14, range: 420, desc: "超高速双管旋转扫射，每发触发连锁电弧", color: "#c8fbff", evo: true },
  dragon: { id: "dragon", name: "龙息炮", tag: "melee", fx: "fire", dmg: 20, cd: 0.72, range: 280, desc: "喷射爆裂火弹并留下燃烧焦土", color: "#ff8a2a", evo: true, melee: true },
  zero: { id: "zero", name: "绝对零度", tag: "element", fx: "frost", dmg: 105, cd: 1.3, range: 560, desc: "三道宽幅冷冻光束，冻结普通怪 1.5 秒", color: "#d8fbff", evo: true },
  cluster: { id: "cluster", name: "天罚集束", tag: "blast", fx: "blast", dmg: 68, cd: 1.45, range: 520, desc: "重型导弹命中后分裂 5 枚集束炸弹", color: "#ffe14a", evo: true, rear: true },
  thousand: { id: "thousand", name: "千刃风暴", tag: "melee", fx: "orbit", dmg: 32, cd: 0.88, range: 120, desc: "6 把等离子巨刃护体并周期外射回收", color: "#e4c4ff", evo: true, melee: true },
  starbreaker: { id: "starbreaker", name: "歼星炮", tag: "pierce", fx: "sniper", dmg: 460, cd: 2.5, range: 1800, desc: "蓄能后发射贯穿全屏的毁灭光柱", color: "#ffffff", evo: true, rear: true },
  plague: { id: "plague", name: "瘟疫新星", tag: "element", fx: "poison", dmg: 62, cd: 1.15, range: 180, desc: "环形毒爆击退，中毒死亡扩散毒雾", color: "#b6ff62", evo: true },
};

export const BASE_WEAPON_IDS: WeaponId[] = [
  "blaster", "shotgun", "laser", "missile", "tesla", "flamer", "frost",
  "blade", "mine", "sniper", "boomerang", "poison", "plasma", "shockwave",
];

export const EVOS: { a: WeaponId; b: WeaponId; to: WeaponId }[] = [
  { a: "blaster", b: "tesla", to: "stormgun" },
  { a: "shotgun", b: "flamer", to: "dragon" },
  { a: "laser", b: "frost", to: "zero" },
  { a: "missile", b: "mine", to: "cluster" },
  { a: "blade", b: "boomerang", to: "thousand" },
  { a: "sniper", b: "plasma", to: "starbreaker" },
  { a: "poison", b: "shockwave", to: "plague" },
];

export const LEVEL_DMG = 0.28;
export const LEVEL_CD = 0.06;

export function weaponDamage(id: WeaponId, lv: number): number {
  const d = WEAPONS[id];
  if (d.evo) return d.dmg;
  return d.dmg * (1 + LEVEL_DMG * (Math.max(1, lv) - 1));
}

export function weaponCooldown(id: WeaponId, lv: number): number {
  const d = WEAPONS[id];
  if (d.evo || d.cd <= 0) return d.cd;
  return d.cd * Math.pow(1 - LEVEL_CD, Math.max(0, lv - 1));
}

export function weaponDps(id: WeaponId, lv = 1): number {
  const dmg = weaponDamage(id, lv);
  const cd = weaponCooldown(id, lv);
  if (id === "shotgun") return ((5 + lv) * dmg) / Math.max(0.05, cd);
  if (id === "flamer") return (2 * dmg) / Math.max(0.05, cd);
  if (id === "blade") return dmg * 12;
  if (cd <= 0) return dmg;
  return dmg / cd;
}

export type SlotBand = "front" | "mid" | "rear";

export function slotBand(bodyIndex: number): SlotBand {
  if (bodyIndex <= 3) return "front";
  if (bodyIndex <= 7) return "mid";
  return "rear";
}

export interface SynergyMods {
  dmgMul: number;
  cdMul: number;
  rangeMul: number;
  armor: number;
  superconduct: boolean;
  detonate: boolean;
  overload: number;
}

export interface SchoolBond {
  count: number;
  dmgMul: number;
  cdMul: number;
  tier: 0 | 3 | 5 | 7;
}

export function schoolBond(count: number): SchoolBond {
  if (count >= 7) return { count, dmgMul: 1.24, cdMul: 0.88, tier: 7 };
  if (count >= 5) return { count, dmgMul: 1.16, cdMul: 0.92, tier: 5 };
  if (count >= 3) return { count, dmgMul: 1.08, cdMul: 1, tier: 3 };
  return { count, dmgMul: 1, cdMul: 1, tier: 0 };
}

export function countSchool(ids: (WeaponId | null | undefined)[], school: WeaponSchool): number {
  return ids.filter((id) => id && WEAPONS[id].tag === school).length;
}

export function computeSynergy(
  bodyIndex: number,
  weaponId: WeaponId,
  leftId: WeaponId | null,
  rightId: WeaponId | null,
): SynergyMods {
  const def = WEAPONS[weaponId];
  const band = slotBand(bodyIndex);
  let dmgMul = 1;
  let cdMul = 1;
  let rangeMul = 1;
  let armor = 0;
  if (band === "front") {
    if (def.melee) dmgMul += 0.15;
    armor += 1;
  } else if (band === "mid") {
    cdMul *= 0.9;
  } else {
    rangeMul += 0.2;
    if (def.rear) dmgMul += 0.18;
  }

  const neighbors = [leftId, rightId].filter(Boolean) as WeaponId[];
  let superconduct = false;
  let detonate = false;
  let overload = 0;
  for (const nid of neighbors) {
    const n = WEAPONS[nid];
    const ice = def.fx === "frost" || weaponId === "zero";
    const bolt = def.fx === "lightning" || weaponId === "stormgun";
    const nIce = n.fx === "frost" || nid === "zero";
    const nBolt = n.fx === "lightning" || nid === "stormgun";
    if ((ice && nBolt) || (bolt && nIce)) superconduct = true;
    const fire = def.fx === "fire" || weaponId === "dragon";
    const tox = def.fx === "poison" || weaponId === "plague";
    const nFire = n.fx === "fire" || nid === "dragon";
    const nTox = n.fx === "poison" || nid === "plague";
    if ((fire && nTox) || (tox && nFire)) detonate = true;
    if (n.tag === def.tag) overload += 0.12;
  }
  overload = Math.min(0.24, overload);
  cdMul *= 1 / (1 + overload);
  return { dmgMul, cdMul, rangeMul, armor, superconduct, detonate, overload };
}

export function findEvolution(owned: { id: WeaponId; lv: number }[]): { a: WeaponId; b: WeaponId; to: WeaponId } | null {
  for (const ev of EVOS) {
    const main = owned.find((w) => w.id === ev.a && w.lv >= 5);
    const partner = owned.find((w) => w.id === ev.b);
    const already = owned.some((w) => w.id === ev.to);
    if (main && partner && !already) return ev;
  }
  return null;
}
