/** 可交互地形数值：水面、草地、可撞开的墙与爆燃罐。 */

export const WATER = {
  snakeMul: 0.74,
  enemyMul: 0.58,
  /** 离开水面后仍保持潮湿的时间 */
  wetT: 2.5,
  shockMul: 1.5,
  fireMul: 0.6,
  /** 电击潮湿目标时，向同一水面里的其他敌人传导的伤害比例 */
  conduct: 0.45,
  conductGap: 0.4,
  electricT: 0.9,
  freezeT: 5.5,
  iceSnakeMul: 1.14,
  iceTurnMul: 0.72,
  /** 冰面上的击退衰减倍率，越小滑得越远 */
  iceSlide: 0.36,
} as const;

export const GRASS = {
  stepX: 40,
  stepY: 29,
  /** 躲在草里时，远程敌人只能在这个距离内发现蛇头 */
  sight: 150,
  burnT: 2.1,
  spreadT: 0.26,
  spreadR: 66,
  regrowT: 15,
  burnDps: 20,
  burnDpsPerWave: 4,
  snakeDps: 9,
} as const;

export const WALL = {
  long: 88,
  thick: 42,
  hp: 150,
  hpPerWave: 9,
  /** 我方弹药对墙的伤害比例，避免自动武器顺手把掩体拆光 */
  shotMul: 0.35,
  ramEnergy: 7,
  debris: 7,
  debrisDmg: 16,
  debrisPerWave: 3,
  /** 敌人被击退撞墙的最低速度与换算 */
  slamSpeed: 210,
  slamDmg: 0.09,
  slamPerWave: 0.012,
  slamStun: 0.7,
} as const;

export const BARREL = {
  r: 17,
  hp: 16,
  blast: 120,
  dmg: 70,
  dmgPerWave: 14,
  snakeDmg: 24,
  chainDelay: 0.14,
  /** 被敌方弹药打爆时的引信，留出躲避时间 */
  enemyFuse: 0.6,
} as const;

export interface TerrainPlan {
  pools: number;
  fields: number;
  walls: number;
  barrels: number;
  waterDeep: [number, number, number];
  waterRim: number;
  grass: [string, string];
  grassTip: string;
  /** 干草更快烧开 */
  dry: boolean;
}

export const TERRAIN_BY_CHAPTER: TerrainPlan[] = [
  { pools: 6, fields: 7, walls: 15, barrels: 10, waterDeep: [10, 52, 92], waterRim: 0x3fd8ff, grass: ["#0f3b3f", "#1f8a86"], grassTip: "#5dffe0", dry: false },
  { pools: 4, fields: 5, walls: 14, barrels: 18, waterDeep: [14, 60, 74], waterRim: 0x58e6d8, grass: ["#4a2a12", "#b0672a"], grassTip: "#ffc46b", dry: true },
  { pools: 7, fields: 6, walls: 13, barrels: 10, waterDeep: [42, 24, 96], waterRim: 0xa48bff, grass: ["#2a1d58", "#6a4bd0"], grassTip: "#d9b8ff", dry: false },
  { pools: 7, fields: 6, walls: 17, barrels: 14, waterDeep: [20, 70, 44], waterRim: 0x7dffa8, grass: ["#233a14", "#6c9a2c"], grassTip: "#d4ff6e", dry: true },
];
