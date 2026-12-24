/** 岩体与山洞：四章的手工布局、逼出规则和敌人追踪数值。坐标按 3600×2400 的场地书写。 */

/**
 * 尺寸依据：基础转弯半径约 39、冲刺约 49、蛇身半径 22，冲刺掉头约需 142 像素。
 * 相邻岩体之间至少留 lane，洞道和洞室都能让最长的蛇掉头或盘一圈。
 */
export const ROCK = {
  /** 洞壁与弧墙的圆石半径 */
  r: 34,
  /** 圆石间距，小于直径才能连成没有缝的墙 */
  step: 27,
  lane: 150,
  /** 喷口中心离岩面的距离：喷发半径加上贴岩走的一条蛇宽 */
  ventGap: 130,
  /** 开局补给站和教学地形所在的中央空地 */
  plaza: { hw: 560, hh: 400 },
} as const;

export const CAVE = {
  /** 洞里停留多久开始报警、炸洞口、放烟，单位秒 */
  alarmAt: 3.5,
  bombAt: 4.5,
  gasAt: 6.6,
  /** 在一个洞里停留时，其他洞同步升温的比例，防止来回换洞 */
  share: 0.5,
  cool: 0.45,
  bombWarn: 1.3,
  bombR: 105,
  bombDmg: 26,
  /** 堵住洞口的碎石：可以冲刺撞开，也会自己清掉 */
  plugHp: 70,
  plugT: 11,
  /** 首领震塌顶盖时洞壁缺口的半径与间隔，缺口要容得下蛇掉头 */
  breachR: 112,
  breachGap: 250,
  gasSpeed: 120,
  gasTick: 0.5,
  /** 每秒伤害占最大生命的比例，随停留时间递增 */
  gasHead: 0.06,
  gasHeadRamp: 0.02,
  gasBody: 0.035,
} as const;

/** 毒烟的伤害来源名；盘踞护盾挡不住它 */
export const GAS = "毒烟";

/** 贴岩：蛇节离岩面这么近时受伤减半 */
export const BRACE = { gap: 26, mul: 0.5 } as const;

/** 重甲、举盾卫的中心离岩面至少这么远：贴岩的蛇头总能从旁边过去，两侧相加仍小于最窄通道 */
export const BULKY_ROOM = 72;

export const HUNT = {
  /** 重甲、举盾卫在岩边挪不开身时的速度倍率 */
  bulkySlow: 0.6,
  /** 寻路网格与刷新间隔 */
  refresh: 0.25,
  sightEvery: 0.16,
  /** 每三只里有一只去蛇头前方包抄 */
  flankMod: 3,
  flankAhead: 300,
  /** 目标进洞后在洞口外多远守候 */
  gather: 210,
  /** 守洞口的敌人偏离出洞方向的角度 */
  guardAng: 0.85,
  /** 射手丢失视线多久后往最后看见的位置投弹 */
  lobAfter: 2.2,
  lobEvery: 5.5,
  lobGap: 1.1,
  lobRange: 560,
  lobWarn: 1.1,
  lobR: 64,
} as const;

/** 岩边围攻：岩体已经挡掉蛇头一侧的退路，近战敌人只放几个贴身，其余退到外圈等位 */
export const PRESS = {
  /** 蛇头离岩面多近算被岩体限制 */
  gap: 110,
  /** 同时贴身的近战敌人数 */
  max: 4,
  /** 等位的敌人离蛇头多远；要大于爬虫、疾行者的扑击距离 */
  ring: 210,
  /** 外圈站位的容差，避免来回抖 */
  slack: 30,
  refresh: 0.2,
} as const;

export type RockKind = "concrete" | "basalt" | "crystal" | "scrap";

export interface RockTheme {
  kind: RockKind;
  /** 顶面、侧面、棱线 */
  top: [string, string];
  side: [string, string];
  rim: string;
  glow: string;
  floor: string;
  roof: string;
  map: string;
}

