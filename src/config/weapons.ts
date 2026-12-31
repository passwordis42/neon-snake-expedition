import { CARRIER_BOMB, CLUSTER, DRAGON_VOLLEY, PLAGUE_BOSS_HIT, VALKYRIE } from "./ultimate";
import { attackInterval, BASE_ATTACK_RATE } from "./attackSpeed";
/** 20 种基础武器，12 组三件同协与超级武器。站位和邻接独立结算。 */

export const MINE_FIELD = { lifetime:9, capacity:9, interval:attackInterval(2.2) } as const;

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

export type StrikerId = "swift" | "sawwing" | "maul" | "valkyrie";
export type AircraftId = StrikerId | "kestrel" | "harrier" | "kite" | "carrier";
export type WeaponId =
  | AircraftId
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
  | "sunwheel"
  | "arcrail"
  | "acidrain"
  | "plague";

export interface WeaponDef {
  id: WeaponId;
  name: string;
  tag: WeaponSchool;
  school: WeaponSchool;
  fx: WeaponFx;
  dmg: number;
  cd: number;
  range: number;
  orbitRadius?: number;
  desc: string;
  evo?: boolean;
  color: string;
  melee?: boolean;
  rear?: boolean;
  airborne?: boolean;
}

export const WEAPON_SCHOOLS: WeaponSchool[] = ["kinetic", "melee", "pierce", "element", "blast"];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  blaster: { id: "blaster", name: "脉冲枪", tag: "kinetic", school: "kinetic", fx: "kinetic", dmg: 14, cd: attackInterval(0.52), range: 360, desc: "直射高速动能弹", color: "#3dffd0" },
  shotgun: { id: "shotgun", name: "霰弹炮", tag: "kinetic", school: "kinetic", fx: "scatter", dmg: 6.5, cd: attackInterval(0.95), range: 220, desc: "六发均匀扇射，贴身集火", color: "#ffd24a", melee: true },
  laser: { id: "laser", name: "激光炮", tag: "pierce", school: "pierce", fx: "pierce", dmg: 36, cd: attackInterval(1.35), range: 440, desc: "瞬发贯穿光束", color: "#ff4d8d" },
  missile: { id: "missile", name: "追踪导弹", tag: "blast", school: "blast", fx: "blast", dmg: 30, cd: attackInterval(1.45), range: 480, desc: "自动锁敌命中溅射", color: "#ff9a3c", rear: true },
  tesla: { id: "tesla", name: "特斯拉线圈", tag: "element", school: "element", fx: "lightning", dmg: 15, cd: attackInterval(1.0), range: 280, desc: "命中后跳跃连锁", color: "#8af6ff" },
  // 喷火器每次同时发出双股火流，基础频率单独下调 20%。
  flamer: { id: "flamer", name: "火焰喷射器", tag: "melee", school: "melee", fx: "fire", dmg: 3.8, cd: 0.15 / 0.8, range: 165, desc: "双股火流向外扩张，穿透灼烧", color: "#ff6a1a", melee: true },
  frost: { id: "frost", name: "冰霜射线", tag: "element", school: "element", fx: "frost", dmg: 17, cd: attackInterval(0.88), range: 350, desc: "冰锥贯穿，每层减速 12%，叠满 4 层冻结 0.3 秒", color: "#b8f4ff" },
  blade: { id: "blade", name: "回旋刃", tag: "melee", school: "melee", fx: "orbit", dmg: 12, cd: 0, range: 78, desc: "绕本节旋转切割，每两级 +1 刃。外环扩径可使外圈直径翻倍", color: "#c9a0ff", melee: true },
  mine: { id: "mine", name: "地雷", tag: "blast", school: "blast", fx: "trap", dmg: 48, cd: MINE_FIELD.interval, range: 0, desc: `蛇尾布雷，保留 ${MINE_FIELD.lifetime} 秒，最多 ${MINE_FIELD.capacity} 颗`, color: "#ff5d78", rear: true },
  sniper: { id: "sniper", name: "狙击炮", tag: "pierce", school: "pierce", fx: "sniper", dmg: 64, cd: attackInterval(1.95), range: 680, desc: "远射贯穿，自动优先首领与精英", color: "#f4f7ff", rear: true },
  boomerang: { id: "boomerang", name: "回旋镖", tag: "pierce", school: "pierce", fx: "boomerang", dmg: 22, cd: attackInterval(1.18), range: 290, desc: "飞出折返双段穿透", color: "#e0a36a" },
  poison: { id: "poison", name: "剧毒瓶", tag: "element", school: "element", fx: "poison", dmg: 18, cd: attackInterval(1.55), range: 310, desc: "越过前排，在目标附近随机落地，铺毒 3.2 秒", color: "#9dff4a" },
  plasma: { id: "plasma", name: "等离子球", tag: "kinetic", school: "kinetic", fx: "plasma", dmg: 34, cd: attackInterval(1.75), range: 400, desc: "慢速巨型能量球持续碾压", color: "#e070ff" },
  shockwave: { id: "shockwave", name: "震荡波", tag: "blast", school: "blast", fx: "shock", dmg: 34, cd: attackInterval(1.9), range: 115, desc: "以本节为中心，击退周围敌人", color: "#ffe27a", melee: true },
  swift: { id: "swift", name: "燕刃突击机", tag: "melee", school: "melee", fx: "orbit", dmg: 13, cd: attackInterval(0.67), range: 360, desc: "双翼刃掠过敌阵，沿冲撞路径切割", color: "#4cffe1", airborne: true, melee: true },
  sawwing: { id: "sawwing", name: "轮锯猎机", tag: "melee", school: "melee", fx: "orbit", dmg: 5, cd: attackInterval(0.24), range: 310, desc: "双轮锯贴身环绕，持续切割近敌", color: "#ffb738", airborne: true, melee: true },
  maul: { id: "maul", name: "破城锤机", tag: "melee", school: "melee", fx: "shock", dmg: 31, cd: attackInterval(1.42), range: 340, desc: "双翼重甲冲撞，震击周围敌人", color: "#b49aff", airborne: true, melee: true },
  valkyrie: { id: "valkyrie", name: "御刃天枢", tag: "melee", school: "melee", fx: "orbit", dmg: 210, cd: attackInterval(0.72), range: 450, desc: "贴敌复制尾武，追加三段裂空连斩，末击横扫周围敌人。甩尾时同步追击", color: "#ffdc60", airborne: true, evo: true, melee: true },
  kestrel: { id: "kestrel", name: "隼翼截击机", tag: "kinetic", school: "kinetic", fx: "kinetic", dmg: 7, cd: attackInterval(0.58), range: 390, desc: "自主追敌免伤 · 双管机炮平行齐射", color: "#55f5ce", airborne: true },
  harrier: { id: "harrier", name: "鹞式轰炸机", tag: "blast", school: "blast", fx: "blast", dmg: 34, cd: attackInterval(1.4), range: 420, desc: "追击敌群 · 飞到目标上空投弹，返航后装填", color: "#ffc359", airborne: true },
  kite: { id: "kite", name: "风筝电磁机", tag: "element", school: "element", fx: "lightning", dmg: 15, cd: attackInterval(1), range: 335, desc: "优先密集敌群 · 电磁脉冲连跳两次", color: "#9bafff", airborne: true },
  carrier: { id: "carrier", name: "天穹母舰", tag: "blast", school: "blast", fx: "blast", dmg: 128, cd: attackInterval(1), range: 510, desc: "自主追敌免伤 · 贯穿双炮、电网与重型空袭协同打击", color: "#fff086", airborne: true, evo: true },
  stormgun: { id: "stormgun", name: "风暴加特林", tag: "kinetic", school: "kinetic", fx: "kinetic", dmg: 49, cd: attackInterval(0.12), range: 480, desc: "双管高速齐射，穿透弹命中后连锁电击 2 个目标", color: "#c8fbff", evo: true },
  dragon: { id: "dragon", name: "龙息炮", tag: "melee", school: "melee", fx: "fire", dmg: 136.8, cd: attackInterval(1.36), range: 330, desc: "扇形喷出 6 枚爆裂火球，落点留下燃烧带", color: "#ff8a2a", evo: true, melee: true },
  zero: { id: "zero", name: "绝对零度", tag: "element", school: "element", fx: "frost", dmg: 255, cd: attackInterval(0.94), range: 600, desc: "三道冰晶光束贯穿，每轮叠 2 层寒霜。满 4 层冻结 1.5 秒，解冻后免控 3 秒", color: "#d8fbff", evo: true },
  cluster: { id: "cluster", name: "天罚集束", tag: "blast", school: "blast", fx: "blast", dmg: 325, cd: attackInterval(1.2), range: 600, desc: `追踪弹爆炸半径 ${CLUSTER.blast}，再向周围撒出 5 枚延时子弹药`, color: "#ffe14a", evo: true, rear: true },
  thousand: { id: "thousand", name: "千刃风暴", tag: "melee", school: "melee", fx: "orbit", dmg: 122, cd: attackInterval(0.86), range: 270, orbitRadius: 132, desc: "6 把巨刃护身，向四周发射 6 枚可折返飞刃", color: "#e4c4ff", evo: true, melee: true },
  starbreaker: { id: "starbreaker", name: "歼星炮", tag: "pierce", school: "pierce", fx: "sniper", dmg: 860, cd: attackInterval(1.95), range: 1800, desc: "贯穿全场的光柱引发目标点爆破", color: "#ffffff", evo: true, rear: true },
  sunwheel: { id: "sunwheel", name: "焚日双轮", tag: "melee", school: "melee", fx: "fire", dmg: 204, cd: attackInterval(0.78), range: 410, desc: "两枚炽热锯轮交叉贯穿敌阵，点燃目标 2 秒", color: "#ff7438", evo: true, melee: true },
  arcrail: { id: "arcrail", name: "雷隼轨炮", tag: "pierce", school: "pierce", fx: "lightning", dmg: 680, cd: attackInterval(1.04), range: 810, desc: "电磁轨道贯穿敌列，首个命中点放电，连锁 3 个目标", color: "#78baff", evo: true, rear: true },
  acidrain: { id: "acidrain", name: "蚀骨弹幕", tag: "blast", school: "blast", fx: "poison", dmg: 320, cd: attackInterval(1.26), range: 545, desc: "横向排布三枚腐蚀弹，依次引爆并留下 2 秒酸池", color: "#9af54b", evo: true, rear: true },
  plague: { id: "plague", name: "瘟疫新星", tag: "element", school: "element", fx: "poison", dmg: 275, cd: attackInterval(0.86), range: 255, desc: "毒环侵蚀敌人，直接命中首领时伤害 +45%，感染者死亡时留下毒雾", color: "#b6ff62", evo: true },
};

