import { BOMBER } from "../config/bomber";
import { WEAPONS, type WeaponId } from "../config/weapons";

/** 「外环扩径」独立于刀刃宽度，只扩外圈。旧档射程与全体射程仍缩放内外两圈。 */
export const ORBIT_CAP = 100;
export function bladeOuterRadius(rangeMul = 1, orbit = 0) {
  return WEAPONS.blade.range * rangeMul * (1 + Math.min(ORBIT_CAP, orbit) / 100);
}

/** 原地布雷与环形脉冲没有独立的投射距离，避免出现无效射程卡。 */
export function hasRange(id: WeaponId): boolean {
  return id !== "mine" && id !== "shockwave" && id !== "plague";
}

/** 与战斗基础尺寸对应。光束、刀片和弹体显示完整宽度，圆形区域显示半径。 */
const areaInfo: Record<WeaponId, [string, number]> = {
  blaster: ["弹径", 10], shotgun: ["弹丸直径", 8], laser: ["光束宽度", 20],
  missile: ["爆炸半径", 64], tesla: ["连锁半径", 180], flamer: ["火焰直径", 16],
  frost: ["冰锥直径", 12], blade: ["刀刃宽度", 20], mine: ["爆炸半径", 70],
  sniper: ["弹径", 10], boomerang: ["飞镖直径", 20], poison: ["毒区半径", 70],
  plasma: ["球体直径", 32], shockwave: ["冲击半径", WEAPONS.shockwave.range],
  kestrel: ["弹径", 8], harrier: ["爆炸半径", BOMBER.radius], kite: ["连锁半径", 180],
  swift: ["斩击宽度", 30], sawwing: ["切割半径", 42], maul: ["锤击半径", 65],
  stormgun: ["弹径", 12], dragon: ["爆炸半径", 48], zero: ["光束宽度", 40],
  cluster: ["爆炸半径", 110], thousand: ["刀刃宽度", 20], starbreaker: ["光束宽度", 54],
  plague: ["冲击半径", WEAPONS.plague.range], carrier: ["爆炸半径", 106], valkyrie: ["近战半径", 94],
};

export function areaLabel(id: WeaponId) { return areaInfo[id][0]; }
export function areaSize(id: WeaponId, multiplier: number): string {
  const base = areaInfo[id][1];
  return String(Number((base * multiplier).toFixed(1)));
}
