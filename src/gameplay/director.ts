/** 刷怪导演：每波在蓄势、高潮、缓和之间循环，高潮时投放成队敌人。 */

import { isBossWave } from "../config/campaign";
import { TUTORIAL } from "../config/r15";
import { encounter } from "../config/encounters";
import { DIRECTOR, SQUADS, type BeatId, type Formation, type SquadDef } from "../config/threat";

export interface DirectorState {
  beat: BeatId;
  t: number;
  loop: number;
  lastSquad: string;
  opening: boolean;
  pendingSquad?: boolean;
}

export function createDirector(): DirectorState {
  return { beat: "calm", t: DIRECTOR.beats.calm.dur, loop: 0, lastSquad: "", opening: true };
}

export function tickDirector(s: DirectorState, dt: number): { rate: number; squad: boolean } {
  s.t -= dt;
  let squad = false;
  if (s.t <= 0) {
    const i = DIRECTOR.order.indexOf(s.beat);
    s.beat = DIRECTOR.order[(i + 1) % DIRECTOR.order.length];
    s.t += DIRECTOR.beats[s.beat].dur;
    if (s.beat === "build") s.loop++;
    squad = s.beat === "peak";
  }
  return { rate: DIRECTOR.beats[s.beat].rate, squad };
}

export function pickSquad(wave: number, last: string, rng: () => number): SquadDef {
  const { foes } = encounter(wave);
  const pool = SQUADS.filter((q) => wave >= q.from && q.id !== last && q.members.every(([type]) => foes[type] > 0));
  let r = rng() * pool.reduce((a, q) => a + q.weight, 0);
  for (const q of pool) if ((r -= q.weight) <= 0) return q;
  return pool[pool.length - 1] || SQUADS[0];
}

/** 队伍成员相对玩家的角度和距离，angle0 是玩家的前进方向。 */
export function squadSpots(form: Formation, n: number, angle0: number, rng: () => number): { a: number; d: number }[] {
  const [d0, d1] = DIRECTOR.squadDist;
  const side = angle0 + (rng() - 0.5) * 1.6;
  return Array.from({ length: n }, (_, i) => {
    const k = n > 1 ? i / (n - 1) - 0.5 : 0;
    if (form === "ring") return { a: side + k * Math.PI * 0.8, d: d0 + rng() * 30 };
    if (form === "pincer") return { a: angle0 + (i % 2 ? 1 : -1) * (1.25 + Math.floor(i / 2) * 0.13), d: d0 + rng() * (d1 - d0) };
    if (form === "line") return { a: side + k * 0.9, d: d1 };
    return { a: side + k * 0.55, d: d0 + Math.abs(k) * 150 };
  });
}

/** 普通波开场后只看空位，不积攒投放次数。离场、分裂和事件怪共用同一个总数。 */
export function reinforcementSlots(wave: number, time: number, enemies: readonly {dead:boolean; boss:boolean}[]) {
  if (isBossWave(wave) || time < (wave === 0 ? TUTORIAL.quietSec : DIRECTOR.beats.calm.dur)) return 0;
  let free = encounter(wave).max;
  for (const e of enemies) if (!e.dead && !e.boss) free--;
  return Math.max(0, free);
}

/** 教学演示时暂停散兵，首领出场也有完整的观察窗口。暂停不积压下一批。 */
export function deployment(s: DirectorState, wave: number, time: number, dt: number): { rate: number; squad: boolean } {
  const beat = tickDirector(s, dt);
  if (isBossWave(wave)) return { rate: s.beat === "calm" || s.beat === "relief" ? 0 : DIRECTOR.bossRate, squad: false };
  if (wave === 0) {
    if (time < TUTORIAL.quietSec || Math.abs(time - TUTORIAL.coilAt) < 2) return { rate: 0, squad: false };
    if (s.loop <= 1) return { rate: Math.min(beat.rate, 0.8), squad: false };
  }
  return beat;
}
