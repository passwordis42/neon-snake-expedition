import { attackInterval } from "../config/attackSpeed";
import { talentValue } from "../config/talents";
import { angDiff } from "./math";

export const TAILS = {
  blade: { name:"双月尾刃", wave:0, reach:82, radius:15, damage:22, period:.34, color:0x63fff1,
    cooldown:2.8, skill:"双月横斩", skillDesc:"横斩身后扇区。接触同一目标每两击增伤 60%", effect:"甩出一弯贯穿刃光" },
  saber: { name:"流光长刀", wave:5, reach:110, radius:14, damage:37, period:.35, color:0x54dfff,
    cooldown:3.2, skill:"流光拔刀", skillDesc:"拔刀远斩。外侧三分之一增伤 45%", effect:"剑气飞行距离 ×1.5" },
  axe: { name:"破阵战斧", wave:10, reach:92, radius:25, damage:66, period:.58, color:0xff9450,
    cooldown:3.8, skill:"断甲处决", skillDesc:"大范围劈斩。对生命低于 35% 的敌人增伤 65%", effect:"甩出两道交叉斧光" },
  saw: { name:"裂齿链锯", wave:13, reach:84, radius:16, damage:17, period:.125, color:0xffdc50,
    cooldown:3.0, skill:"锯齿过载", skillDesc:"横向切开敌群。接触同一目标每三击翻倍", effect:"旋转锯波可多次命中" },
  hammer: { name:"震地重锤", wave:15, reach:74, radius:26, damage:104, period:.88, color:0xc6a0ff,
    cooldown:4.5, skill:"震地冲击", skillDesc:"落锤震击周围敌人。接触溅射 45% 伤害", effect:"引发震荡并击退周围敌人" },
  lance: { name:"贯星枪", wave:7, reach:109, radius:8, damage:44, period:.46, color:0x78eeff,
    cooldown:3.15, skill:"贯星突刺", skillDesc:"向后突刺贯穿，枪尖延伸 120", effect:"瞬间贯穿后方整列敌人" },
  hook: { name:"磁锁钩", wave:9, reach:84, radius:16, damage:41, period:.48, color:0xff759e,
    cooldown:3.6, skill:"磁锁回收", skillDesc:"横扫并拉回至多 2 名普通敌人", effect:"抛出钩链将沿途敌人拉回" },
  disc: { name:"回旋轮", wave:12, reach:68, radius:18, damage:30, period:.42, color:0xffbe4e,
    cooldown:3.25, skill:"折返飞轮", skillDesc:"抛出一枚实体飞轮，往返均可命中", effect:"甩出大飞轮，回程可再次命中" },
  aegis: { name:"棱镜盾", wave:16, reach:63, radius:29, damage:32, period:.55, color:0x82f6ac,
    cooldown:4.0, skill:"棱镜反射", skillDesc:"盾击震退敌人，反射至多 3 发敌弹。被动挡弹间隔 0.55 秒", effect:"盾震清除至多 3 发敌弹并反击" },
} as const;
export type TailId = keyof typeof TAILS;
export const TAIL_IDS = Object.keys(TAILS) as TailId[];
export const TAIL_RATE = { contact: 8, skill: 5 } as const;

/** 机库预览与实战共用。保留原始 period 作为等离子尾刃单次技能的伤害基准。 */
export function tailTiming(id: TailId, speed = 0, meta?: Record<string,number>) {
  const w = TAILS[id];
  // 局外天赋与局内改装相加。同一比率下，原本冷却更长的武器省下更多秒。
  const rate = speed * TAIL_RATE.contact + talentValue("tailRate", meta?.tailRate ?? 0);
  const haste = speed * TAIL_RATE.skill + talentValue("tailHaste", meta?.tailHaste ?? 0);
  return {
    period: attackInterval(w.period) / (1 + rate / 100),
    cooldown: attackInterval(w.cooldown) / (1 + haste / 100),
  };
}

export const TAIL_MODS = {
  power: { name:"重铸", cap:4, price:14, step:8, min:4, desc:"尾武伤害 +25%" },
  speed: { name:"近战攻速", cap:4, price:14, step:8, min:4, desc:`接触攻速 +${TAIL_RATE.contact}%，尾技冷却速率 +${TAIL_RATE.skill}%` },
  reach: { name:"延长轴", cap:3, price:16, step:8, min:4, desc:"尾武长度 +15%" },
  arc: { name:"横扫扩幅", cap:3, price:16, step:8, min:5, desc:"命中宽度和爆震半径 +15%，扇形单侧 +8°" },
  wave: { name:"甩尾剑气", cap:3, price:22, step:12, min:6, desc:"主动出招附带剑气，8 节后可用 S 形蓄能" },
} as const;
export type TailMod = keyof typeof TAIL_MODS;
export type TailRig = { id: TailId; unlocked: TailId[] } & Record<TailMod, number>;

/** 本局只带一把尾武。旧档的多型号清单只用来验证当时的装配，保留原型号与改装。 */
export function newTail(unlocked: readonly TailId[] = [], stored?: Partial<TailRig>): TailRig {
  const selected = stored?.id;
  const snapshot = stored?.unlocked;
  const id = selected && TAIL_IDS.includes(selected) && unlocked.includes(selected) &&
    (snapshot === undefined || Array.isArray(snapshot) && snapshot.includes(selected)) ? selected : "blade";
  const level = (k: TailMod) => Number.isInteger(stored?.[k]) ? Math.max(0,Math.min(TAIL_MODS[k].cap, stored![k]!)) : 0;
  return { id, unlocked:[id], power:level("power"), speed:level("speed"), reach:level("reach"), arc:level("arc"), wave:level("wave") };
}
export function tailCost(rig: TailRig, mod: TailMod) {
  return TAIL_MODS[mod].price + TAIL_MODS[mod].step * rig[mod];
}

// 实际装甲节计数，不含头。保留满编的收益，合体缩身后按新长度即时重算。
export function tailStats(rig: TailRig, count: number, meta?: Record<string,number>) {
  const w = TAILS[rig.id];
  const area = 1 + (rig.arc || 0) * .15;
  const extra = Math.min(16,Math.max(0,count - 4));
  return {
    ...w, ...tailTiming(rig.id, rig.speed, meta),
    reach:Math.round(w.reach * (1 + extra * .04 + rig.reach * .15)),
    radius:w.radius * area, area, arcBonus:(rig.arc || 0) * 8 * Math.PI / 180,
    echo:count >= 8,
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
