/** R4：战区路线、突发事件、远征热度、阵型预设与羁绊门槛 */

import type { EliteAffix } from "./r3";
import type { PocketId } from "./campaign";
import type { WeaponId, WeaponSchool } from "./weapons";

export type RouteId = "elite_zone" | "repair_zone" | "black_market_zone" | "rift_zone";
export type EventId = "orbital_drop" | "energy_surge" | "bounty_hunter" | "emp_storm" | "medic_convoy";
export type PresetId = "vanguard" | "balanced" | "sniper";
export type HeatLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const SCHOOL_BOND_TIERS = [2, 4, 6] as const;

export const ROUTES: Record<
  RouteId,
  { id: RouteId; name: string; risk: string; reward: string; icon: "route_elite" | "route_repair" | "route_blackmarket" | "route_rift" }
> = {
  elite_zone: {
    id: "elite_zone",
    name: "高危精英区",
    risk: "下波精英怪数量 x2，并附带随机词条",
    reward: "通关奖金翻倍，精英掉落芯片的概率更高",
    icon: "route_elite",
  },
  repair_zone: {
    id: "repair_zone",
    name: "维修空投区",
    risk: "波次内额外空投 4 颗强化苹果与 1 座临时修复站",
    reward: "通关后蛇头免费恢复 50% 血量",
    icon: "route_repair",
  },
  black_market_zone: {
    id: "black_market_zone",
    name: "武装黑市区",
    risk: "敌群偏高速袭扰，场内刷新黑市标记",
    reward: "下次补给站刷新免费，新武器 8 折，并额外 1 个武器箱",
    icon: "route_blackmarket",
  },
  rift_zone: {
    id: "rift_zone",
    name: "异世界裂隙区",
    risk: "出发进入异界，增援结束后清场返航",
    reward: "获得对应异世界高阶奖励",
    icon: "route_rift",
  },
};

export const ROUTE_IDS: RouteId[] = ["elite_zone", "repair_zone", "black_market_zone", "rift_zone"];

export const EVENTS: Record<
  EventId,
  { id: EventId; name: string; desc: string; icon: "event_airdrop" | "event_overload" | "event_bounty" | "event_emp_storm" | "event_repair_swarm"; dur: number }
> = {
  orbital_drop: { id: "orbital_drop", name: "轨道空投", desc: "蛇头在占领圈停留累计 4 秒，获得辅助装备、武器箱与 6 金币，辅助齐全改送重甲，蛇节满载额外给 12 金币", icon: "event_airdrop", dur: 26 },
  energy_surge: { id: "energy_surge", name: "能源过载", desc: "持续 12 秒，全蛇射速 +40%，敌移速 +20%", icon: "event_overload", dur: 12 },
  bounty_hunter: { id: "bounty_hunter", name: "赏金猎手", desc: "限时击杀高速逃逸精英，掉落 12 金币", icon: "event_bounty", dur: 25 },
  emp_storm: { id: "emp_storm", name: "电磁风暴", desc: "外圈收缩至安全区，圈外每秒受到 2.5 点伤害，存活后获得 10 金币，蛇头恢复 15% 生命值", icon: "event_emp_storm", dur: 18 },
  medic_convoy: { id: "medic_convoy", name: "修复无人机群", desc: "3 架医疗机横穿战场，每击落 1 架必掉 1 颗能源苹果", icon: "event_repair_swarm", dur: 20 },
};

export const EVENT_IDS: EventId[] = ["orbital_drop", "energy_surge", "bounty_hunter", "emp_storm", "medic_convoy"];

export const EVENT_RULES = {
  minWave: 6,
  triggerMin: 14,
  triggerMax: 20,
  chance: 0.35,
  windowMin: 22,
  windowMax: 28,
  dropRadius: 130,
  dropHold: 4,
  dropGold: 6,
  surgeDur: 12,
  surgeFire: 1.4,
  surgeEnemySpd: 1.2,
  bountyDur: 25,
  bountyHpMul: 4.5,
  bountyGold: 12,
  empDur: 18,
  empSafeW: 1600,
  empSafeH: 1100,
  // 持续伤害独立于无敌帧后，保留原实测每秒约 2 至 3 点的强度。
  empDps: 2.5,
  empGold: 10,
  empHeal: 0.15,
  medicCount: 3,
  medicDur: 20,
} as const;

