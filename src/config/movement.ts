/** 策划案 v1.0：开放竞技场、移动与盘绕绞杀 */

export const ARENA = {
  width: 3600,
  height: 2400,
  margin: 48,
} as const;

export const MOVE = {
  baseSpeed: 240,
  dashSpeed: 390,
  dashCost: 32,
  dashRegen: 18,
  energyMax: 100,
  dashHysteresis: 8,
  turnRate: 6.2,
  dashTurnRate: 7.9,
  sharpTurnMul: 1.25,
  sharpTurnAngle: Math.PI / 2,
  mouseDeadzone: 28,
  minTurnRadius: 38,
  cameraLerp: 8.5,
} as const;

export const TRAIL = {
  firstGap: 34,
  bodyGap: 28,
  ultimateGap: 36,
  historyStep: 4,
  maxPoints: 2400,
} as const;

export const COIL = {
  minSegments: 8,
  minArea: 22000,
  cooldown: 4,
  closeDist: 58,
  previewDist: 75,
  baseDamage: 120,
  damagePerSeg: 18,
  executeHpRatio: 0.25,
} as const;

export const SUBGUN = {
  damage: 6,
  cooldown: 1.3,
  range: 260,
  staggerMs: 60,
  bulletSpeed: 520,
  bulletAlpha: 0.5,
  heavyShots: 2,
} as const;

export const APPLE = {
  baseHeal: 35,
  chapterBonus: 4,
  ultCharge: 0.04,
} as const;
