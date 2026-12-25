import { angDiff } from "./math";

export const TAILS = {
  blade: { name:"双月尾刃", wave:0, reach:52, radius:10, damage:14, period:.34, color:0x63fff1, effect:"接触切割，甩出一弯刃光" },
  saber: { name:"流光长刀", wave:5, reach:92, radius:12, damage:26, period:.35, color:0x54dfff, effect:"长距离切割，剑气飞行距离 ×1.5" },
  axe: { name:"破阵战斧", wave:10, reach:82, radius:24, damage:46, period:.58, color:0xff9450, effect:"宽刃横扫，甩出两道交叉斧光" },
  saw: { name:"裂齿链锯", wave:13, reach:77, radius:14, damage:12, period:.125, color:0xffdc50, effect:"贴身连续撕裂，锯波可多次命中" },
  hammer: { name:"震地重锤", wave:15, reach:74, radius:26, damage:72, period:.88, color:0xc6a0ff, effect:"接触震击周围，甩尾引发大范围冲击" },
} as const;
export type TailId = keyof typeof TAILS;
export const TAIL_IDS = Object.keys(TAILS) as TailId[];
export const TAIL_MODS = {
  power: { name:"重铸", cap:4, price:14, step:8, min:4, desc:"尾武伤害 +25%" },
  reach: { name:"延长轴", cap:3, price:16, step:8, min:6, desc:"近战长度 +15%，刃宽 +10%" },
  wave: { name:"甩尾剑气", cap:3, price:22, step:12, min:8, desc:"S 形摆尾释放剑气" },
} as const;
export type TailMod = keyof typeof TAIL_MODS;
export type TailRig = { id: TailId; unlockedWave: number } & Record<TailMod, number>;
export function newTail(best: number, stored?: Partial<TailRig>): TailRig {
  const unlockedWave = Number.isSafeInteger(stored?.unlockedWave) ? Math.min(best, Math.max(0,stored!.unlockedWave!)) : best;
  const id = stored?.id && TAIL_IDS.includes(stored.id) && TAILS[stored.id].wave <= unlockedWave ? stored.id : "blade";
  const level = (k: TailMod) => Number.isInteger(stored?.[k]) ? Math.max(0,Math.min(TAIL_MODS[k].cap, stored![k]!)) : 0;
  return { id, unlockedWave, power:level("power"), reach:level("reach"), wave:level("wave") };
}
export function tailCost(rig: TailRig, mod: TailMod) {
  return TAIL_MODS[mod].price + TAIL_MODS[mod].step * rig[mod];
}

// 实际装甲节计数，不含头。保留满编的收益，合体缩身后按新长度即时重算。
export function tailStats(rig: TailRig, count: number) {
  const w = TAILS[rig.id];
  const extra = Math.min(16,Math.max(0,count - 4));
  return {
    ...w, reach:Math.round(w.reach * (1 + extra * .04 + rig.reach * .15)),
    radius:w.radius * (1 + rig.reach * .10), damage:w.damage * (1 + extra * .08) * (1 + rig.power * .25),
    angle:Math.max(26, 50 - Math.max(0,count-8) * 2), wave:count >= 8 ? rig.wave : 0,
    distance:(155 + 13 * extra) * (rig.id === "saber" ? 1.5 : 1),
    recovery: Math.max(.72,1.42 - .05 * extra),
  };
}

export interface Swing {
  angle: number;
  time: number;
  turn: number;
  first: number;
  until: number;
  ready: number;
}
export function newSwing(angle: number, time: number): Swing {
  return { angle, time, turn:0, first:0, until:0, ready:0 };
}

/** 累计蛇尾的实际朝向变化。首段过阈值后等反向，不允许持续绕圈重复触发。 */
export function swingTurn(s: Swing, angle: number, now: number, stats: ReturnType<typeof tailStats>) {
  const delta = angDiff(s.angle, angle);
  const gap = now - s.time;
  s.angle = angle;
  s.time = now;
  if (!stats.wave || gap > .18 || gap < 0 || now < s.ready || Math.abs(delta) > 1.4) {
    s.first = s.turn = 0;
    return false;
  }
  if (s.first && now > s.until) s.first = s.turn = 0;
  const threshold = stats.angle * Math.PI / 180;
  if (!s.first) {
    // 允许微抖，反向时从波峰重新累计。限时避免缓慢绕圈。
    if (now > s.until || s.turn * delta < 0 && Math.abs(delta) > .014) s.turn = 0;
    if (!s.turn) s.until = now + 1.2;
    s.turn += delta;
    if (Math.abs(s.turn) >= threshold) {
      s.first = Math.sign(s.turn);
      s.turn = 0;
      s.until = now + 1.65;
    }
    return false;
  }
  s.turn = Math.max(0,s.turn - s.first * delta);
  if (s.turn < threshold) return false;
  s.ready = now + stats.recovery;
  s.first = s.turn = 0;
  return true;
}
