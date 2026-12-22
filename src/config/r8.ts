/** R8：连击窗口、部位破甲、章节首刷与预警时长 */

export const COMBO = {
  window: 3.5,
  magnetAt: 10,
  magnetMul: 1.15,
  goldAt10: 10,
  goldAt25: 25,
  goldAt50: 50,
  goldMul10: 1.05,
  goldMul25: 1.1,
  goldMul50: 1.15,
  clearKills: 8,
  clearWindow: 2.4,
} as const;

export const PART_BREAK = {
  vulnMul: 1.25,
  hitstop: 0.05,
  banner: "部位破甲！Boss 易伤 +25%",
} as const;

export const BOSS_WARN = {
  charge: 0.85,
  laser: 1.05,
  star: 1.0,
  furnace: 0.9,
} as const;

export const CHAPTER_FIRST_SHOP_WAVES = [5, 10, 15] as const;

export const SHOP_REROLL = {
  base: 15,
  step: 5,
} as const;

export const BOSS_PART_NAME: Record<string, string> = {
  carapace: "甲壳",
  valve: "散热阀",
  node: "观测节点",
  turret: "炮塔",
  core: "暴露核心",
  eye: "复眼",
  wreck: "残骸",
};

export const LEVEL_CAT: Record<string, string> = {
  wup: "武器升级",
  wnew: "新增武装",
  perk: "被动强化",
  chip: "机甲芯片",
  branch: "Lv3 分支",
};
