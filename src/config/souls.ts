import { CAMPAIGN, WAVES_PER_CH } from "./campaign";

/** 仅用于生成新奖励。余额、存档凭据和消费金额已经是实际蛇魂数。 */
export const SOUL_REWARD_MULTIPLIER = 2;

/** 双倍结算前的波次收入。首章每波 6，之后主线每波 5，额外无尽波仍为 4。
 * 只按通关波数累计，断点、悬赏、每日首通和已领过的奖励都不参与重算。 */
export function waveSoulBase(cleared: number, endlessCleared = 0): number {
  const campaign = Math.max(0, Math.min(CAMPAIGN, cleared - endlessCleared));
  return cleared * 4 + campaign + Math.min(campaign, WAVES_PER_CH);
}
