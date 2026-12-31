import script from "../config/dispatch.json";
import type { RouteId } from "../config/r4";
import type { SnakeId } from "../config/snakes";
import { chapterOf, isBossWave, bossKindFor, CAMPAIGN, WAVES_PER_CH } from "../config/campaign";

export type Call = keyof typeof script;
export type Line = { speaker: string; text: string };
type Scene = { lines: Line[]; priority: string; cooldown: number; once?: boolean };
export const phaseCalls = ["phase0", "phase1", "phase2", "phase3", "phase4"] as const;
const bosses = ["boss0", "boss1", "boss2", "boss3", "boss4"] as const;
const down = ["down0", "down1", "down2", "down3", "down4"] as const;
const maps = ["map0", "map1", "map2", "map3"] as const;

// Wave indices in combat are zero-based. At the station, wave is the number just cleared.
const chapters: Partial<Record<number, Call>> = {
  2: "story_act1_w02", 3: "story_act1_w03", 4: "story_act1_w04",
  7: "story_act2_w07", 8: "story_act2_w08", 9: "story_act2_w09",
  10: "story_act2_clear_2",
  12: "story_act3_w12", 13: "story_act3_w13", 14: "story_act3_w14",
  17: "story_act4_w17", 18: "story_act4_w18", 19: "story_act4_w19",
  22: "story_endless_w22", 23: "story_endless_w23", 24: "story_endless_w24",
};
const recaps: Partial<Record<number, [Call, Call]>> = {
  9: ["story_act2_w08", "missed_act2"], 14: ["story_act3_w13", "missed_act3"],
  19: ["story_act4_w17", "missed_act4"],
};

export function opening(w: number, route: RouteId | null, pilot: SnakeId): Call | undefined {
  if (isBossWave(w)) {
    const kind = bossKindFor(w);
    return w >= CAMPAIGN && kind === 3 ? "boss3_endless" : bosses[kind];
  }
  if (w === 0) return `deploy_${pilot}`;
  if (w > CAMPAIGN && w % WAVES_PER_CH === 0) return "endless_loop";
  if (route && route !== "rift_zone") return route;
}

export function craftCall(pilot: SnakeId, weapon: string): Call {
  const signature = { neon:"stormgun", ember:"dragon", volt:"stormgun", frost:"zero", midas:"cluster" };
  return signature[pilot] === weapon ? `craft_${pilot}` : "hub_craft_ult";
}

// Text rotation is independent of combat, loot and daily challenge RNG.
export class Dispatch {
  private index = new Map<Call, number>();
  private delays = new Map<Call, number>();
  private until = 0;
  private holdBudget = 0;
  private active?: Call;
  private last = -Infinity;
  private rank = 0;
  private threatUntil = 0;
  private critical = false;
  private scanAt = 0;
  private previousLow = false;
  private read = new Set<string>();

  constructor(private readonly random = Math.random) {}

  start(seen: readonly string[] = []): void {
    this.clear();
    this.delays.clear();
    this.previousLow = false;
    this.read = new Set(seen);
  }

  get history(): string[] { return [...this.read]; }

  private once(key: Call): Line[] {
    const scene: Scene = script[key];
    if (!scene.once || this.read.has(key)) return [];
    this.read.add(key);
    // The two opening lines and the intercepted order + reply form ordered dialogues.
    return [...scene.lines];
  }

  pick(key: Call, variant?: number): Line {
    const pool = script[key].lines;
    if (variant !== undefined) return pool[variant] ?? pool[0];
    const prev = this.index.get(key);
    const n = prev === undefined ? Math.floor(this.random() * pool.length)
      : (prev + 1 + Math.floor(this.random() * (pool.length - 1))) % pool.length;
    this.index.set(key, n);
    return pool[n];
  }

  intro(w: number, resumed: boolean, daily: boolean): Line[] {
    if (daily) return [this.pick("daily_challenge")];
    if (resumed) return [this.pick("resume_act", w >= CAMPAIGN ? 4 : chapterOf(w))];
    if (w >= CAMPAIGN) return [this.pick("endless")];
    const first = this.once("story_intro");
    return first.length ? first : [this.pick("restart_brief")];
  }

  bossClear(wave: number, pilot: SnakeId): Line[] {
    if (wave < 1 || !isBossWave(wave - 1)) return [];
    const key = down[bossKindFor(wave - 1)];
    const story = wave <= CAMPAIGN + WAVES_PER_CH ? this.once(key) : [];
    return story.length ? story : [this.pick(`${key}_repeat`), this.pick(`boss_down_${pilot}`)];
  }