export function isAirborne(id?: WeaponId | null): id is AircraftId {
  return !!id && !!WEAPONS[id]?.airborne;
}

/** 千刃风暴的环刃单独结算，外掷弹仍须瞄准。 */
export function isAutonomous(id: WeaponId): boolean {
  return isAirborne(id) || id === "blade" || id === "mine" || id === "shockwave" || id === "plague";
}

export function weaponSchool(id: WeaponId): WeaponSchool {
  return WEAPONS[id].school;
}

export const BASE_WEAPON_IDS: WeaponId[] = [
  "blaster", "shotgun", "laser", "missile", "tesla", "flamer", "frost",
  "blade", "mine", "sniper", "boomerang", "poison", "plasma", "shockwave",
  "kestrel", "harrier", "kite", "swift", "sawwing", "maul",
];

/** a 为获得同协改造的主武器，也是合体后保留的位置。 */
export interface Evolution {
  a: WeaponId;
  b: WeaponId;
  c: WeaponId;
  to: WeaponId;
  name: string;
  effect: string;
}

export const MAX_WEAPON_LEVEL = 10;
export const FUSION_LEVEL = MAX_WEAPON_LEVEL;
export function weaponLevel(lv: number): number {
  return Math.min(MAX_WEAPON_LEVEL, Math.max(1, Math.floor(lv) || 1));
}

