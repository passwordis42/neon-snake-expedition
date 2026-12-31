import { OVERCHARGE, ULT_CHARGE, ultPowerText } from "./ultCharge";
import { attackInterval } from "./attackSpeed";

export interface PerkDef {
  r: number;
  name: string;
  desc: string;
  max?: number;
}

export const RARITY = [
  { name: "普通", color: "#cfd8dc" },
  { name: "优秀", color: "#4cc9f0" },
  { name: "史诗", color: "#c77dff" },
  { name: "传奇", color: "#ffd24a" },
];

export const LEGACY_INTERVAL = { drone: attackInterval(0.35), thunder: attackInterval(2) } as const;
export const GALE_DRAIN_DISCOUNT = 20;
export const LEGACY_RATE = { rapid: 4, ammo: 12 } as const;
export const SCHOLAR_CAP = 5;
export function scholarPercent(rank = 0): number {
  return 15 * Math.max(0, Math.min(rank, SCHOLAR_CAP));
}

export const PERKS: Record<string, PerkDef> = {
  power: { r: 0, name: "火力强化", desc: "全部伤害 +12%" },
  rapid: { r: 0, name: "速射", desc: `射速 +${LEGACY_RATE.rapid}%` },
  eagle: { r: 0, name: "鹰眼", desc: "射程 +15%" },
  tough: { r: 0, name: "厚皮", desc: "蛇头最大生命 +10，并回复 10" },
  regen: { r: 0, name: "再生", desc: "蛇头每秒回复 0.5 生命", max: 1 },
  armor: { r: 0, name: "鳞甲", desc: "护甲 +1", max: 5 },
  magnet: { r: 0, name: "磁铁", desc: "拾取范围 +36 px", max: 4 },
  agile: { r: 0, name: "灵敏", desc: "巡航移速 +3%，与巡航调校合计最多 +15%", max: 4 },
  crit: { r: 0, name: "致命", desc: "暴击率 +8%", max: 5 },
  scholar: { r: 0, name: "学者", desc: `经验获取 +${scholarPercent(1)}%，与经验分析合计最多 +${scholarPercent(SCHOLAR_CAP)}%`, max: SCHOLAR_CAP },
  greedy: { r: 0, name: "贪财", desc: "拾取金币 +15%" },
  harvest: { r: 0, name: "果农", desc: `苹果额外 +${ULT_CHARGE.appleBonus}% 大招能量，地图苹果更多`, max: 3 },
  pierce: { r: 1, name: "穿甲弹", desc: "所有子弹穿透 +1", max: 3 },
  blast: { r: 1, name: "爆破专家", desc: "爆炸与毒雾范围 +25%", max: 3 },
  vamp: { r: 1, name: "吸血", desc: "击杀时 4% 几率回复蛇头 3 生命", max: 3 },
  thorns: { r: 1, name: "荆棘", desc: "蛇头受伤或盘踞反击，造成 25 点基础伤害", max: 1 },
  ram: { r: 1, name: "铁头", desc: "冲刺撞击伤害 +60%", max: 2 },
  longbody: { r: 1, name: "长身", desc: "每节身体额外 +1% 伤害", max: 3 },
  fasthand: { r: 1, name: "快手", desc: "武器冷却 -8%，经验 +10%", max: 2 },
  toxic: { r: 1, name: "剧毒", desc: "毒、火持续伤害 +40%", max: 2 },
  multi: { r: 2, name: "多重射击", desc: "所有投射物数量 +1", max: 2 },
  slot: { r: 2, name: "扩展挂架", desc: "立即获得 1 节普通节", max: 2 },
  dashInv: { r: 2, name: "疾风", desc: `加速时每秒消耗的能量减少 ${GALE_DRAIN_DISCOUNT}%`, max: 1 },
  overheat: { r: 2, name: "过载", desc: "蛇头生命低于 40% 时伤害 +50%", max: 1 },
  ultpower: { r: 2, name: "超载核心", desc: ultPowerText(1), max: OVERCHARGE.max },
  phoenix: { r: 3, name: "凤凰之羽", desc: "死亡时满血复活", max: 1 },
  overlord: { r: 3, name: "霸主", desc: "全部伤害 +40%", max: 1 },
  ammo: { r: 3, name: "无尽弹匣", desc: `射速 +${LEGACY_RATE.ammo}%`, max: 1 },
  nine: { r: 3, name: "九命", desc: "蛇头最大生命 +30 并回满", max: 1 },
  midas: { r: 3, name: "点金手", desc: "拾取金币 +100%", max: 1 },
  thunder: { r: 3, name: "雷神之怒", desc: `每 ${LEGACY_INTERVAL.thunder.toFixed(2)} 秒对附近敌人降下落雷`, max: 1 },
  drone: { r: 3, name: "护卫无人机", desc: `每 ${LEGACY_INTERVAL.drone.toFixed(2)} 秒从蛇头向近敌射击`, max: 1 },
};
