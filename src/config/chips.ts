/** 机甲芯片只从敌人掉落，解锁背包后可在机库或中央补给站装配。 */

export type ChipGroup = "ram" | "damage" | "subgun" | "economy" | "build";

export type ChipId =
  | "ram_volley"
  | "ram_breaker"
  | "ram_siphon"
  | "ram_shock"
  | "last_stand"
  | "heavy_shield"
  | "auto_nanobot"
  | "explode_normal"
  | "quick_reboot"
  | "subgun_pierce"
  | "early_fuse"
  | "overclock_amp"
  | "tail_blade"
  | "bounty_magnet"
  | "dash_emp"
  | "apple_surge"
  | "synergy_boost"
  | "ult_refund"
  | "blast_core"
  | "cryo_core"
  | "heat_core"
  | "arc_core"
  | "kinetic_core"
  | "edge_core"
  | "trait_core"
  | "auto_attack";

export interface ChipDef {
  id: ChipId;
  name: string;
  desc: string;
  group: ChipGroup;
  color: string;
  minGrade?: 2 | 3;
}

export const CHIP_GROUPS: { id: ChipGroup; name: string }[] = [
  { id: "build", name: "武器联动系" },
  { id: "ram", name: "冲撞系" },
  { id: "damage", name: "核心防御系" },
  { id: "subgun", name: "副炮与融合系" },
  { id: "economy", name: "经济与战术系" },
];

export const CHIPS: Record<ChipId, ChipDef> = {
  blast_core: { id: "blast_core", name: "爆破扩容芯片", desc: "扩大爆炸半径和伤害，也能强化热能殉爆", group: "build", color: "#ff884d" },
  cryo_core: { id: "cryo_core", name: "深冷凝晶芯片", desc: "延长满层寒霜的武器冻结时间，攻击被冻结的敌人时增伤", group: "build", color: "#73edff" },
  heat_core: { id: "heat_core", name: "热能殉爆芯片", desc: "火焰武器附加灼烧，燃烧中的敌人被击毁时爆炸，可受爆破扩容加成", group: "build", color: "#ff5647" },
  arc_core: { id: "arc_core", name: "电弧接力芯片", desc: "尾刃命中释放电弧，武器连锁闪电额外跳跃并提高跳跃伤害", group: "build", color: "#bb92ff" },
  kinetic_core: { id: "kinetic_core", name: "动能校准芯片", desc: "脉冲、霰弹、狙击与动能合体炮的直接命中获得额外暴击率", group: "build", color: "#ffe475" },
  edge_core: { id: "edge_core", name: "刃轮切割芯片", desc: "提高环绕刀、回旋刃和等离子尾刃的伤害，命中时附加减速", group: "build", color: "#52ffb2" },
  trait_core: { id: "trait_core", name: "特性扩展芯片", desc: "每把终极武器可同时启用的特性上限，史诗 +1，传奇 +2。每种特性仍需消耗 1 个特性点。", group: "build", color: "#db92ff", minGrade: 2 },
  ram_volley: { id: "ram_volley", name: "冲撞齐射芯片", desc: "单次加速撞中 3 个敌人，或撞中精英、首领时，全部武器节免费齐射 1 次", group: "ram", color: "#3dffd0" },
  ram_breaker: { id: "ram_breaker", name: "破障芯片", desc: "冲刺撞击和冲刺尾刃伤害 +50%，击退距离 +40%，撞击消耗的能量减半", group: "ram", color: "#7dffcf" },
  ram_siphon: { id: "ram_siphon", name: "战地虹吸芯片", desc: "冲刺撞击每击破 1 名敌人，蛇头回复 5 点生命", group: "ram", color: "#7dff9a" },
  ram_shock: { id: "ram_shock", name: "电磁易伤芯片", desc: "被冲刺撞中的敌人附加易伤 +30%，持续 4 秒", group: "ram", color: "#8af6ff" },
  last_stand: { id: "last_stand", name: "濒死过载芯片", desc: "每波首次遭受致命伤时，蛇头保留 1 点生命，无敌 1.5 秒，武器攻速提升 45% 持续 3 秒", group: "damage", color: "#ff7a22" },
  heavy_shield: { id: "heavy_shield", name: "重甲护盾芯片", desc: "装配及每波开始时，蛇头护盾上限提高 30 点，每个重甲节再加 10 点，总加成最高 60 点", group: "damage", color: "#4cc9f0" },
  auto_nanobot: { id: "auto_nanobot", name: "纳米修复芯片", desc: "每 8 秒自动为蛇头修复 12 点生命", group: "damage", color: "#9dff4a" },
  explode_normal: { id: "explode_normal", name: "反应装甲芯片", desc: "蛇头失血时震退 120 像素内的敌人，造成 85 点基础爆炸伤害，冷却 3 秒", group: "damage", color: "#ff5d78" },
  quick_reboot: { id: "quick_reboot", name: "快速重启芯片", desc: "蛇头失血时，立即恢复 15 点加速能量", group: "damage", color: "#ffe27a" },
  subgun_pierce: { id: "subgun_pierce", name: "穿甲副炮芯片", desc: "普通节与重甲节的轻型副炮获得 +1 穿透", group: "subgun", color: "#c9a0ff" },
  early_fuse: { id: "early_fuse", name: "早熟融合芯片", desc: "普通节自动或手动三合一融合阈值从 9 降至 6", group: "subgun", color: "#34d399" },
  overclock_amp: { id: "overclock_amp", name: "超频增幅芯片", desc: "每层重甲超频镀层额外提供 +4% 全副炮射速", group: "subgun", color: "#fbbf24" },
  tail_blade: { id: "tail_blade", name: "等离子尾刃芯片", desc: "切割半径 +6，持续接触每秒额外造成 28 点伤害，尾技按型号固定增伤，不随攻速变化", group: "subgun", color: "#e070ff" },
  bounty_magnet: { id: "bounty_magnet", name: "赏金磁力芯片", desc: "全局拾取吸附半径 +50%，拾取金币 +20%", group: "economy", color: "#ffd24a" },
  dash_emp: { id: "dash_emp", name: "冲刺清弹芯片", desc: "每次按住加速时在起点释放 110 像素半径电磁脉冲，直接消除范围内敌方弹幕", group: "economy", color: "#38bdf8" },
  apple_surge: { id: "apple_surge", name: "能源超频芯片", desc: "吃苹果后全炮台射速 +25%，持续 4 秒，可刷新持续时间", group: "economy", color: "#7dff9a" },
  synergy_boost: { id: "synergy_boost", name: "共鸣增幅芯片", desc: "所有邻接共鸣（超导、爆燃、同频过载）的数值效果提升 50%", group: "economy", color: "#c084fc" },
  auto_attack: { id: "auto_attack", name: "自动攻击芯片", desc: "主副炮自动锁定射程内的敌人并开火。按住 C 或拖动右摇杆可临时瞄准", group: "economy", color: "#ffd059", minGrade: 3 },
  ult_refund: { id: "ult_refund", name: "能量回流芯片", desc: "释放大招后立即返还 20% 大招充能", group: "economy", color: "#f59e0b" },
};

