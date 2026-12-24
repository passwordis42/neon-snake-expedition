import { WAVES_PER_CH } from "../config/campaign";
import { ELITE } from "../config/r3";

export function startingGold(savings: number, characterBonus: number): number {
  return 2 + savings * 3 + characterBonus;
}

/** 波次从 0 计。清场奖励独立于拾取加成，保证新号即使没捡到金币也能买一件辅助。 */
export function clearReward(wave: number, boss: boolean, eliteZone: boolean): number {
  const base = wave < WAVES_PER_CH ? 24 : 29;
  return (base + Math.round(wave * 1.5) + (boss ? 6 : 0)) * (eliteZone ? 2 : 1);
}

/** 后期怪群更密。精英只提高掉率，单次掉落面额保持不变。 */
export function coinDropChance(base: number, wave: number, elite: boolean): number {
  // 教学波有引导金币。随后仅提高击杀掉率，保留零拾取时的通关奖励。
  const drop = wave === 0 ? 0.72 : 1.08;
  return Math.min(1, base * drop * (elite ? ELITE.goldMul : 1) / (1 + wave * 0.085));
}

/** 小额掉落的百分比加成累积到下一枚，不在每次拾取时四舍五入。 */
export function creditCoin(value: number, bonus: number, carry: number): { add: number; carry: number } {
  const sum = value * (1 + bonus) + carry;
  const add = Math.floor(sum + 1e-8);
  return { add, carry: Math.max(0, sum - add) };
}

/** 固定残值，满级回收金额也低于最低黑市试装保留价。 */
export function saleRefund(level: number): number {
  return Math.floor((28 + 5 * (Math.min(5, level) - 1)) * 0.35);
}
