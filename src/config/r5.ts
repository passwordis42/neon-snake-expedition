/** R5：无尽缩放、性能硬上限、Heat 公平护栏与超维核心 */

export const ENDLESS_START = 21;

export const ENDLESS_SCALE = {
  hpLinear: 0.16,
  hpPow: 1.045,
  dmgCap: 3.5,
  spdCap: 1.45,
  shotCap: 1.45,
} as const;

export const PERF_CAPS = {
  enemies: 65,
  enemyBullets: 220,
  particles: 180,
  overflowEliteAdd: 0.08,
  overflowHpPerSkip: 0.035,
} as const;

export const HEAT_FAIR = {
  heat7DualEliteCap: 3,
  heat8RepairMulCap: 1.2,
  heat9ClearRadius: 220,
  heat9Warn: 1.0,
} as const;

export const ENDLESS_SHOP = {
  overclock: {
    id: "overclock_mod",
    name: "超频模组",
    desc: "全伤 +4%，全武器射速 +3%，可无限叠购",
    dmg: 0.04,
    rate: 0.03,
    basePrice: 48,
    priceStep: 15,
  },
  nano: {
    id: "nano_armor",
    name: "纳米装甲",
    desc: "蛇头生命上限 +4%，护甲 +0.35，最多叠购 10 层",
    hp: 0.04,
    armor: 0.35,
    basePrice: 52,
    priceStep: 12,
    maxCount: 10,
  },
} as const;

export const HYPER_CORE = {
  dmg: 0.15,
  slot: 1,
} as const;

export const PORTRAIT_BY_SNAKE = {
  neon: "portraits/portrait_neon",
  ember: "portraits/portrait_lava",
  volt: "portraits/portrait_thunder",
  frost: "portraits/portrait_frost",
  midas: "portraits/portrait_gold",
} as const;

export const V5_KEYS = [
  "bg/title_emblem",
  "portraits/portrait_neon",
  "portraits/portrait_lava",
  "portraits/portrait_thunder",
  "portraits/portrait_frost",
  "portraits/portrait_gold",
  "vfx_hi/boss_warning_emblem",
  "vfx_hi/emp_shock",
  "vfx_hi/fusion_burst",
  "vfx_hi/overclock_wave",
] as const;

export const SETTINGS_KEY = "neonSnakeArmed_settings";

export type QualitySetting = "auto" | "high" | "medium" | "low";

export type ShakeLevel = "standard" | "gentle" | "off";

export type TurnFeelSetting = "standard" | "agile";

export type RadioLanguage = "zh" | "en" | "ja";
export type RadioDensity = "alerts" | "standard" | "live";

export interface GameSettings {
  musicVolume: number;
  effectsVolume: number;
  voiceVolume: number;
  radioOn: boolean;
  radioCaptions: boolean;
  radioLanguage: RadioLanguage;
  radioDensity: RadioDensity;
  quality: QualitySetting;
  volume: number;
  bgm: boolean;
  shake: ShakeLevel;
  hitstop: boolean;
  dmgNumbers: boolean;
  turnFeel: TurnFeelSetting;
  reduceMotion: boolean;
  touchAutoAttack: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  quality: "auto",
  volume: 0.85,
  bgm: true,
  musicVolume: .30,
  effectsVolume: .85,
  voiceVolume: .90,
  radioOn: true,
  radioCaptions: true,
  radioLanguage: "zh",
  radioDensity: "standard",
  shake: "standard",
  hitstop: true,
  dmgNumbers: true,
  turnFeel: "standard",
  reduceMotion: false,
  touchAutoAttack: true,
};
