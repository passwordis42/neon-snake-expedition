/** R7：V7 战区/结算横幅、首局微引导与全链路快捷键 */

import type { RouteId } from "./r4";

export const V7_ZONES = ["zone_combat", "zone_elite", "zone_supply", "zone_mystery"] as const;
export const V7_BANNERS = ["victory_banner", "defeat_banner"] as const;

export const V7_KEYS = [
  ...V7_ZONES.map((id) => `zones/${id}`),
  ...V7_BANNERS.map((id) => `bg/${id}`),
] as const;

export const ZONE_BANNER: Record<RouteId, string> = {
  elite_zone: "zones/zone_elite",
  repair_zone: "zones/zone_supply",
  black_market_zone: "zones/zone_combat",
  rift_zone: "zones/zone_mystery",
};

export const GUIDE_DURATION = 8;

export const GUIDE_COPY = {
  desktop: "鼠标/WASD 移动 · 绕圈闭合触发盘绕绞杀 · 空格冲刺 · Q/E/R 战术技与大招",
  mobile: "左侧摇杆移动 · 绕圈触发盘绕绞杀 · 右下释放技能",
} as const;

export const SETTLE_MASK = 0.5;