export const CHIP_IDS: ChipId[] = [
  "ram_volley",
  "ram_breaker",
  "ram_siphon",
  "ram_shock",
  "last_stand",
  "heavy_shield",
  "auto_nanobot",
  "explode_normal",
  "quick_reboot",
  "subgun_pierce",
  "early_fuse",
  "overclock_amp",
  "tail_blade",
  "bounty_magnet",
  "dash_emp",
  "apple_surge",
  "synergy_boost",
  "ult_refund",
  "blast_core",
  "cryo_core",
  "heat_core",
  "arc_core",
  "kinetic_core",
  "edge_core",
  "trait_core",
  "auto_attack",
];

export function minChipGrade(id: ChipId): 0 | 2 | 3 {
  return CHIPS[id].minGrade ?? 0;
}

export function hasChip(owned: readonly string[] | undefined, id: ChipId): boolean {
  return !!owned && owned.includes(id);
}

export function availableChips(owned: readonly string[]): ChipId[] {
  return CHIP_IDS.filter((id) => !owned.includes(id));
}

export const CHIP_RULES = {
  ramBreakerDmg: 1.5,
  ramBreakerKnock: 1.4,
  ramBreakerEnergy: 0.5,
  ramSiphonHeal: 5,
  shockVuln: 0.3,
  shockDur: 4,
  lastStandGrace: 1.5,
  lastStandDur: 3,
  lastStandRate: 1.45,
  shieldBase: 30,
  shieldPerHeavy: 10,
  heavyShield: 60,
  nanobotInterval: 8,
  nanobotHeal: 12,
  explodeRadius: 120,
  explodeDamage: 85,
  counterCooldown: 3,
  rebootEnergy: 15,
  fuseBase: 9,
  fuseEarly: 6,
  overclockRate: 0.04,
  magnetMul: 1.5,
  goldMul: 1.2,
  dashEmpRadius: 110,
  appleSurgeRate: 1.25,
  appleSurgeDur: 4,
  synergyBoost: 1.5,
  ultRefund: 0.2,
  tailBladeDps: 28,
  tailBladeRadius: 16,
} as const;
