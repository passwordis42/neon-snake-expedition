import { CAMPAIGN } from "./campaign";

/** 威胁层：叠在逐波曲线之上的压力系数、刷怪导演、敌人招式和局内取舍。 */

export const THREAT = {
  /** 单次击杀提供更多经验，避免缩小队伍后升级机会减半。 */
  xpPerKill: 2,
  hpBase: 1.2,
  hpPerWave: 0.085,
  /** 第二章起的二次项，抵消满编武器带来的滚雪球 */
  hpLateFrom: 6,
  hpLate: 0.022,
  dmgBase: 1.23,
  // 与章节系数和每波 6% 的基础成长相乘，避免后期精英连续命中时伤害重复放大。
  dmgPerWave: 0.036,
  /** 首领血量按章节补偿玩家的成长速度 */
  bossHp: [4.6, 7, 11, 12, 12],
  /** 只补偿普通武器对主线首领本体的伤害，随合体路线开放逐章退出。 */
  baseGunBoss: [2, 1.3, 1.12, 1.05],
  firstBossLv1: 2.6,
  bossDmg: 1.3,
  apples: { start: 3, cap: 4, rate: 0.095 },
  crateGap: [20, 28] as [number, number],
  timedCrateChance: 0.5,
  /** 击败首领后只修一部分，剩余损伤带进下一章 */
  bossRepair: 0.3,
} as const;

export function threatHp(wave: number): number {
  // 无尽已接续第 20 波的强度，自此只由无尽曲线增长，避免再乘主线二次项。
  const w = Math.min(CAMPAIGN - 1, Math.max(0, wave));
  return THREAT.hpBase + THREAT.hpPerWave * w + THREAT.hpLate * Math.max(0, w - THREAT.hpLateFrom) ** 2;
}

export function threatDmg(wave: number): number {
  return THREAT.dmgBase + THREAT.dmgPerWave * Math.min(CAMPAIGN - 1, Math.max(0, wave));
}

export type BeatId = "calm" | "build" | "peak" | "relief";

export const DIRECTOR = {
  order: ["build", "peak", "relief"] as BeatId[],
  beats: {
    calm: { dur: 3, rate: 0 },
    build: { dur: 8, rate: 0.95 },
    peak: { dur: 6, rate: 1.25 },
    relief: { dur: 4, rate: 0 },
  } as Record<BeatId, { dur: number; rate: number }>,
  /** 首领战只保留少量杂兵，不走高潮 */
  bossRate: 0.7,
  squadDist: [500, 600] as [number, number],
} as const;

export type Formation = "ring" | "wedge" | "pincer" | "line";

export interface SquadDef {
  id: string;
  name: string;
  from: number;
  weight: number;
  formation: Formation;
  members: [string, number][];
  elite?: boolean;
}

export const SQUADS: SquadDef[] = [
  { id: "swarm", name: "爬虫突进", from: 0, weight: 10, formation: "ring", members: [["grunt", 3]] },
  { id: "hunters", name: "疾行者夹击", from: 1, weight: 9, formation: "pincer", members: [["runner", 2]] },
  { id: "bombers", name: "自爆突袭", from: 2, weight: 7, formation: "wedge", members: [["bomber", 2]] },
  { id: "leeches", name: "水蛭附体", from: 3, weight: 7, formation: "pincer", members: [["leech", 2]] },
  { id: "firing", name: "射手火线", from: 3, weight: 7, formation: "line", members: [["shooter", 1], ["shielder", 1]] },
  { id: "siege", name: "迫击阵地", from: 5, weight: 7, formation: "line", members: [["mortar", 1], ["shielder", 2]] },
  { id: "jamnet", name: "干扰编队", from: 6, weight: 6, formation: "wedge", members: [["jammer", 1], ["runner", 2], ["grunt", 2]] },
  { id: "phantoms", name: "幽灵伏击", from: 7, weight: 6, formation: "ring", members: [["ghost", 3]] },
  { id: "lancers", name: "冲锋长枪", from: 8, weight: 6, formation: "pincer", members: [["charger", 2]] },
  { id: "snipers", name: "狙击交叉火力", from: 12, weight: 5, formation: "pincer", members: [["sniperE", 2]] },
  { id: "vanguard", name: "精英先锋", from: 4, weight: 5, formation: "wedge", members: [["elite_commander", 1], ["grunt", 3]], elite: true },
];

