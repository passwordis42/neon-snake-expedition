export const WAVES_PER_CH = 5;
export const CAMPAIGN = 20;

export const CHAPTERS = [
  {
    name: "霓虹高架城",
    theme: "暗紫赛博电路",
    bg: 0x0b0714,
    accent: "#c45bff",
    hazard: "单向电磁加速带，顺行移速 +35%；可破坏路障掩体",
  },
  {
    name: "熔岩锻造厂",
    theme: "焦黑工业钢板",
    bg: 0x140804,
    accent: "#ff7a22",
    hazard: "周期性岩浆喷口，提前 1.5 秒地面红圈预警",
  },
  {
    name: "虚空观测站",
    theme: "深蓝星界阵列",
    bg: 0x070614,
    accent: "#8f6bff",
    hazard: "成对量子折跃门，蛇头钻入可跨屏，冷却 8 秒",
  },
  {
    name: "机械废土核",
    theme: "青绿高压电网",
    bg: 0x041210,
    accent: "#2dffd2",
    hazard: "可击碎电磁塔，击破后 EMP 瘫痪周围敌弹 2 秒",
  },
] as const;

export const BOSSES = [
  { name: "巨像甲虫", color: "#ff3d8a", hp: 3500, radius: 54, speed: 70, dmg: 18 },
  { name: "熔炉之心", color: "#ff7a22", hp: 9720, radius: 60, speed: 62, dmg: 22 },
  { name: "虚空吞噬者", color: "#9b6bff", hp: 21750, radius: 66, speed: 78, dmg: 26 },
  { name: "机械巨蟒", color: "#2dffd2", hp: 40300, radius: 42, speed: 110, dmg: 28 },
  { name: "深渊之眼", color: "#ff4d9a", hp: 40000, radius: 64, speed: 48, dmg: 30 },
] as const;

export const POCKETS = {
  treasure: { name: "黄金宝库", color: "#ffd24a", reward: "满地金币、经验与武器箱", danger: "精英守卫", dur: 25 },
  trial: { name: "试炼之间", color: "#ff3d8a", reward: "一件传说遗物", danger: "疯狂敌潮", dur: 22 },
  cursed: { name: "诅咒深渊", color: "#9b6bff", reward: "一把武器提升 2 级", danger: "深渊首领限时击败", dur: 45 },
  orchard: { name: "生命果园", color: "#7dff9a", reward: "海量苹果", danger: "疾行者群", dur: 20 },
} as const;

export type PocketId = keyof typeof POCKETS;

export const HEAT_AFFIXES = [
  { id: "shot", name: "敌弹提速", desc: "敌方弹幕速度 +20%" },
  { id: "boss", name: "首领装甲", desc: "Boss 生命 +25%" },
  { id: "apple", name: "枯萎果园", desc: "苹果回复 -25%" },
] as const;

export function waveDuration(wave: number): number {
  const inCh = wave % WAVES_PER_CH;
  return Math.min(55, 38 + inCh * 4 + Math.min(3, Math.floor(wave / WAVES_PER_CH)));
}

export function isBossWave(wave: number): boolean {
  return wave % WAVES_PER_CH === WAVES_PER_CH - 1;
}

export function chapterOf(wave: number): number {
  if (wave >= CAMPAIGN) return Math.floor((wave - CAMPAIGN) / WAVES_PER_CH) % 4;
  return Math.floor(wave / WAVES_PER_CH);
}

export function bossKindFor(wave: number): number {
  if (wave < CAMPAIGN) return Math.floor(wave / WAVES_PER_CH);
  return [4, 0, 1, 2, 3][Math.floor((wave - CAMPAIGN) / WAVES_PER_CH) % 5];
}

export function waveLabel(wave: number): string {
  if (wave < CAMPAIGN) return `${Math.floor(wave / WAVES_PER_CH) + 1}-${(wave % WAVES_PER_CH) + 1}`;
  return `无尽 ${wave - CAMPAIGN + 1}`;
}
