/** 玩家武器的基础频率。间隔为秒，环刃转动和接触判定共用同一时间倍率。 */
export const BASE_ATTACK_RATE = 0.85;

export function attackInterval(seconds: number): number {
  return seconds / BASE_ATTACK_RATE;
}

/** 仅把本帧刚过冷却终点的余量带到下一轮。已就绪的待机武器没有余量，
 * 长帧也最多开火一次，不把欠下的轮数攒到下一帧。 */
export function nextWeaponCooldown(previous: number, elapsed: number, interval: number): number {
  const overrun = previous > 0 ? Math.max(0, elapsed - previous) : 0;
  return Math.max(0, interval - overrun);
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
