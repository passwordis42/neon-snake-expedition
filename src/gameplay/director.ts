/** 刷怪导演：每波在蓄势、高潮、缓和之间循环，高潮时投放成队敌人。 */

import { DIRECTOR, SQUADS, type BeatId, type Formation, type SquadDef } from "../config/threat";

export interface DirectorState {
  beat: BeatId;
  t: number;
  loop: number;
  lastSquad: string;
}

export function createDirector(): DirectorState {
  return { beat: "calm", t: DIRECTOR.beats.calm.dur, loop: 0, lastSquad: "" };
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
  const pool = SQUADS.filter((q) => wave >= q.from && q.id !== last);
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
    if (form === "ring") return { a: angle0 + (i / n) * Math.PI * 2, d: d0 + rng() * 30 };
    if (form === "pincer") return { a: angle0 + (i % 2 ? 1 : -1) * (1.25 + Math.floor(i / 2) * 0.13), d: d0 + rng() * (d1 - d0) };
    if (form === "line") return { a: side + k * 0.9, d: d1 };
    return { a: side + k * 0.55, d: d0 + Math.abs(k) * 150 };
  });
}