export const EVOS: Evolution[] = [
  { a: "blaster", b: "tesla", c: "shotgun", to: "stormgun", name: "电弧脉冲", effect: "脉冲弹带电，命中后跳向附近另一名敌人" },
  { a: "laser", b: "frost", c: "tesla", to: "zero", name: "冰棱折射", effect: "激光附加 1 层寒霜，满 4 层冻结 0.6 秒" },
  { a: "shotgun", b: "flamer", c: "missile", to: "dragon", name: "熔火霰弹", effect: "霰弹变成燃烧弹，命中后持续灼烧 2 秒" },
  { a: "missile", b: "mine", c: "blaster", to: "cluster", name: "双联追猎", effect: "追踪导弹每轮加射一枚威力为 60% 的副弹" },
  { a: "boomerang", b: "blade", c: "frost", to: "thousand", name: "霜刃双飞", effect: "双镖交叉折返，命中后减速 1.6 秒" },
  { a: "sniper", b: "plasma", c: "laser", to: "starbreaker", name: "磁轨伴星", effect: "狙击弹后方跟随一颗贯穿等离子球" },
  { a: "shockwave", b: "poison", c: "mine", to: "plague", name: "腐蚀震波", effect: "震荡波变成毒环，命中后持续侵蚀 3 秒" },
  { a: "kestrel", b: "harrier", c: "kite", to: "carrier", name: "空中编队", effect: "截击机的双管炮弹携带电弧，命中后跳向另一名敌人" },
  { a: "swift", b: "sawwing", c: "maul", to: "valkyrie", name: "凌空斩阵", effect: "燕刃突击机追加一道反向斩击，造成 65% 伤害" },
  { a: "flamer", b: "blade", c: "sawwing", to: "sunwheel", name: "锯齿火线", effect: "双股火流之间加射一枚贯穿火锯，造成 80% 伤害" },
  { a: "plasma", b: "sniper", c: "kite", to: "arcrail", name: "离子引雷", effect: "每颗等离子球首次命中时向附近 2 个目标放电，各造成 45% 伤害" },
  { a: "poison", b: "harrier", c: "shockwave", to: "acidrain", name: "震裂毒囊", effect: "每瓶毒液落地时额外引爆一次，造成 100% 范围伤害" },
];

