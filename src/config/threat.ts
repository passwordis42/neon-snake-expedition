/** 威胁层：叠在逐波曲线之上的压力系数、刷怪导演、敌人招式和局内取舍。 */

export const THREAT = {
  /** 单次击杀提供更多经验，避免缩小队伍后升级机会减半。 */
  xpPerKill: 2,
  hpBase: 1.2,
  hpPerWave: 0.085,
  /** 第二章起的二次项，抵消满编武器带来的滚雪球 */
  hpLateFrom: 6,
  hpLate: 0.022,
  dmgBase: 1.15,
  dmgPerWave: 0.03,
  /** 首领血量按章节补偿玩家的成长速度 */
  bossHp: [4.6, 7, 11, 12, 12],
  bossDmg: 1.15,
  apples: { start: 5, cap: 5, rate: 0.16 },
  crateGap: [20, 28] as [number, number],
  /** 击败首领后只修一部分，剩余损伤带进下一章 */
  bossRepair: 0.4,
} as const;

export function threatHp(wave: number): number {
  return THREAT.hpBase + THREAT.hpPerWave * Math.max(0, wave) + THREAT.hpLate * Math.max(0, wave - THREAT.hpLateFrom) ** 2;
}

export function threatDmg(wave: number): number {
  return THREAT.dmgBase + THREAT.dmgPerWave * Math.max(0, wave);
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
  grunt: { range: 165, aim: 0.42, leap: 0.3, speed: 470, rest: 0.8 },
  runner: { range: 190, aim: 0.24, leap: 0.34, speed: 520, rest: 0.9, orbit: 210 },
  bomber: { range: 88, fuse: 0.72, blast: 96, crawl: 0.4, deathBlast: 74 },
  shooter: { burstFrom: 10, burst: 2, gap: 0.25, lead: 0.45 },
  sniper: { lock: 1.15, freeze: 0.32, speed: 920, dmg: 1.35 },
  tank: { range: 150, warn: 0.85, r: 138, rest: 3.1 },
  ghost: { every: 3.8, fade: 0.4, ahead: 210, side: 0.7 },
  leech: { drain: 5, shake: 0.32, dmg: 0.4 },
  mortar: { near: 340, far: 560, every: 5.2, warn: 1.35, r: 64, gap: 0.22 },
  jammer: { near: 170, far: 230, r: 200, rate: 0.4 },
  commander: { every: 6, r: 330, dur: 2.6, spd: 1.4 },
} as const;

/** 武器位：数量有限，满了以后只能升级、改装或出售，构筑才有取舍。 */
export const ARMORY = {
  base: 7,
  perBoss: 1,
  cap: 13,
  /** 满位又无可升级武器时，武器箱折算的金币 */
  scrapGold: 5,
} as const;

export function weaponSlots(wave: number, slotPerk = 0): number {
  return Math.min(ARMORY.cap, ARMORY.base + Math.floor(Math.max(0, wave) / 5) * ARMORY.perBoss + slotPerk);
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
  pactFrom: 3,
  pactChance: 0.34,
  /** 连续这么多次没出契约就保底一张 */
  pactPity: 3,
  /** 稀有度权重：普通 稀有 史诗 传说 */
  rarity: [10, 6, 3, 1.1] as [number, number, number, number],
} as const;

export function xpToLevel(level: number): number {
  return Math.round(7 + level * 5 + level * level * 0.22);
}

export interface PactDef {
  name: string;
  gain: string;
  cost: string;
}

/** 契约：收益远高于普通强化，代价写在卡面上并贯穿整局。 */
export const PACTS = {
  glass: { name: "玻璃炮", gain: "全部伤害 +60%", cost: "蛇头最大生命 -40%" },
  hotbarrel: { name: "过热弹膛", gain: "武器射速 +45%", cost: "冲刺能量回复减半" },
  blood: { name: "血价", gain: "每次击杀回复蛇头 0.6 生命", cost: "苹果回复 -70%" },
  greed: { name: "贪婪协议", gain: "拾取金币 +100%，经验 +25%", cost: "精英出现率 ×1.8" },
  bulwark: { name: "重装甲", gain: "蛇头护甲 +5", cost: "移动速度 -14%" },
  burnrush: { name: "燃血冲刺", gain: "撞击伤害 ×2.5，冲刺不耗能量", cost: "冲刺每秒损失 5% 蛇头生命" },
  hunter: { name: "逐猎", gain: "暴击率 +20%，暴击伤害 +60%", cost: "敌人移动速度 +14%" },
  volatile: { name: "不稳定弹药", gain: "击杀有 22% 几率引发爆炸", cost: "武器射程 -22%" },
} as const satisfies Record<string, PactDef>;

export type PactId = keyof typeof PACTS;
export const PACT_IDS = Object.keys(PACTS) as PactId[];
