/** R6：V6 勋章、结算评级、手感阈值与混音指标 */

import type { AchievementId } from "./achievements";

export const V6_MEDALS = [
  "rank_s",
  "rank_a",
  "rank_b",
  "medal_heat10",
  "medal_endless",
  "ach_basic",
  "ach_build",
  "ach_skill",
  "ach_endgame",
  "ach_endless",
] as const;

export const V6_KEYS = V6_MEDALS.map((id) => `medals/${id}`);

export type RankGrade = "S" | "A" | "B";

export const RANK_MEDAL: Record<RankGrade, string> = {
  S: "medals/rank_s",
  A: "medals/rank_a",
  B: "medals/rank_b",
};

export type AchCategory = "basic" | "build" | "skill" | "endgame" | "endless";

export const ACH_CATEGORY_MEDAL: Record<AchCategory, string> = {
  basic: "medals/ach_basic",
  build: "medals/ach_build",
  skill: "medals/ach_skill",
  endgame: "medals/ach_endgame",
  endless: "medals/ach_endless",
};

export const ACH_CATEGORY_NAME: Record<AchCategory, string> = {
  basic: "基础",
  build: "构筑",
  skill: "技巧",
  endgame: "终局",
  endless: "无尽",
};

export const ACH_CATEGORY_OF: Record<AchievementId, AchCategory> = {
  first_win: "basic",
  coil_master: "basic",
  flawless_wave: "basic",
  tycoon: "basic",
  campaign_bosses: "basic",
  full_fire: "build",
  fusion_master: "build",
  chip_collector: "build",
  armor_break: "skill",
  event_ace: "skill",
  heat_1: "endgame",
  heat_5: "endgame",
  heat_10: "endgame",
  endless_25: "endless",
  endless_30: "endless",
  hyper_core: "endless",
};

export const JUICE = {
  sharpOmega: 7.4,
  sparkCountMin: 2,
  sparkCountMax: 3,
  tailWhip: 7.5,
  dashShield: 1,
  dashTailStretch: 1.35,
  dashDecay: 7.2,
  recoilPx: 2.5,
  recoilMs: 90,
  coilHitstop: 0.045,
  coilGuard: 0.35,
  coilGuardDr: 0.5,
  partHitstop: 0.06,
  lowHpRatio: 0.28,
} as const;

export const AUDIO_MIX = {
  threshold: -14,
  ratio: 6,
  attack: 0.003,
  release: 0.12,
  shootGapMs: 42,
  hitGapMs: 38,
  pitchJitter: 0.06,
  maxVoices: 12,
  bgmFade: 0.22,
} as const;

export const SNAKE_R6 = {
  neonDashRate: 1.18,
  neonDashDur: 2.5,
  emberBurnBonus: 0.12,
  frostCoilVuln: 1.25,
  frostUltVuln: 1.4,
} as const;
