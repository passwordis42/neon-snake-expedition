import { attackInterval } from "./attackSpeed";
/** 策划案 v1.0：开放竞技场、移动与冲刺撞击 */

export const ARENA = {
  width: 3600,
  height: 2400,
  margin: 48,
} as const;

export const MOVE = {
  baseSpeed: 216,
  dashSpeed: 450,
  dashCost: 32,
  dashRegen: 18,
  energyMax: 100,
  dashHysteresis: 8,
  turnRate: 6.2,
  dashTurnRate: 9.1, // 提速后维持约 49 像素的冲刺转弯半径
  sharpTurnMul: 1.25,
  sharpTurnAngle: Math.PI / 2,
  mouseDeadzone: 28,
  minTurnRadius: 35,
  cameraLerp: 8.5,
} as const;

export const TRAIL = {
  firstGap: 34,
  bodyGap: 28,
  ultimateGap: 36,
  historyStep: 4,
  maxPoints: 2400,
} as const;

/** 冲刺撞击：冲刺中的蛇头是一件武器，撞谁、花多少能量由玩家决定。 */
export const RAM = {
  baseDamage: 34,
  damagePerWave: 7,
  cooldown: 0.45,
  reach: 12,
  knock: 520,
  perkAdd: 0.6,
  energyLight: 3,
  energyHeavy: 9,
  frostFreeze: 1.5,
  volleyHits: 3,
  highlightHits: 3,
} as const;

export const SUBGUN = {
  damage: 6,
  cooldown: attackInterval(1.3),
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