  victory(pilot: SnakeId): Line[] {
    const full = this.once("victory");
    return [...(full.length ? full : [this.pick("victory_repeat")]), this.pick(`return_${pilot}`)];
  }

  // Use a distinct namespace so old players can hear the rewritten dialogue.
  dialogue(slot: "before" | "after", wave: number, lines: Line[]): Line[] {
    if (!lines.length || wave > 45) return lines;
    const key = `nine-${slot}-${wave}`;
    if (this.read.has(key)) return [];
    this.read.add(key);
    return lines;
  }

  station(w: number, hp: number, gold: number, rift: boolean, afterReward = false): Line[] {
    const recap = afterReward ? undefined : recaps[w];
    const story = recap && !this.read.has(recap[0]) ? this.once(recap[1]) : [];
    const key = afterReward ? undefined : chapters[w];
    if (key) story.push(...this.once(key));
    if (w === 1 && !rift && hp > .28) story.push(this.pick("map0", this.read.has("story_act1_w02") ? 1 : 0));
    if (w > 0 && w < CAMPAIGN && w % WAVES_PER_CH === 0) {
      story.push(this.pick(maps[chapterOf(w)], this.read.has("victory") ? 1 : 0));
    }
    if (story.length) return story;
    return [this.pick(hp <= .28 ? "hub_low_hp" : rift ? "hub_rift_preview" : gold >= 100 ? "hub_rich" : "hub_rest")];
  }

  clear(): void {
    this.active = undefined;
    this.until = 0;
    this.last = -Infinity;
    this.scanAt = 0;
    this.threatUntil = 0;
  }

  begin(hp: number): void {
    this.clear();
    this.critical = hp <= .28;
  }

  // One visible message and no backlog. Never replay a warning after its attack.
  offer(key: Call, now: number, variant?: number): { line: Line; urgent: boolean } | undefined {
    const scene: Scene = script[key];
    const threat = key === "flank" || key === "crowd" || key === "horde";
    if (threat && now < this.threatUntil) return;
    if (now < (this.delays.get(key) ?? 0)) return;
    const rank = scene.priority === "P0" ? 3 : scene.priority === "P1" ? 2 : 1;
    const emergency = key === "saved" || key === "revive" || key === "low" || key.startsWith("low_");
    const phase = key.startsWith("phase") && this.active !== "saved" && this.active !== "revive" && !this.active?.startsWith("phase");
    if (now < this.until && !emergency && !phase && (rank < 3 || (this.rank === 3 && now - this.last < 1.2))) return;
    if (rank === 1 && now - this.last < 5) return;
    if (threat) this.threatUntil = now + 8;
    const line = this.pick(key, variant);
    this.active = key;
    this.holdBudget = rank < 3 ? 2 : 0;
    this.rank = rank;
    this.last = now;
    this.until = now + Math.max(1.65, Math.min(4.6, .85 + line.text.length * .135));
    this.delays.set(key, now + scene.cooldown);
    return { line, urgent: rank === 3 };
  }

  /** 触屏操作提示占位时，普通对白可短暂让位。紧急预警沿用原时限。 */
  defer(dt: number): void {
    if (!this.active || !this.holdBudget) return;
    const delay = Math.min(dt, this.holdBudget);
    this.until += delay;
    this.holdBudget -= delay;
  }

  expire(now: number): boolean {
    if (!this.active || now < this.until) return false;
    this.active = undefined;
    return true;
  }

  scan(now: number, hp: number, foes: readonly Threat[], head: {x:number; y:number}, heading: number, pilot: SnakeId): Call | undefined {
    if (now < this.scanAt || hp <= 0) return;
    this.scanAt = now + .22;
    if (hp <= .28 && !this.critical) {
      this.critical = true;
      if (this.active === "saved" || this.active === "revive") return;
      this.previousLow = !this.previousLow;
      return this.previousLow ? "low" : `low_${pilot}`;
    }
    if (hp >= .5) this.critical = false;
    return pressure(foes, head, heading);
  }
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
  if (id === "phantoms" && has("ghost")) return "phantoms";
  if (id === "lancers" && has("charger")) return "lancers";
  if (id === "vanguard" && has("elite_commander")) return "vanguard";
  if (id === "swarm" && live.length > 1) return "swarm";
  return;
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