export const ROCK_THEMES: RockTheme[] = [
  { kind: "concrete", top: ["#7b86a0", "#4a5470"], side: ["#262e42", "#0c101b"], rim: "#c3d0ea", glow: "#ff2a8a", floor: "#0d1220", roof: "#39435c", map: "#aebad6" },
  { kind: "basalt", top: ["#6b4a42", "#37242a"], side: ["#2a1416", "#0e0709"], rim: "#e0906a", glow: "#ff7a22", floor: "#160a0a", roof: "#40282a", map: "#c98a68" },
  { kind: "crystal", top: ["#6f68b4", "#383068"], side: ["#221c4a", "#0b0920"], rim: "#cfc4ff", glow: "#5fd0ff", floor: "#0c0a20", roof: "#352e66", map: "#a99cf0" },
  { kind: "scrap", top: ["#77805e", "#424a36"], side: ["#252a1c", "#0c0f09"], rim: "#d8e6a0", glow: "#b8ff2e", floor: "#0b1210", roof: "#3a4232", map: "#aebd7c" },
];

type Node = readonly [x: number, y: number, r: number];

export interface CavePlan {
  /** 每条支路是一串节点，首尾半径渐变；第一条支路的端点和后续支路的末端可以是洞口 */
  paths: readonly (readonly Node[])[];
  mouths: readonly (readonly [path: number, end: 0 | 1])[];
  /** 环形洞道中间的实心石柱 */
  pillar?: Node;
}

export type CoverPlan =
  | { at: "slab"; rects: readonly (readonly [x: number, y: number, w: number, h: number])[] }
  | { at: "arc"; x: number; y: number; R: number; from: number; to: number; r?: number }
  | { at: "ridge"; pts: readonly (readonly [x: number, y: number])[]; r?: number }
  | { at: "stone"; x: number; y: number; r: number };

export interface RockPlan {
  caves: readonly CavePlan[];
  cover: readonly CoverPlan[];
}

const ring = (x: number, y: number, R: number, r: number, n: number, start = 0): Node[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return [Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R), r] as const;
  });

const stone = (x: number, y: number, r: number): CoverPlan => ({ at: "stone", x, y, r });
const arc = (x: number, y: number, R: number, from: number, to: number, r?: number): CoverPlan => ({ at: "arc", x, y, R, from, to, r });