export const HEAT_LEVELS: {
  lv: HeatLevel;
  id: string;
  name: string;
  desc: string;
  soul: number;
}[] = [
  { lv: 0, id: "heat_none", name: "标准远征", desc: "无额外热度修正", soul: 0 },
  { lv: 1, id: "heat_shot_spd", name: "弹幕加速", desc: "敌弹速 +20%", soul: 20 },
  { lv: 2, id: "heat_boss_hp", name: "首领装甲", desc: "Boss 总血量 +25%，可破坏部位血量 +20%", soul: 40 },
  { lv: 3, id: "heat_wither", name: "枯萎果园", desc: "苹果回复 -15%，刷新间隔 +15%", soul: 60 },
  { lv: 4, id: "heat_elite_rate", name: "精英潮汐", desc: "精英率 +10%，Wave 2 起出现", soul: 80 },
  { lv: 5, id: "heat_enemy_hp", name: "硬化敌群", desc: "普通与精英敌兵血量 +30%", soul: 100 },
  { lv: 6, id: "heat_hazard_freq", name: "机关过载", desc: "地形机关触发频率 +35%", soul: 125 },
  { lv: 7, id: "heat_double_affix", name: "双重词条", desc: "第 3 章起精英怪 40% 携带双词条", soul: 150 },
  { lv: 8, id: "heat_repair_cost", name: "昂贵维修", desc: "补给站刷新费用 +35%，修复费涨幅上限 +20%", soul: 175 },
  { lv: 9, id: "heat_boss_rage", name: "提前狂怒", desc: "Boss 半血二阶段提前至 65% 触发", soul: 200 },
  { lv: 10, id: "heat_iron_snake", name: "钢铁战蛇", desc: "蛇头受击无敌帧 0.45 秒降至 0.34 秒，全敌伤 +20%", soul: 250 },
];

export const PRESETS: Record<PresetId, { id: PresetId; name: string; desc: string; icon: "preset_vanguard" | "preset_balanced" | "preset_sniper" }> = {
  vanguard: { id: "vanguard", name: "前锋突击", desc: "近战、散射、护体武器与重甲护卫节优先排第 1-3 节，元素放中段，远程放尾段", icon: "preset_vanguard" },
  balanced: { id: "balanced", name: "均衡推进", desc: "重甲节与核心武器交错布置，优先配对能触发邻接共鸣的武器", icon: "preset_balanced" },
  sniper: { id: "sniper", name: "远程炮阵", desc: "前两节优先布置重甲副炮，远程武器移至尾段", icon: "preset_sniper" },
};

export const PRESET_IDS: PresetId[] = ["vanguard", "balanced", "sniper"];

export const AURA_BY_AFFIX: Record<EliteAffix, string> = {
  elite_frenzy: "auras/aura_frenzy",
  elite_split: "auras/aura_split",
  elite_shield: "auras/aura_fortress",
  elite_gravity: "auras/aura_vamp",
};

export const DECAL_BY_CHAPTER = ["decals/decal_ch1_neon", "decals/decal_ch2_lava", "decals/decal_ch3_void", "decals/decal_ch4_waste"] as const;

export const BOSS_CUTIN_KEYS = [
  "boss_cutins/cutin_boss_beetle",
  "boss_cutins/cutin_boss_furnace",
  "boss_cutins/cutin_boss_void",
  "boss_cutins/cutin_boss_mech_python",
  "boss_cutins/cutin_boss_abyss_eye",
] as const;

export const SCHOOL_ICON: Record<WeaponSchool, "set_kinetic" | "set_melee" | "set_pierce" | "set_elemental" | "set_blast"> = {
  kinetic: "set_kinetic",
  melee: "set_melee",
  pierce: "set_pierce",
  element: "set_elemental",
  blast: "set_blast",
};

export const SCHOOL_NAME: Record<WeaponSchool, string> = {
  kinetic: "动能",
  melee: "近战",
  pierce: "穿透",
  element: "元素",
  blast: "爆破",
};

export const AFFIX_ICON: Record<EliteAffix, "affix_frenzy" | "affix_split" | "affix_shield" | "affix_gravity"> = {
  elite_frenzy: "affix_frenzy",
  elite_split: "affix_split",
  elite_shield: "affix_shield",
  elite_gravity: "affix_gravity",
};

export const RIFT_POCKETS: PocketId[] = ["treasure", "trial", "cursed", "orchard"];

export const REAR_WEAPONS: WeaponId[] = ["sniper", "missile", "laser", "mine", "cluster", "starbreaker", "zero"];
export const MELEE_WEAPONS: WeaponId[] = ["shotgun", "flamer", "blade", "shockwave", "dragon", "thousand"];
export const ELEMENT_WEAPONS: WeaponId[] = ["tesla", "frost", "poison", "stormgun", "plague", "acidrain", "arcrail"];

export const PARTICLE_CAP = 180;
export const BULLET_CAP = 280;
export const ENEMY_CAP = 65;
export const ENEMY_BULLET_CAP = 220;
export const VFX_CAP = 48;
