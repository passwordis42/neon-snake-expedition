/** 玩家武器的基础频率。间隔为秒，环刃转动和接触判定共用同一时间倍率。 */
export const BASE_ATTACK_RATE = 0.85;

export function attackInterval(seconds: number): number {
  return seconds / BASE_ATTACK_RATE;
}

/** 攻速词条累加到 0.1 个百分点，避免多次升级后显示浮点尾数。 */
export function ratePoints(value: number): number {
  return Math.round(value * 10) / 10;
}

/** 环刃每秒公转的弧度，战场与详情面板使用相同的角速度。 */
export const ORBIT_RADIANS = 5;

export function turnsPerSecond(speed = BASE_ATTACK_RATE): number {
  return ORBIT_RADIANS * speed / (2 * Math.PI);
}
