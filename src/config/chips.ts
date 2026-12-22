/** R2：18 件机甲核心芯片（遗物） */

export type ChipGroup = "coil" | "damage" | "subgun" | "economy";

export type ChipId =
  | "coil_volley"
  | "coil_cd"
  | "coil_heal"
  | "coil_shock"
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
  | "ult_refund";

export interface ChipDef {
  id: ChipId;
  name: string;
  desc: string;
  group: ChipGroup;
  color: string;
}

export const CHIP_PRICE = 65;

export const CHIP_GROUPS: { id: ChipGroup; name: string }[] = [
  { id: "coil", name: "盘绕系" },
  { id: "damage", name: "战损护阵系" },
  { id: "subgun", name: "副炮与融合系" },
  { id: "economy", name: "经济与战术系" },
];

export const CHIPS: Record<ChipId, ChipDef> = {
  coil_volley: { id: "coil_volley", name: "全弹齐射芯片", desc: "盘绕绞杀闭合瞬间触发全武器节免费齐射 1 次", group: "coil", color: "#3dffd0" },
  coil_cd: { id: "coil_cd", name: "高速绞杀芯片", desc: "盘绕冷却 -35%，面积门槛 -20%", group: "coil", color: "#7dffcf" },
  coil_heal: { id: "coil_heal", name: "战地虹吸芯片", desc: "每次盘绕击杀不少于 3 名敌人时回复 20 点，按苹果回血优先级分配", group: "coil", color: "#7dff9a" },
  coil_shock: { id: "coil_shock", name: "电磁易伤芯片", desc: "盘绕圈内敌人附加易伤 +30%，持续 4 秒", group: "coil", color: "#8af6ff" },
  last_stand: { id: "last_stand", name: "濒死过载芯片", desc: "武器节或究极节血量归零时进入过载 3 秒不停火，攻速临时提升，随后停火；每波每节限 1 次", group: "damage", color: "#ff7a22" },
  heavy_shield: { id: "heavy_shield", name: "重甲护盾芯片", desc: "每个重甲护卫节每波开始获得 60 点可吸收伤害的独立能量护盾", group: "damage", color: "#4cc9f0" },
  auto_nanobot: { id: "auto_nanobot", name: "纳米修复芯片", desc: "每 8 秒自动给最残血的武器节或究极节回复 12 点，可协助瘫痪节累积重启", group: "damage", color: "#9dff4a" },
  explode_normal: { id: "explode_normal", name: "殉爆装甲芯片", desc: "普通节被打爆消失时对周围 120 像素敌人造成 85 范围爆炸伤害与冲击波", group: "damage", color: "#ff5d78" },
  quick_reboot: { id: "quick_reboot", name: "快速重启芯片", desc: "瘫痪武器节重启阈值从 30% 降至 15%，究极节从 35% 降至 20%", group: "damage", color: "#ffe27a" },
  subgun_pierce: { id: "subgun_pierce", name: "穿甲副炮芯片", desc: "普通节与重甲节的轻型副炮获得 +1 穿透", group: "subgun", color: "#c9a0ff" },
  early_fuse: { id: "early_fuse", name: "早熟融合芯片", desc: "普通节自动或手动三合一融合阈值从 12 降至 9", group: "subgun", color: "#34d399" },
  overclock_amp: { id: "overclock_amp", name: "超频增幅芯片", desc: "每层重甲超频镀层额外提供 +10% 全副炮射速", group: "subgun", color: "#fbbf24" },
  tail_blade: { id: "tail_blade", name: "等离子尾刃芯片", desc: "蛇尾常驻拖出一道高速发光等离子尾刃，碰触敌人持续造成切割伤害", group: "subgun", color: "#e070ff" },
  bounty_magnet: { id: "bounty_magnet", name: "赏金磁力芯片", desc: "全局拾取吸附半径 +50%，金币获取 +20%", group: "economy", color: "#ffd24a" },
  dash_emp: { id: "dash_emp", name: "冲刺清弹芯片", desc: "每次开始冲刺时在起点释放 110 像素半径电磁脉冲，直接消除范围内敌方弹幕", group: "economy", color: "#38bdf8" },
  apple_surge: { id: "apple_surge", name: "能源超频芯片", desc: "吃苹果后全炮台射速 +25%，持续 4 秒，可刷新持续时间", group: "economy", color: "#7dff9a" },
  synergy_boost: { id: "synergy_boost", name: "共鸣增幅芯片", desc: "所有邻接共鸣（超导、爆燃、同频过载）的数值效果提升 50%", group: "economy", color: "#c084fc" },
  ult_refund: { id: "ult_refund", name: "能量回流芯片", desc: "释放大招后立即返还 20% 大招充能", group: "economy", color: "#f59e0b" },
};

export const CHIP_IDS: ChipId[] = [
  "coil_volley",
  "coil_cd",
  "coil_heal",
  "coil_shock",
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
];

export function hasChip(owned: readonly string[] | undefined, id: ChipId): boolean {
  return !!owned && owned.includes(id);
}

export function availableChips(owned: readonly string[]): ChipId[] {
  return CHIP_IDS.filter((id) => !owned.includes(id));
}

export function rollChipChoices(owned: readonly string[], n = 3, rng: () => number = Math.random): ChipId[] {
  const pool = availableChips(owned);
  const out: ChipId[] = [];
  const copy = [...pool];
  while (out.length < n && copy.length) {
    const i = Math.floor(rng() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}

export function isChapterChipShopWave(waveAfterClear: number): boolean {
  return waveAfterClear % 5 === 3;
}

export const CHIP_RULES = {
  coilCdMul: 0.65,
  coilAreaMul: 0.8,
  coilHealKills: 3,
  coilHealAmount: 20,
  coilShockVuln: 0.3,
  coilShockDur: 4,
  lastStandDur: 3,
  lastStandRate: 1.45,
  heavyShield: 60,
  nanobotInterval: 8,
  nanobotHeal: 12,
  explodeRadius: 120,
  explodeDamage: 85,
  rebootWeapon: 0.15,
  rebootUltimate: 0.2,
  rebootWeaponBase: 0.3,
  rebootUltimateBase: 0.35,
  fuseBase: 12,
  fuseEarly: 9,
  overclockRate: 0.1,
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