export const ROCK_PLANS: RockPlan[] = [
  // 第一章：断裂的高架路。直角断墙、桥墩和两处下穿通道
  {
    caves: [
      { paths: [[[520, 480, 88], [780, 480, 88], [970, 540, 145], [1000, 860, 88]]], mouths: [[0, 0], [0, 1]] },
      {
        paths: [
          [[2230, 1880, 88], [2420, 1880, 92], [2640, 1860, 150], [2860, 1830, 92], [3050, 1800, 88]],
          [[2640, 1860, 150], [2650, 1510, 88]],
        ],
        mouths: [[0, 0], [0, 1], [1, 1]],
      },
    ],
    cover: [
      { at: "slab", rects: [[2500, 400, 330, 56], [2774, 400, 56, 270]] },
      { at: "slab", rects: [[3070, 740, 56, 300], [3070, 984, 270, 56]] },
      { at: "slab", rects: [[400, 1150, 56, 310], [400, 1404, 300, 56]] },
      { at: "slab", rects: [[900, 1690, 320, 56], [900, 1690, 56, 280]] },
      { at: "slab", rects: [[1560, 320, 360, 56], [1712, 320, 56, 250]] },
      { at: "slab", rects: [[1540, 1990, 360, 56], [1692, 1800, 56, 246]] },
      stone(2160, 520, 42), stone(2450, 830, 42), stone(2560, 1180, 42), stone(2800, 1180, 42),
      stone(1080, 1250, 42), stone(836, 1240, 42), stone(560, 1880, 42), stone(3180, 330, 42), stone(3290, 1440, 42),
    ],
  },
  // 第二章：熔岩管与玄武岩月牙，弧口朝内，适合贴着绕圈
  {
    caves: [
      { paths: [[[470, 1960, 88], [690, 1790, 90], [930, 1720, 145], [1160, 1850, 90], [1250, 2070, 88]]], mouths: [[0, 0], [0, 1]] },
      { paths: [[[2330, 440, 88], [2570, 540, 90], [2820, 480, 145], [3060, 620, 90], [3090, 870, 88]]], mouths: [[0, 0], [0, 1]] },
    ],
    cover: [
      arc(790, 700, 190, 130, 320), arc(1720, 412, 175, 190, 350), arc(2760, 1760, 195, -50, 140),
      arc(1880, 1990, 175, 10, 170), arc(430, 1240, 165, 90, 270), arc(3180, 1330, 165, -90, 90),
      arc(2640, 1150, 160, 200, 340), arc(960, 1148, 160, 20, 160),
      stone(1210, 560, 52), stone(2300, 1830, 52), stone(3270, 1880, 56), stone(330, 520, 56),
    ],
  },
  // 第三章：坍塌的观测环。环形洞道绕着中心柱，外面是断开的双弧
  {
    caves: [
      {
        paths: [ring(770, 1690, 172, 80, 12), [[598, 1690, 82], [410, 1690, 88]], [[919, 1604, 82], [1090, 1505, 88]]],
        mouths: [[1, 1], [2, 1]],
        pillar: [770, 1690, 40],
      },
      {
        paths: [
          [[2310, 520, 88], [2570, 500, 90], [2820, 600, 150], [2850, 960, 88]],
          [[2820, 600, 150], [3190, 560, 88]],
        ],
        mouths: [[0, 0], [0, 1], [1, 1]],
      },
    ],
    cover: [
      arc(2710, 1750, 230, 0, 110), arc(2710, 1750, 230, 180, 290),
      arc(860, 640, 225, 90, 200), arc(860, 640, 225, 270, 380),
      arc(1790, 406, 170, 200, 340), arc(1800, 1992, 170, 20, 160),
      stone(2610, 1200, 54), stone(1010, 1160, 54), stone(500, 1110, 54), stone(3200, 1240, 58),
      stone(3250, 2060, 50), stone(1370, 1960, 50), stone(320, 420, 54),
    ],
  },
  // 第四章：废料堆与排水管，折线管道和错开的长墙组成 S 弯
  {
    caves: [
      { paths: [[[430, 430, 88], [740, 430, 92], [940, 620, 142], [830, 900, 90], [590, 1070, 88]]], mouths: [[0, 0], [0, 1]] },
      { paths: [[[2330, 1960, 88], [2600, 1930, 92], [2840, 1760, 145], [3060, 1560, 90], [3090, 1300, 88]]], mouths: [[0, 0], [0, 1]] },
    ],
    cover: [
      { at: "ridge", pts: [[2480, 400], [2740, 400], [2740, 640]], r: 38 },
      { at: "ridge", pts: [[2990, 420], [2990, 700], [3250, 700]], r: 38 },
      { at: "ridge", pts: [[440, 1480], [700, 1480], [820, 1700]], r: 38 },
      { at: "ridge", pts: [[480, 1960], [760, 1960], [1000, 2060]], r: 38 },
      { at: "ridge", pts: [[1420, 380], [1620, 520], [1880, 460]], r: 38 },
      { at: "ridge", pts: [[1330, 1830], [1560, 1990], [1860, 1940]], r: 38 },
      { at: "ridge", pts: [[2590, 1020], [2710, 1240], [2620, 1416]], r: 38 },
      { at: "ridge", pts: [[1080, 1230], [940, 1390]], r: 44 },
      stone(2200, 590, 54), stone(3280, 2090, 58), stone(3300, 1010, 50), stone(1176, 1590, 46),
    ],
  },
];
