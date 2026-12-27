import { SEG } from "./segments";
import { OVERCHARGE } from "./ultCharge";
import type { WeaponId } from "./weapons";

export type SnakeId = "neon" | "ember" | "volt" | "frost" | "midas";

/** 单次命中的基础值。黄金时代按首领生命上限的百分比计算。 */
export const ULT_HIT = { neon: 1800, ember: 480, volt: 220, frost: 800, midas: 20 } as const;

/** 升级卡展示与伤害结算共用。黄金时代返回首领生命上限的百分比。 */
export function ultPower(id: SnakeId, rank = 0, boost = 0): number {
  const level = Math.max(0, Math.min(OVERCHARGE.max, rank));
  return ULT_HIT[id] * (100 + level * OVERCHARGE.damage) * (100 + boost) / 10000;
}

export interface SnakeDef {
  id: SnakeId;
  name: string;
  oldName: string;
  cost: number;
  hp: number;
  hue: number;
  startWeapons: WeaponId[];
  startNormals: number;
  startGold: number;
  passive: string;
  ultName: string;
  ultDesc: string;
  color: string;
}

export const SNAKES: Record<SnakeId, SnakeDef> = {
  neon: {
    id: "neon",
    name: "霓虹零号机",
    oldName: "霓虹蛇",
    cost: 0,
    hp: SEG.head.hp,
    hue: 168,
    startWeapons: ["blaster"],
    startNormals: 2,
    startGold: 0,
    passive: "加速时留下 1.5 秒全息残影，持续伤害并吸引附近部分敌人，加速中和结束后 2.5 秒内全蛇射速 +18%",
    ultName: "霓虹新星",
    ultDesc: `全屏清弹，冲击波造成 ${ULT_HIT.neon} 点基础伤害`,
    color: "#3dffd0",
  },
  ember: {
    id: "ember",
    name: "熔核霸王",
    oldName: "熔岩蛇",
    cost: 150,
    hp: SEG.head.hp,
    hue: 18,
    startWeapons: ["flamer"],
    startNormals: 2,
    startGold: 0,
    passive: "尾刃留下 1.8 秒熔岩带，每秒造成 36 伤害。蛇头失血时反击，熔岩或燃烧目标受武器伤害 +12%",
    ultName: "熔岩天降",
    ultDesc: `陨石轰炸 6 秒，每枚基础伤害 ${ULT_HIT.ember}`,
    color: "#ff6a1a",
  },
  volt: {
    id: "volt",
    name: "苍雷特装",
    oldName: "雷霆蛇",
    cost: 250,
    hp: SEG.head.hp,
    hue: 192,
    startWeapons: ["tesla"],
    startNormals: 2,
    startGold: 0,
    passive: "相邻武器节形成导电链路，射速 +10%，链路上偶发击穿电弧",
    ultName: "万雷天牢",
    ultDesc: `精准落雷 6 秒，每击基础伤害 ${ULT_HIT.volt}`,
    color: "#8af6ff",
  },
  frost: {
    id: "frost",
    name: "极寒刃影",
    oldName: "寒霜蛇",
    cost: 300,
    hp: SEG.head.hp,
    hue: 208,
    startWeapons: ["frost", "blade"],
    startNormals: 1,
    startGold: 0,
    passive: "冲撞普通敌人叠 2 层寒霜，满 4 层冻 1.5 秒，冻结目标受伤 +25%",
    ultName: "绝对冰封",
    ultDesc: `清弹并造成 ${ULT_HIT.frost} 点基础伤害，易伤 40%。0.6 秒后冻结 5 秒，首领标记 2.5 秒`,
    color: "#b8f4ff",
  },
  midas: {
    id: "midas",
    name: "黄金领主",
    oldName: "黄金蛇",
    cost: 400,
    hp: SEG.head.hp,
    hue: 46,
    startWeapons: ["shotgun"],
    startNormals: 2,
    startGold: 8,
    passive: "拾取金币 +30%，每持有 50 金币全伤 +4%，上限 +40%",
    ultName: "黄金时代",
    ultDesc: `普通怪化为金币，对首领造成其生命上限 ${ULT_HIT.midas}% 的基础伤害`,
    color: "#ffd24a",
  },
};

export const SNAKE_IDS: SnakeId[] = ["neon", "ember", "volt", "frost", "midas"];