export function ingredients(ev: Evolution): WeaponId[] {
  return [ev.a, ev.b, ev.c];
}

export interface EquippedWeapon {
  id: WeaponId;
  lv: number;
  trial?: boolean;
}

/** 只看同一时刻正式装备的三种武器，不要求相邻。选择合体时重新核对，防止卖出、撤销或共享材料导致误吞。 */
export function triadProgress(owned: readonly EquippedWeapon[]) {
  const levels = new Map<WeaponId, number>();
  for (const w of owned) if (!w.trial) levels.set(w.id, Math.max(w.lv, levels.get(w.id) || 0));
  return EVOS.map((ev) => {
    const parts = ingredients(ev).map((id) => ({ id, lv: levels.get(id) || 0 }));
    const count = parts.filter((w) => w.lv > 0).length;
    const fused = levels.has(ev.to);
    return { ev, parts, count, fused, active: count === 3, ready: !fused && parts.every((w) => w.lv >= FUSION_LEVEL) };
  });
}

export type TriadProgress = ReturnType<typeof triadProgress>[number];

export function findEvolution(owned: readonly EquippedWeapon[], to?: WeaponId): Evolution | null {
  return triadProgress(owned).find((p) => p.ready && (!to || p.ev.to === to))?.ev ?? null;
}

