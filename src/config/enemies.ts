export interface EnemyDef {
  name: string;
  hp: number;
  spd: number;
  dmg: number;
  r: number;
  color: string;
  xp: number;
  gold: number;
}

export const ENEMY: Record<string, EnemyDef> = {
  grunt: { name: "爬虫", hp: 22, spd: 92, dmg: 8, r: 14, color: "#ff4d6d", xp: 1, gold: 0.25 },
  runner: { name: "疾行者", hp: 14, spd: 158, dmg: 7, r: 12, color: "#ffd24a", xp: 1, gold: 0.2 },
  shooter: { name: "射手", hp: 28, spd: 78, dmg: 8, r: 15, color: "#4cc9f0", xp: 2, gold: 0.35 },
  splitter: { name: "分裂体", hp: 46, spd: 80, dmg: 10, r: 18, color: "#80ffdb", xp: 2, gold: 0.35 },
  mini: { name: "小鬼", hp: 10, spd: 130, dmg: 5, r: 10, color: "#80ffdb", xp: 0, gold: 0.05 },
  tank: { name: "重甲", hp: 130, spd: 52, dmg: 16, r: 24, color: "#9d4edd", xp: 5, gold: 0.8 },
  bomber: { name: "自爆虫", hp: 18, spd: 124, dmg: 24, r: 14, color: "#ff9f1c", xp: 2, gold: 0.3 },
  ghost: { name: "幽灵", hp: 34, spd: 100, dmg: 10, r: 15, color: "#d8d8ff", xp: 2, gold: 0.35 },
  charger: { name: "冲锋者", hp: 58, spd: 72, dmg: 16, r: 17, color: "#ff3d8a", xp: 3, gold: 0.5 },
  summoner: { name: "召唤师", hp: 52, spd: 64, dmg: 7, r: 17, color: "#b5179e", xp: 4, gold: 0.6 },
  sniperE: { name: "狙击手", hp: 32, spd: 70, dmg: 18, r: 15, color: "#f72585", xp: 3, gold: 0.5 },
  worm: { name: "钻地蠕虫", hp: 140, spd: 104, dmg: 13, r: 18, color: "#06d6a0", xp: 6, gold: 1 },
  goldbug: { name: "黄金甲虫", hp: 240, spd: 168, dmg: 0, r: 16, color: "#ffd24a", xp: 6, gold: 0 },
  shielder: { name: "举盾卫", hp: 110, spd: 68, dmg: 14, r: 20, color: "#4cc9f0", xp: 4, gold: 0.7 },
  medicDrone: { name: "维修无人机", hp: 38, spd: 96, dmg: 6, r: 14, color: "#7dff9a", xp: 4, gold: 0.65 },
  elite_commander: { name: "精英指挥官", hp: 168, spd: 74, dmg: 16, r: 22, color: "#ff7a22", xp: 8, gold: 1.1 },
};

export function enemyPool(wave: number): [string, number][] {
  const p: [string, number][] = [["grunt", 10]];
  if (wave >= 1) p.push(["runner", 6]);
  if (wave >= 2) p.push(["shooter", 4]);
  if (wave >= 3) p.push(["splitter", 4]);
  if (wave >= 4) p.push(["shielder", 3], ["medicDrone", 2]);
  if (wave >= 5) p.push(["tank", 3]);
  if (wave >= 6) p.push(["bomber", 4]);
  if (wave >= 7) p.push(["ghost", 4], ["elite_commander", 1]);
  if (wave >= 8) p.push(["charger", 3]);
  if (wave >= 10) p.push(["summoner", 2]);
  if (wave >= 12) p.push(["sniperE", 3]);
  if (wave >= 13) p.push(["worm", 2]);
  return p;
}

export function scaleHp(wave: number): number {
  return (1 + 0.2 * wave + 0.01 * wave * wave) * (wave >= 20 ? Math.pow(1.07, wave - 19) : 1);
}

export function scaleDmg(wave: number): number {
  return (1 + 0.06 * wave) * (wave >= 20 ? 1 + 0.04 * (wave - 19) : 1);
}
