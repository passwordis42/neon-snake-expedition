/** 每把武器的手感：击退、顿帧、镜头、开火与命中表现。 */

import type { WeaponId } from "./weapons";

export type ImpactStyle = "spark" | "pellet" | "pierce" | "slash" | "burst" | "ice" | "burn" | "toxic" | "arc" | "plasma" | "shock" | "crush";
export type MuzzleStyle = "flash" | "cone" | "rail" | "smoke" | "arc" | "mist" | "ring" | "none";

export interface WeaponFeel {
  color: number;
  hot: number;
  impact: ImpactStyle;
  muzzle: MuzzleStyle;
  /** 命中时给敌人的速度冲量，像素每秒 */
  knock: number;
  /** 命中顿帧，秒；高射速武器为 0，避免拖慢整局 */
  hitstop: number;
  shake: number;
  /** 开火时镜头被后坐力推开的像素 */
  kick: number;
  /** 炮塔后坐位移，像素 */
  recoil: number;
}

const f = (
  color: number,
  hot: number,
  impact: ImpactStyle,
  muzzle: MuzzleStyle,
  knock: number,
  hitstop: number,
  shake: number,
  kick: number,
  recoil: number,
): WeaponFeel => ({ color, hot, impact, muzzle, knock, hitstop, shake, kick, recoil });

export const WEAPON_FEEL: Record<WeaponId, WeaponFeel> = {
  blaster: f(0x3dffd0, 0xe8fff8, "spark", "flash", 70, 0, 0, 0.6, 4),
  shotgun: f(0xffd24a, 0xfff6d8, "pellet", "cone", 120, 0.018, 1.2, 5, 9),
  laser: f(0xff4d8d, 0xffffff, "pierce", "rail", 90, 0.03, 2, 3, 6),
  missile: f(0xff9a3c, 0xfff0c8, "burst", "smoke", 300, 0.045, 5, 1.5, 7),
  tesla: f(0x8af6ff, 0xffffff, "arc", "arc", 30, 0.016, 0.8, 0.5, 3),
  flamer: f(0xff6a1a, 0xffe08a, "burn", "none", 26, 0, 0, 0.3, 2),
  frost: f(0xb8f4ff, 0xffffff, "ice", "mist", 60, 0.014, 0.6, 1, 4),
  blade: f(0xc9a0ff, 0xffffff, "slash", "none", 85, 0.012, 0.5, 0, 0),
  mine: f(0xff5d78, 0xffe0c0, "burst", "none", 380, 0.05, 6, 0, 0),
  sniper: f(0xf4f7ff, 0xffffff, "pierce", "rail", 420, 0.055, 4, 9, 14),
  boomerang: f(0xe0a36a, 0xfff0d8, "slash", "none", 110, 0.014, 0.8, 1, 4),
  poison: f(0x9dff4a, 0xf0ffd0, "toxic", "smoke", 0, 0, 0, 1, 5),
  plasma: f(0xe070ff, 0xffffff, "plasma", "ring", 130, 0.02, 1.4, 3, 8),
  swift: f(0x4cffe1, 0xffffff, "slash", "none", 75, 0, 0, 0.2, 2),
  sawwing: f(0xffb738, 0xfff3cf, "slash", "none", 48, 0, 0, 0.1, 1),
  maul: f(0xb49aff, 0xffffff, "shock", "none", 200, 0.02, 1, 0.8, 3),
  valkyrie: f(0xffdc60, 0xfffbd2, "slash", "none", 193, 0.02, 1.4, 1, 4),
  kestrel: f(0x55f5ce, 0xf0ffff, "spark", "flash", 90, 0, 0, 0.6, 4),
  harrier: f(0xffc359, 0xfffbc8, "burst", "smoke", 315, 0.035, 4, 1.5, 6),
  kite: f(0x9bafff, 0xffffff, "arc", "arc", 18, 0.01, 0.6, 0.3, 2),
  carrier: f(0xfff086, 0xfffce8, "burst", "flash", 310, 0.04, 6, 2, 7),
  shockwave: f(0xffe27a, 0xffffff, "shock", "none", 520, 0.045, 5, 2, 0),
  stormgun: f(0xc8fbff, 0xffffff, "arc", "flash", 45, 0, 0.4, 1, 5),
  dragon: f(0xff8a2a, 0xfff0b0, "burst", "cone", 150, 0.02, 2.4, 4, 9),
  zero: f(0xd8fbff, 0xffffff, "ice", "rail", 120, 0.04, 3.5, 4, 8),
  cluster: f(0xffe14a, 0xffffff, "burst", "smoke", 420, 0.06, 8, 3, 10),
  thousand: f(0xe4c4ff, 0xffffff, "slash", "ring", 160, 0.016, 1.2, 1, 0),
  starbreaker: f(0xffffff, 0xffffff, "pierce", "rail", 620, 0.085, 11, 16, 18),
  sunwheel: f(0xff7438, 0xffefa8, "slash", "cone", 75, 0.014, 1.1, 1, 4),
  arcrail: f(0x78baff, 0xbffaff, "arc", "rail", 145, 0.03, 2, 4, 8),
  acidrain: f(0x9af54b, 0xe1ffa3, "toxic", "smoke", 42, 0.014, 1, 1, 5),
  plague: f(0xb6ff62, 0xf4ffd8, "toxic", "ring", 460, 0.035, 4, 2, 0),
};

export const DEFAULT_FEEL: WeaponFeel = f(0x9ab8b0, 0xffffff, "spark", "none", 18, 0, 0, 0, 0);
export const RAM_FEEL: WeaponFeel = f(0x7dffe8, 0xffffff, "crush", "none", 0, 0.045, 5, 0, 0);

/** 非武器来源：撞击与地形伤害 */
const TERRAIN_FEEL: Record<string, WeaponFeel> = {
  ram: RAM_FEEL,
  tail_blade: f(0x71ffde, 0xf7ffff, "slash", "none", 24, 0.014, 0.4, 0, 0),
  strike: f(0xf5ff3d, 0xffffff, "crush", "none", 0, 0.05, 6, 0, 0),
  slam: f(0xffd08a, 0xffffff, "crush", "none", 0, 0.05, 5, 0, 0),
  debris: f(0xc4d2ee, 0xffffff, "crush", "none", 260, 0.02, 1.5, 0, 0),
  barrel: f(0xff8a2c, 0xfff0c0, "burst", "none", 640, 0.05, 6, 0, 0),
};

export function feelOf(src: string | undefined): WeaponFeel {
  return (src && (WEAPON_FEEL[src as WeaponId] || TERRAIN_FEEL[src])) || DEFAULT_FEEL;
}

export const HITSTOP = {
  min: 0.012,
  max: 0.14,
  /** 两次普通顿帧之间的最短间隔，防止群怪场面一直卡住 */
  gap: 0.14,
  eliteKill: 0.075,
  bossKill: 0.14,
} as const;

export const SLOWMO = { bossKill: 0.9, bossScale: 0.28, elite: 0.16, eliteScale: 0.45 } as const;

export interface HitstopClock {
  left: number;
  gate: number;
}

/** 顿帧只能被更强的一次打断，且普通命中受间隔限制。 */
export function requestHitstop(c: HitstopClock, sec: number, force = false): HitstopClock {
  if (sec < HITSTOP.min) return c;
  const want = Math.min(HITSTOP.max, sec);
  if (!force && c.gate > 0 && want <= c.left + 0.02) return c;
  if (!force && c.gate > 0 && want < HITSTOP.eliteKill) return c;
  return { left: Math.max(c.left, want), gate: want + HITSTOP.gap };
}