export const LEVEL_DMG = 0.05;

export function weaponDamage(id: WeaponId, lv: number): number {
  const d = WEAPONS[id];
  return d.evo ? d.dmg : d.dmg * (1 + LEVEL_DMG * (weaponLevel(lv) - 1));
}

export function weaponCooldown(id: WeaponId, _lv: number): number {
  return WEAPONS[id].cd;
}

export function weaponDps(id: WeaponId, lv = 1): number {
  const dmg = weaponDamage(id, lv);
  const cd = Math.max(0.05, weaponCooldown(id, lv) || 0.8);
  switch (id) {
    case "shotgun":
      return (6 * dmg * 0.58) / cd;
    case "missile":
      return (dmg * 1.32) / cd;
    case "tesla":
      return (dmg * (1 + 0.62 * 2)) / cd;
    case "flamer":
      return (2 * dmg * 0.52) / cd;
    case "frost":
      return (dmg * 1.38) / cd;
    case "blade":
      return dmg * 2.28 * BASE_ATTACK_RATE;
    case "sniper":
      return (dmg * 0.92) / cd;
    case "boomerang":
      return (dmg * 1.62) / cd;
    case "poison":
      return dmg / cd + dmg * 0.92;
    case "plasma":
      return (dmg * 1.48) / cd;
    case "shockwave":
      return (dmg * 1.55) / cd;
    case "valkyrie": return dmg * VALKYRIE.cuts.reduce((sum, cut) => sum + cut.damage, 1.65) / cd;
    case "maul": return dmg * 1.4 / cd;
    case "carrier":
      // 单体估算按双主炮、电网直击和一枚主航弹计，不含对其他目标的连锁。
      return (dmg * (2 + 1 + CARRIER_BOMB)) / cd;
    case "kestrel":
    case "kite":
    case "stormgun":
      return (dmg * 2) / cd;
    case "dragon":
      // 大型近距目标六发全中的直击估计，不预支目标在地火中的停留时间。
      return (dmg * DRAGON_VOLLEY) / cd;
    case "zero":
      // 与近距首领靶相同，按三道冰束全部命中估算。
      return (dmg * 3) / cd;
    case "cluster":
      return (dmg * 2.05) / cd;
    case "thousand":
      return (dmg * 3.65) / cd;
    case "starbreaker":
      return (dmg * 1.35) / cd;
    case "sunwheel": return dmg * 2.5 / cd;
    case "arcrail": return dmg / cd; // 电弧只跳向其他目标。
    case "acidrain": return dmg * 1.9 / cd;
    case "plague":
      return dmg * PLAGUE_BOSS_HIT / cd + dmg * 0.5; // 首领直击与持续感染。
    default:
      return dmg / cd;
  }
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
  tier: 0 | 2 | 4 | 6;
}

export function schoolBond(count: number): SchoolBond {
  if (count >= 6) return { count, dmgMul: 1.24, cdMul: 0.88, tier: 6 };
  if (count >= 4) return { count, dmgMul: 1.16, cdMul: 0.92, tier: 4 };
  if (count >= 2) return { count, dmgMul: 1.08, cdMul: 1, tier: 2 };
  return { count, dmgMul: 1, cdMul: 1, tier: 0 };
}

export function schoolPieces(id: WeaponId | null | undefined): number {
  if (!id) return 0;
  return WEAPONS[id].evo ? 2 : 1;
}

export function countSchool(ids: (WeaponId | null | undefined)[], school: WeaponSchool): number {
  return ids.reduce((n, id) => n + (id && weaponSchool(id) === school ? schoolPieces(id) : 0), 0);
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
    if (weaponSchool(nid) === weaponSchool(weaponId)) overload += 0.12;
  }
  overload = Math.min(0.24, overload);
  cdMul *= 1 / (1 + overload);
  return { dmgMul, cdMul, rangeMul, armor, superconduct, detonate, overload };
}
