/** R15：玩法评审落地用的原型数值。全部用于本轮测试，不改手绘素材。 */

export const SMALL_COIL = {
  samples: 11,
  maxTrail: 286,
  minIndexGap: 8,
  closeDist: 58,
  minArea: 4200,
  damage: 12,
  slowMul: 0.6,
  slowDur: 1,
  cooldown: 3,
  largeWait: 0.25,
} as const;

export const CONTACT = {
  interval: 0.35,
  ramDamage: 16,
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
  appleWidth: 26,
  crateWidth: 38,
  outlineDesktop: 1.6,
  outlinePhone: 1,
} as const;

/** 蛇头方向标：尖端在前进方向外侧，底边贴着外圈，不盖住机甲原画。 */
export const HEAD_MARK = {
  ring: 30,
  tip: 39,
  base: 30.5,
  half: 5.5,
} as const;

export const DARK_OUTLINE_ALPHA = 0.5;

export const DARK_ENEMY_OUTLINE = ["tank", "splitter", "worm", "elite_commander", "sniperE"] as const;

export const CHARGER = {
  minDist: 180,
  maxDist: 320,
  aim: 0.6,
  lock: 0.2,
  dash: 220,
  stun: 0.8,
  speed: 280,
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
  trainAt: 8,
  trainRadius: 48,
  successUntil: 22,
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

export const BOSS_PLAN = {
  lockTail: 0.2,
  beetleCharge: 196,
  beetleWarn: 196,
} as const;

export const DAILY_STREAM = {
  spawn: 0x51a11,
  loot: 0x1007,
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

export const COIL_FEEDBACK = {
  closeHint: 0.3,
  hitstop: 0.045,
  poly: 0.32,
} as const;
