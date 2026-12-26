import { angDiff } from "./math";

export const TAILS = {
  blade: { name:"双月尾刃", wave:0, reach:82, radius:15, damage:14, period:.34, color:0x63fff1,
    skill:"双月连斩", skillDesc:"同一目标每两击追加 60% 伤害", effect:"甩出一弯贯穿刃光" },
  saber: { name:"流光长刀", wave:5, reach:110, radius:14, damage:26, period:.35, color:0x54dfff,
    skill:"刀尖暴闪", skillDesc:"刀身外侧 1/3 命中增伤 45%", effect:"剑气飞行距离 ×1.5" },
  axe: { name:"破阵战斧", wave:10, reach:92, radius:25, damage:46, period:.58, color:0xff9450,
    skill:"断甲处决", skillDesc:"近战对生命低于 35% 的敌人增伤 65%", effect:"甩出两道交叉斧光" },
  saw: { name:"裂齿链锯", wave:13, reach:84, radius:16, damage:12, period:.125, color:0xffdc50,
    skill:"锯齿过载", skillDesc:"连续咬住同一目标，每三击伤害翻倍", effect:"旋转锯波可多次命中" },
  hammer: { name:"震地重锤", wave:15, reach:74, radius:26, damage:72, period:.88, color:0xc6a0ff,
    skill:"震地冲击", skillDesc:"锤击对周围 82 内其他敌人造成 45% 伤害", effect:"引发震荡并击退周围敌人" },
  lance: { name:"贯星枪", wave:7, reach:109, radius:8, damage:31, period:.46, color:0x78eeff,
    skill:"贯星突刺", skillDesc:"直刺延伸 120，贯穿整列敌人", effect:"瞬间贯穿后方整列敌人" },
  hook: { name:"磁锁钩", wave:9, reach:84, radius:16, damage:29, period:.48, color:0xff759e,
    skill:"磁锁回收", skillDesc:"勾回至多 2 名普通敌人", effect:"抛出钩链将沿途敌人拉回" },
  disc: { name:"回旋轮", wave:12, reach:68, radius:18, damage:22, period:.42, color:0xffbe4e,
    skill:"折返飞轮", skillDesc:"放出飞轮，往返各造成 65% 伤害", effect:"甩出大飞轮，回程可再次命中" },
  aegis: { name:"棱镜盾", wave:16, reach:63, radius:29, damage:23, period:.55, color:0x82f6ac,
    skill:"棱镜反射", skillDesc:"每 0.55 秒挡 1 发敌弹，反击造成 150% 伤害", effect:"盾震清除至多 3 发敌弹并反击" },
} as const;
export type TailId = keyof typeof TAILS;
export const TAIL_IDS = Object.keys(TAILS) as TailId[];
export const TAIL_MODS = {
  power: { name:"重铸", cap:4, price:14, step:8, min:4, desc:"尾武伤害 +25%" },
  speed: { name:"近战攻速", cap:4, price:14, step:8, min:4, desc:"尾武攻速 +20%" },
  reach: { name:"延长轴", cap:3, price:16, step:8, min:4, desc:"尾武长度 +15%" },
  arc: { name:"横扫扩幅", cap:3, price:16, step:8, min:5, desc:"命中宽度和爆震半径 +15%，扇形单侧 +8°" },
  wave: { name:"甩尾剑气", cap:3, price:22, step:12, min:6, desc:"自动释放剑气，8 节后 S 形摆尾可追加" },
} as const;
export type TailMod = keyof typeof TAIL_MODS;
export type TailRig = { id: TailId; unlocked: TailId[] } & Record<TailMod, number>;

/** 续档取出发时清单与已购清单的交集。未携带清单的旧远征仍须通过局外解锁检查。 */
export function newTail(unlocked: readonly TailId[] = [], stored?: Partial<TailRig>): TailRig {
  const snapshot = TAIL_IDS.filter(id => id === "blade" || unlocked.includes(id) &&
    (stored?.unlocked === undefined || Array.isArray(stored.unlocked) && stored.unlocked.includes(id)));
  const id = stored?.id && snapshot.includes(stored.id) ? stored.id : "blade";
  const level = (k: TailMod) => Number.isInteger(stored?.[k]) ? Math.max(0,Math.min(TAIL_MODS[k].cap, stored![k]!)) : 0;
  return { id, unlocked:snapshot, power:level("power"), speed:level("speed"), reach:level("reach"), arc:level("arc"), wave:level("wave") };
}
export function tailCost(rig: TailRig, mod: TailMod) {
  return TAIL_MODS[mod].price + TAIL_MODS[mod].step * rig[mod];
}

// 实际装甲节计数，不含头。保留满编的收益，合体缩身后按新长度即时重算。
export function tailStats(rig: TailRig, count: number) {
  const w = TAILS[rig.id];
  const area = 1 + (rig.arc || 0) * .15;
  const extra = Math.min(16,Math.max(0,count - 4));
  return {
    ...w, period:w.period / (1 + (rig.speed || 0) * .2),
    reach:Math.round(w.reach * (1 + extra * .04 + rig.reach * .15)),
    radius:w.radius * area, area, arcBonus:(rig.arc || 0) * 8 * Math.PI / 180,
    // 用出手次数触发，让慢速重锤和快速链锯的自动战技间隔相近。
    waveEvery: Math.max(2,Math.round(1.65/w.period)),
    damage:w.damage * (1 + extra * .08) * (1 + rig.power * .25),
    angle:Math.max(26, 50 - Math.max(0,count-8) * 2), wave:count >= 6 ? rig.wave : 0, canReverse:count >= 8,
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
  if (!stats.wave || !stats.canReverse || gap > .18 || gap < 0 || now < s.ready || Math.abs(delta) > 1.4) {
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
