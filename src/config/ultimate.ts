/** 原始尺寸使用世界像素，范围加成在发射时统一叠乘。 */
export const STORM_BURST_CHANCE = 0.15;
export const DRAGON_VOLLEY = 6;
export const CARRIER_BOMB = 2.5;
export const PLAGUE_BOSS_HIT = 1.45;
export const CLUSTER = {
  blast: 143, subBlast: 83.2, inner: 109.2, outer: 214.5, lock: 416,
} as const;

export const VALKYRIE = {
  radius: 128,
  cuts: [
    { at: 0.075, damage: 0.55, angle: 0.7 },
    { at: 0.15, damage: 0.55, angle: -0.78 },
    { at: 0.26, damage: 0.5, angle: 0.12 },
  ],
} as const;
