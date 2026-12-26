import lines from "../config/radioLines.json";
import type { RadioDensity } from "../config/r5";
import type { RouteId } from "../config/r4";
import { chapterOf, isBossWave, bossKindFor, CAMPAIGN } from "../config/campaign";

export type Call = keyof typeof lines;
export type Priority = 1 | 2 | 3 | 4 | 5;
export interface Report {
  key: Call;
  priority: Priority;
  group: string;
  gap: number;
  expires: number;
  live?: () => boolean;
}

// One candidate, never a backlog. Times are monotonic milliseconds, independent of hit stop.
export class RadioQueue {
  private pending?: Report;
  private last = -Infinity;
  private cooldown = new Map<string, number>();
  private previous?: Call;

  clear(reset = false): void {
    this.pending = undefined;
    this.last = -Infinity;
    if (reset) {
      this.cooldown.clear();
      this.previous = undefined;
    }
  }

  offer(r: Report, now: number, density: RadioDensity): boolean {
    if (density === "alerts" && r.priority < 3 && r.key !== "test") return false;
    if (now < (this.cooldown.get(r.group) ?? 0)) return false;
    if (this.previous === r.key && now - this.last < 6500 && r.key !== "test") return false;
    const p = this.pending;
    if (p && now < p.expires && (!p.live || p.live()) && p.priority >= r.priority) return false;
    this.pending = r;
    return true;
  }

  next(now: number, density: RadioDensity, speaking: number): Report | undefined {
    const p = this.pending;
    if (!p) return;
    if (now >= p.expires || (p.live && !p.live())) {
      this.pending = undefined;
      return;
    }
    // Critical health and confirmed outcomes may interrupt routine chatter.
    if (speaking && (p.priority < 4 || speaking >= p.priority)) return;
    const gap = p.key === "charge" || p.key === "laser" ? 900 : [0, 5900, 4400, 2400, 700, 0][p.priority];
    if (now - this.last < gap * (density === "live" ? .66 : 1)) return;
    return p;
  }

  started(p: Report, now: number): void {
    this.pending = undefined;
    this.previous = p.key;
    this.last = now;
    this.cooldown.set(p.group, now + p.gap);
  }

  get waiting(): boolean { return !!this.pending; }
}

const introductions = ["boss0","boss1","boss2","boss3","boss4"] as const;
const maps = ["map0","map1","map2","map3"] as const;
export const phaseCalls = ["phase0","phase1","phase2","phase3","phase4"] as const;
export const killCalls = ["down0","down1","down2","down3","down4"] as const;
export const partCalls = ["part0","part1","part2","part3","part4"] as const;

export function opening(w: number, route: RouteId | null, pilot: Call): Call {
  if (isBossWave(w)) return introductions[bossKindFor(w)];
  if (!w) return pilot;
  if (w === CAMPAIGN) return "endless";
  if (w % 5 === 0) return maps[chapterOf(w)];
  if (route && route !== "rift_zone") return route;
  return (["go", "go2", "go3"] as const)[w % 3];
}

type Threat = { x: number; y: number; dead: boolean; boss: boolean; clone?: boolean; elite: boolean; type: string };
export function isContact(e: Threat): boolean {
  return !e.dead && !e.boss && !e.clone && e.type !== "goldbug" && e.type !== "medicDrone";
}

export function squadCall(id: string, spawned: readonly Threat[]): Call | undefined {
  const live = spawned.filter(e => !e.dead);
  if (!live.length) return;
  const has = (type: string) => live.some(e => e.type === type);
  if (id === "hunters" && live.length > 1 && has("runner")) return "hunters";
  if (id === "bombers" && has("bomber")) return "bombers";
  if (id === "leeches" && has("leech")) return "leeches";
  if (id === "firing" && has("shooter")) return "firing";
  if (id === "siege" && has("mortar")) return "siege";
  if (id === "jamnet" && has("jammer")) return "jamnet";
  if (id === "phantoms" && has("ghost")) return "phantoms";
  if (id === "lancers" && has("charger")) return "lancers";
  if (id === "snipers" && has("sniperE")) return "snipers";
  if (id === "vanguard" && has("elite_commander")) return "vanguard";
  if (id === "swarm" && live.length > 1) return "swarm";
  return "reinforce";
}

/** Report the actual enemy positions relative to the player's heading, not spawn intent. */
export function pressure(foes: readonly Threat[], head: {x: number; y: number}, heading: number): Call | undefined {
  let left = 0, right = 0, near = 0, total = 0;
  const dx = Math.cos(heading), dy = Math.sin(heading);
  for (const e of foes) {
    if (!isContact(e)) continue;
    const x = e.x - head.x, y = e.y - head.y;
    if (x*x + y*y > 335*335) continue;
    total++;
    if (x*x + y*y > 205*205) continue;
    near++;
    const side = dx*y - dy*x;
    if (side < -44) left++;
    if (side > 44) right++;
  }
  if (left >= 2 && right >= 2) return "flank";
  if (near >= 5) return "crowd";
  if (total >= 10) return "horde";
}

/** Kills and combo points have different semantics (a broken boss part adds two points). */
export class CombatStats {
  private kills: number[] = [];
  private critical = false;
  private alerted = false;
  private lastContact = -Infinity;
  private attempt = 0;
  private nextScan = 0;

  begin(hp: number): void {
    this.kills.length = 0;
    this.critical = hp <= .28;
    this.alerted = false;
    this.lastContact = -Infinity;
    this.nextScan = 0;
    this.attempt++;
  }

  scan(now: number, hp: number, foes: readonly Threat[], head: {x:number; y:number}, heading: number): Call | undefined {
    if (now < this.nextScan) return;
    this.nextScan = now + .22;
    if (hp <= 0) return;
    if (hp <= .28 && !this.critical) {
      this.critical = this.alerted = true;
      return this.attempt % 2 ? "low" : "low2";
    }
    if (hp >= .5 && this.critical) {
      this.critical = false;
      if (this.alerted) { this.alerted = false; return "safe"; }
    }
    if (!foes.some(isContact)) return;
    const fresh = now - this.lastContact > 2;
    this.lastContact = now;
    const threat = pressure(foes, head, heading);
    if (threat) return threat;
    if (fresh) return this.attempt % 2 ? "contact" : "contact2";
  }

  kill(now: number): Call | undefined {
    this.kills = this.kills.filter(t => now - t <= 3);
    this.kills.push(now);
    if (this.kills.length === 10) return "surgeKill";
    if (this.kills.length === 5) return "burst";
    if (this.kills.length === 3) return "triple";
  }
}
