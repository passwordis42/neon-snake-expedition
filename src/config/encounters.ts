import { CAMPAIGN, WAVES_PER_CH } from "./campaign";

/** 同波的散兵、小队、分裂和召唤共用限额。首领本体不占随从名额。 */
interface Encounter {
  rate: number; // 首领随从的基础投放频率，普通波仅用于估算收益
  max: number; // 普通波的存活目标，首领波的随从上限
  ranged: number;
  shots: number;
  areas: number; // 含延迟落点与已启动的自爆
  foes: Record<string, number>; // 第一种为本波首个登场的敌人，其余按权重轮换
}

const ROUTE: Encounter[] = [
  // 高架城：转向与冲撞 → 夹击 → 单发射击 → 分裂。首领单独教冲锋。
  { rate: 0.8, max: 6, ranged: 0, shots: 8, areas: 1, foes: { grunt: 10 } },
  { rate: 0.95, max: 8, ranged: 0, shots: 8, areas: 1, foes: { runner: 4, grunt: 10 } },
  { rate: 1.1, max: 10, ranged: 1, shots: 4, areas: 1, foes: { shooter: 2, grunt: 10, runner: 4 } },
  { rate: 1.3, max: 12, ranged: 1, shots: 4, areas: 1, foes: { splitter: 3, grunt: 9, runner: 4, shooter: 2 } },
  { rate: 0.45, max: 4, ranged: 0, shots: 10, areas: 4, foes: { grunt: 10, runner: 2 } },

  // 锻造厂：绕盾、优先追击维修机，再分别学习践踏和自爆。
  { rate: 1.35, max: 12, ranged: 1, shots: 5, areas: 1, foes: { shielder: 3, grunt: 8, runner: 2, shooter: 2, headhunter: 2 } },
  { rate: 1.5, max: 14, ranged: 0, shots: 5, areas: 1, foes: { medicDrone: 2, shielder: 3, grunt: 8, runner: 2, headhunter: 2 } },
  { rate: 1.65, max: 15, ranged: 0, shots: 5, areas: 1, foes: { tank: 2, grunt: 9, runner: 2, shielder: 2, headhunter: 2 } },
  { rate: 1.8, max: 16, ranged: 2, shots: 6, areas: 2, foes: { bomber: 3, tank: 2, grunt: 8, runner: 2, shooter: 2, headhunter: 2 } },
  { rate: 0.65, max: 6, ranged: 0, shots: 20, areas: 3, foes: { grunt: 8, runner: 4, shielder: 2 } },

  // 观测站：先练横向闪避，再读狙击线、甩掉水蛭、避开迫击炮。
  { rate: 1.9, max: 17, ranged: 0, shots: 6, areas: 1, foes: { charger: 3, grunt: 8, runner: 4, splitter: 3, shielder: 2 } },
  { rate: 2, max: 18, ranged: 2, shots: 8, areas: 1, foes: { sniperE: 2, grunt: 9, runner: 5, charger: 3 } },
  { rate: 2.15, max: 19, ranged: 2, shots: 8, areas: 2, foes: { leech: 3, grunt: 7, runner: 4, shooter: 3, splitter: 3, tank: 2 } },
  { rate: 2.3, max: 20, ranged: 2, shots: 8, areas: 2, foes: { mortar: 2, grunt: 8, runner: 4, shielder: 3, bomber: 2, charger: 3 } },
  { rate: 0.85, max: 8, ranged: 0, shots: 24, areas: 3, foes: { grunt: 8, runner: 5, charger: 2 } },

  // 废土核：召唤、伏击、干扰、指挥官依次领队，远程最多三名。
  { rate: 2.4, max: 21, ranged: 2, shots: 9, areas: 2, foes: { summoner: 2, grunt: 7, runner: 4, shooter: 3, shielder: 3, tank: 2 } },
  { rate: 2.55, max: 22, ranged: 2, shots: 10, areas: 2, foes: { ghost: 4, grunt: 6, runner: 5, sniperE: 3, splitter: 3, charger: 3 } },
  { rate: 2.7, max: 23, ranged: 3, shots: 10, areas: 3, foes: { jammer: 2, grunt: 7, runner: 4, leech: 3, ghost: 4, bomber: 3, mortar: 2 } },
  { rate: 2.85, max: 24, ranged: 3, shots: 12, areas: 3, foes: { elite_commander: 1, worm: 2, grunt: 6, runner: 4, shielder: 3, sniperE: 2, mortar: 2 } },
  { rate: 1, max: 10, ranged: 0, shots: 30, areas: 4, foes: { grunt: 7, runner: 4, charger: 3, shielder: 2 } },
];

export function encounter(wave: number): Encounter {
  // 无尽模式复用末章轮换，上限不随数值膨胀。
  return ROUTE[wave < CAMPAIGN ? wave : CAMPAIGN - WAVES_PER_CH + wave % WAVES_PER_CH];
}

export function isRanged(type: string): boolean {
  return type === "shooter" || type === "sniperE" || type === "mortar";
}

export function canSpawnFoe(wave: number, type: string, enemies: readonly { type: string; dead: boolean; boss: boolean }[]): boolean {
  const route = encounter(wave);
  if (type === "headhunter" && !route.foes.headhunter) return false;
  let alive = 0;
  let ranged = 0;
  for (const e of enemies) {
    if (e.dead || e.boss) continue;
    if (++alive >= route.max) return false;
    if (isRanged(e.type)) ranged++;
  }
  return !isRanged(type) || ranged < route.ranged;
}
