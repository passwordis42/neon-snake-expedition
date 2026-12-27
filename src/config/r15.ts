/** R15：玩法评审落地用的原型数值。全部用于本轮测试，不改手绘素材。 */

export const CONTACT = {
  interval: 0.35,
} as const;

export const BLADE_HIT = {
  interval: 0.12,
  tipRadius: 10,
} as const;

export const VISUAL = {
  enemyScale: 1.31,
  beetleWidth: 148,
  headWidth: 58,
  gemWidth: 19,
  coinWidth: 19,
  appleWidth: 42,
  magnetWidth: 44,
  crateWidth: 46,
  relicWidth: 38,
} as const;

/** 蛇头方向标：尖端在前进方向外侧，底边贴着外圈，不盖住机甲原画。 */
export const HEAD_MARK = {
  ring: 30,
  tip: 39,
  base: 30.5,
  half: 5.5,
} as const;

export const CHARGER = {
  minDist: 180,
  maxDist: 380,
  aim: 0.6,
  lock: 0.2,
  dash: 300,
  stun: 0.8,
  speed: 460,
} as const;

export const SUMMONER = {
  range: 260,
  windup: 1.2,
  count: 2,
  cap: 4,
} as const;

export const TUTORIAL = {
  crateAhead: 180,
  crystalArc: 7,
  coins: 4,
  ramAt: 5,
  quietSec: 6,
  ramPack: 3,
  ramAhead: 230,
  coilAt: 14,
  coilAhead: 300,
  coilHint: 12,
  waveLen: 38,
} as const;

export const TRIAL = {
  weapons: ["shotgun", "frost"] as const,
  keepMul: 0.7,
} as const;

export const BUILD = {
  frontMeleeBonus: 0.15,
  rearStart: 8,
  rearBonus: 0.18,
} as const;

/** 首领环形弹幕的安全通道：半角与相对玩家方位的偏移（弧度） */
export const LANE = { half: 0.44, offset: 0.62, drift: 0.3 } as const;

export const BOSS_PLAN = {
  lockTail: 0.2,
  beetleCharge: 196,
  beetleWarn: 196,
} as const;

export const DAILY_STREAM = {
  spawn: 0x51a11,
  loot: 0x1007,
  timedCrate: 0xc4a7e,
  shop: 0x5e0b,
} as const;

export const ENDLESS_REWARD = {
  campaignClearSouls: 120,
} as const;

export const SPAWN_SAFE = {
  retries: 8,
  telegraph: 0.5,
  pad: 28,
} as const;

export const CAMERA_LEAD = 0.08;
