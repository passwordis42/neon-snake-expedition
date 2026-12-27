/** 以进度条百分点计。倍率只作用于战斗中获得的能量，开场预充、释放返还及维修消耗保持固定。 */
const gain = 1.5;
export const ULT_CHARGE = {
  apple: 4 * gain,
  appleBonus: 1 * gain,
  graze: 6 * gain,
  grazeCap: 25 * gain,
  tacticalCap: 30 * gain,
  altar: 25 * gain,
  spore: 6 * gain,
} as const;

export const OVERCHARGE = { max: 2, damage: 50 } as const;

export function ultPowerText(rank: number) {
  return `大招伤害 +${rank * OVERCHARGE.damage}%，每颗苹果额外充能 +${rank * ULT_CHARGE.appleBonus}%`;
}
