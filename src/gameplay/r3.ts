import { ELITE_MODS, ELITE_SHIELD, SHIELDER, type EliteAffix } from "../config/r3";

export function angDiffAbs(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export function isFrontHit(enemyAng: number, fromX: number, fromY: number, ex: number, ey: number, arc = SHIELDER.frontArc): boolean {
  const incoming = Math.atan2(fromY - ey, fromX - ex);
  return angDiffAbs(incoming, enemyAng) <= arc / 2;
}

export function shielderDamageMul(
  enemyAng: number,
  fromX: number | undefined,
  fromY: number | undefined,
  ex: number,
  ey: number,
  opt?: { ignoreShield?: boolean; explosive?: boolean; coil?: boolean },
): number {
  if (opt?.ignoreShield || opt?.explosive || opt?.coil) return 1;
  if (fromX === undefined || fromY === undefined) return 1;
  return isFrontHit(enemyAng, fromX, fromY, ex, ey) ? SHIELDER.frontMul : 1;
}

export function applyEliteShield(
  shield: number,
  dmg: number,
  flameOrBlast: boolean,
): { shield: number; leftover: number } {
  if (shield <= 0) return { shield: 0, leftover: dmg };
  const hit = flameOrBlast ? dmg * ELITE_SHIELD.fireBlastMul : dmg;
  if (hit >= shield) return { shield: 0, leftover: Math.max(0, dmg - shield / (flameOrBlast ? ELITE_SHIELD.fireBlastMul : 1)) };
  return { shield: shield - hit, leftover: 0 };
}

export function eliteBaseMul(affix: EliteAffix | undefined): { hp: number; dmg: number; spd: number; fire: number; r: number } {
  if (!affix) return { hp: 1, dmg: 1, spd: 1, fire: 1, r: 1 };
  const m = ELITE_MODS[affix];
  return { hp: m.hp, dmg: m.dmg, spd: m.spd, fire: m.fire, r: 1.22 };
}

export function medicAnchor(px: number, py: number, mx: number, my: number, minD: number, maxD: number): { x: number; y: number } {
  const dx = mx - px;
  const dy = my - py;
  const d = Math.hypot(dx, dy) || 1;
  if (d < minD) return { x: px + (dx / d) * minD, y: py + (dy / d) * minD };
  if (d > maxD) return { x: px + (dx / d) * maxD, y: py + (dy / d) * maxD };
  return { x: mx, y: my };
}

export function consumeBuffer(pressedAt: number, now: number, window = 0.1): boolean {
  return pressedAt > 0 && now - pressedAt <= window;
}