export const FOE = {
  separate: 0.82,
  headhunter: { range: 296, aim: .56, lock: .32, leap: .38, speed: 850, rest: 1.4 },
  grunt: { range: 165, aim: 0.42, leap: 0.3, speed: 470, rest: 0.8 },
  runner: { range: 190, aim: 0.24, leap: 0.34, speed: 520, rest: 0.9, orbit: 210 },
  bomber: { range: 88, fuse: 0.72, blast: 96, crawl: 0.4, deathBlast: 74 },
  shooter: { burstFrom: 10, burst: 2, gap: 0.25, lead: 0.45 },
  sniper: { lock: 1.15, freeze: 0.32, speed: 920, dmg: 1.35 },
  tank: { range: 150, warn: 0.85, r: 138, rest: 3.1 },
  ghost: { every: 3.8, fade: 0.4, ahead: 210, side: 0.7, minRange: 170, maxRange: 320, maxStep: 210 },
  leech: { drain: 5, shake: 0.32, dmg: 0.4 },
  mortar: { near: 340, far: 560, every: 5.2, warn: 1.35, r: 64, gap: 0.22 },
  jammer: { near: 170, far: 230, r: 200, rate: 0.4 },
  commander: { every: 6, r: 330, dur: 2.6, spd: 1.4 },
} as const;

/** 武器位：数量有限，满了以后只能升级、改装或出售，构筑才有取舍。 */
export const ARMORY = {
  base: 3,
  cap: 13,
} as const;

export function weaponSlots(upgrades = 0): number {
  return Math.min(ARMORY.cap, ARMORY.base + Math.max(0, Math.floor(upgrades)));
}

export const BOSS_EXTRA = {
  every: 2.45,
  spiralGap: 0.23,
  enrageAt: 80,
  enrageHp: 0.22,
  enrageRate: 0.68,
  enrageSpd: 1.25,
  name: ["震地冲击", "熔火轰炸", "虚空螺旋", "地雷铺设", "深渊凝视"],
} as const;

export const DRAFT = {
  rerolls: 2,
  rerollCap: 4,
  skipGold: 3,
  rerollPrice: 6,
  rerollStep: 3,
  /** 武器卡概率按普通、优秀、史诗、传奇的次序，每次独立抽取。 */
  rarity: [68, 28, 3, 1],
  /** 攻速卡的百分点，单件、全体及复合增幅共用，顺序同品质。 */
  attackRate: [3, 6, 10, 15],
  /** 巡航移速单独结算。 */
  speedBonus: [2, 4, 6, 8],
  /** 局外和局内幸运各自封顶。局外每级固定增加的史诗及以上概率，单位为百分点。 */
  luckCap: 5,
  metaLuckStep: 6,
  variantChance: 0.5,
} as const;

export function xpToLevel(level: number): number {
  // 前 8 级维持首波反馈。随后逐级拉开选卡间隔，50 级后按固定增量增长。
  // 不按出击次数加难度，也不改变零件生长、击杀收益或波末强化。
  const extra = Math.max(0, level - 8);
  const ramp = Math.min(extra, 42);
  return Math.round(16 + level * 3.6 + 0.25 * ramp * (2 * extra - ramp));
}

/** 旧断点和无尽沿用原经验曲线，主线转入无尽时只折算当前级的进度。 */
type LevelState = { level: number; campaignCurve?: boolean; endless?: boolean };
export function levelCost({ level, campaignCurve, endless }: LevelState): number {
  if (campaignCurve && !endless) return xpToLevel(level);
  const discount = Math.max(0, Math.min((level - 8) * 0.75, 15, (58 - level) * 0.5));
  return Math.round(16 + level * 3.6 - discount);
}

export function transferXp(run: LevelState & { xp: number }): number {
  if (!run.campaignCurve || run.endless) return run.xp;
  return run.xp / levelCost(run) * levelCost({ level: run.level, endless: true });
}

export interface PactDef {
  name: string;
  gain: string;
  cost: string;
}

export const HOTBARREL_RATE = 18;

/** 保留旧远征存档中已经生效的契约。 */
export const PACTS = {
  glass: { name: "玻璃炮", gain: "全部伤害 +60%", cost: "蛇头最大生命 -40%" },
  hotbarrel: { name: "过热弹膛", gain: `武器射速 +${HOTBARREL_RATE}%`, cost: "加速能量回复减半" },
  blood: { name: "血价", gain: "每次击杀回复蛇头 0.6 生命", cost: "苹果回复 -70%" },
  greed: { name: "贪婪协议", gain: "拾取金币 +100%，经验 +25%", cost: "精英出现率 ×1.8" },
  bulwark: { name: "重装甲", gain: "全身护甲 +5", cost: "移动速度 -14%" },
  burnrush: { name: "燃血冲刺", gain: "撞击伤害 ×2.5，加速不耗能量", cost: "加速每秒损失 5% 蛇头生命" },
  hunter: { name: "逐猎", gain: "暴击率 +20%，暴击伤害 +60%", cost: "敌人移动速度 +14%" },
  volatile: { name: "不稳定弹药", gain: "击杀有 22% 几率引发爆炸", cost: "武器射程 -22%" },
} as const satisfies Record<string, PactDef>;

export type PactId = keyof typeof PACTS;
export const PACT_IDS = Object.keys(PACTS) as PactId[];
