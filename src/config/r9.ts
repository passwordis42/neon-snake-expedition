/** R9：Combo 经济档、技能就绪脉冲、暂停放弃确认与微引导间距 */

export const COMBO_GOLD = {
  t10: 10,
  t25: 25,
  t50: 50,
  mul10: 1.05,
  mul25: 1.1,
  mul50: 1.15,
} as const;

export const SKILL_READY = {
  pulseMs: 350,
  pulseSec: 0.35,
} as const;

export const ABANDON_CONFIRM = {
  resetSec: 3,
  idleLabel: "放弃本局返回机库",
  armedLabel: "再次点击确认放弃本局",
} as const;

export const GUIDE_CLEARANCE = {
  stripGap: 12,
} as const;

export const EMP_SURVIVE = {
  gold: 65,
  healRatio: 0.15,
} as const;

export const HEALTHY_ROUTE_POOL = ["elite_zone", "black_market_zone", "rift_zone"] as const;
