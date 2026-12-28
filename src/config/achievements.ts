/** R5：16 项里程碑成就 */

import { SOUL_REWARD_MULTIPLIER } from "./souls";

export type AchievementId =
  | "first_win"
  | "ram_master"
  | "full_fire"
  | "armor_break"
  | "fusion_master"
  | "chip_collector"
  | "event_ace"
  | "heat_1"
  | "heat_5"
  | "heat_10"
  | "endless_25"
  | "endless_30"
  | "flawless_wave"
  | "tycoon"
  | "campaign_bosses"
  | "hyper_core";

export interface AchievementDef {
  id: AchievementId;
  name: string;
  desc: string;
  goal: number;
  souls: number;
  evo: number;
}

const BASE_ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_win", name: "初次胜利", desc: "击败机械巨蟒，完成四章主线", goal: 1, souls: 40, evo: 1 },
  { id: "ram_master", name: "撞击大师", desc: "单局用冲刺撞击击破 30 名敌兵", goal: 30, souls: 50, evo: 1 },
  { id: "full_fire", name: "火力全开", desc: "激活任意流派 6 件套羁绊", goal: 1, souls: 45, evo: 1 },
  { id: "armor_break", name: "破甲专家", desc: "累计摧毁 5 个 Boss 部位", goal: 5, souls: 55, evo: 1 },
  { id: "fusion_master", name: "融合大师", desc: "合成超级武器风暴加特林", goal: 1, souls: 60, evo: 2 },
  { id: "chip_collector", name: "芯片收藏家", desc: "累计收集 18 种机甲芯片", goal: 18, souls: 70, evo: 2 },
  { id: "event_ace", name: "突发事件达人", desc: "累计完成 8 次战场突发事件", goal: 8, souls: 45, evo: 1 },
  { id: "heat_1", name: "热力征服者 I", desc: "以 Heat 1 及以上通关远征", goal: 1, souls: 30, evo: 1 },
  { id: "heat_5", name: "热力征服者 V", desc: "以 Heat 5 及以上通关远征", goal: 5, souls: 80, evo: 2 },
  { id: "heat_10", name: "热力征服者 X", desc: "以 Heat 10 通关远征", goal: 10, souls: 160, evo: 3 },
  { id: "endless_25", name: "无尽先锋", desc: "无尽远征抵达 Wave 25", goal: 25, souls: 70, evo: 2 },
  { id: "endless_30", name: "无尽远征", desc: "无尽远征抵达 Wave 30", goal: 30, souls: 110, evo: 3 },
  { id: "flawless_wave", name: "无伤清波", desc: "蛇头未受伤完成任意一波", goal: 1, souls: 35, evo: 1 },
  { id: "tycoon", name: "经济大亨", desc: "单局同时持有 400 金币", goal: 400, souls: 50, evo: 1 },
  { id: "campaign_bosses", name: "四章猎首", desc: "累计击败 4 名章节首领", goal: 4, souls: 40, evo: 1 },
  { id: "hyper_core", name: "超维猎手", desc: "击败无尽强化首领并取得超维核心", goal: 1, souls: 90, evo: 2 },
];

export const ACHIEVEMENTS: AchievementDef[] = BASE_ACHIEVEMENTS.map(def => ({
  ...def, souls: def.souls * SOUL_REWARD_MULTIPLIER,
}));

export const ACHIEVEMENT_IDS: AchievementId[] = ACHIEVEMENTS.map((a) => a.id);

export function achievementById(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
