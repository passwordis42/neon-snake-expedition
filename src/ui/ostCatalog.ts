import type { BgmTrack } from "../engine/music";

export const OST_GROUPS = ["机库", "战区", "首领", "异界"] as const;

export interface OstTrack {
  id: BgmTrack;
  title: string;
  scene: string;
  duration: number;
  group: typeof OST_GROUPS[number];
}

/** 使用场景音乐表的秒数显示曲长，打开曲库时无需加载所有音频。 */
export const OST_TRACKS: readonly OstTrack[] = [
  { id: "T00", title: "Hangar Wake", scene: "远征启动", duration: 110.52, group: "机库" },
  { id: "S01", title: "Calibration Tick", scene: "机库整备", duration: 80, group: "机库" },
  { id: "S02", title: "Resupply Point", scene: "中央补给站", duration: 148.84, group: "机库" },
  { id: "S03", title: "sterile grid", scene: "武器测试场", duration: 48, group: "机库" },

  { id: "M01", title: "Neon Overpass", scene: "霓虹高架城", duration: 94.80, group: "战区" },
  { id: "M02", title: "Molten Foundry March", scene: "熔岩锻造厂", duration: 124.80, group: "战区" },
  { id: "M03", title: "Frost-Portal Loop", scene: "虚空观测站", duration: 179.92, group: "战区" },
  { id: "M04", title: "Gravity Well Protocol", scene: "机械废土核", duration: 88, group: "战区" },
  { id: "Z01", title: "Elite Wave Combat", scene: "高危精英区", duration: 109.96, group: "战区" },
  { id: "Z02", title: "Mid-Battle Repair", scene: "维修空投区", duration: 59.96, group: "战区" },
  { id: "Z03", title: "Black Market Scramble", scene: "武装黑市区", duration: 105.48, group: "战区" },

  { id: "B01-1", title: "Armored Beetle", scene: "巨像甲虫 · 一阶段", duration: 94.96, group: "首领" },
  { id: "B01-2", title: "E Minor Overdrive", scene: "巨像甲虫 · 二阶段", duration: 173.20, group: "首领" },
  { id: "B02-1", title: "Furnace Core", scene: "熔炉之心 · 一阶段", duration: 88.52, group: "首领" },
  { id: "B02-2", title: "Overheating Machine", scene: "熔炉之心 · 二阶段", duration: 118.80, group: "首领" },
  { id: "B03-1", title: "Gravitational Lock", scene: "虚空吞噬者 · 一阶段", duration: 192.40, group: "首领" },
  { id: "B03-2", title: "Gravity Well Spiral", scene: "虚空吞噬者 · 二阶段", duration: 119.12, group: "首领" },
  { id: "B04-1", title: "Final Protocol", scene: "机械巨蟒 · 一阶段", duration: 216.12, group: "首领" },
  { id: "B04-2", title: "Ember-Steel Ascension", scene: "机械巨蟒 · 二阶段", duration: 120, group: "首领" },
  { id: "B05-1", title: "Phrygian Dominant Protocol", scene: "深渊之眼 · 一阶段", duration: 108.64, group: "首领" },
  { id: "B05-2", title: "Doppelganger Spiral", scene: "深渊之眼 · 二阶段", duration: 114.44, group: "首领" },

  { id: "R01", title: "Vault Breach Protocol", scene: "黄金宝库", duration: 58, group: "异界" },
  { id: "R02", title: "Neon Orchard Dash", scene: "生命果园", duration: 59.60, group: "异界" },
  { id: "R03", title: "Enemy Horde", scene: "试炼之间", duration: 61.96, group: "异界" },
  { id: "R04", title: "Forbidden Chamber", scene: "诅咒深渊", duration: 160.56, group: "异界" },
];
