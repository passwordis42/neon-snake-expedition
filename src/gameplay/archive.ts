import { pages } from "../config/lineNine";
import type { SnakeId } from "../config/snakes";
import type { SaveData } from "../save/migrate";

export interface ArchiveState {
  seen: string[];
  unlocked: string[];
  read: string[];
  /** Highest cleared story milestone, never the wave currently in combat. */
  wave: number;
}

const ids = new Set(pages.map(p => p.id));
const milestones = new Map<number, string[]>([
  [2, ["story3"]], [3, ["person:driver"]], [4, ["story4"]],
  [5, ["story5", "boss:0"]], [10, ["story6", "boss:1"]],
  [15, ["story7", "boss:2", "person:dispatcher"]], [17, ["story8"]],
  [18, ["story9", "person:mechanic"]], [19, ["story10"]],
  [20, ["boss:3"]], [25, ["story12", "boss:4"]],
]);

export function parseArchive(raw: unknown): ArchiveState | undefined {
  if (!raw || typeof raw !== "object") return;
  const s = raw as Partial<ArchiveState>;
  function valid(list: unknown): string[] {
    return Array.isArray(list) ? [...new Set(list.filter((k): k is string => typeof k === "string" && ids.has(k)))] : [];
  }
  const unlocked = [...new Set(["story1", ...valid(s.unlocked)])];
  return {
    unlocked, seen: [...new Set([...unlocked, ...valid(s.seen)])],
    read: valid(s.read).filter(id => unlocked.includes(id)),
    wave: Number.isInteger(s.wave) ? Math.min(25, Math.max(0, s.wave!)) : 0,
  };
}

export function register(state: ArchiveState, id: string, unlock: boolean): boolean {
  if (!ids.has(id)) return false;
  const first = !state.seen.includes(id);
  if (first) state.seen.push(id);
  if (!unlock || state.unlocked.includes(id)) return first;
  state.unlocked.push(id);
  return true;
}

export function launch(state: ArchiveState, pilot: SnakeId, endless: boolean) {
  register(state, "person:" + pilot, true);
  if (!endless) register(state, "story2", true);
}

export function clearMilestone(state: ArchiveState, wave: number) {
  const previous = state.wave;
  if (wave <= previous) return;
  state.wave = Math.min(wave, 25);
  for (const [at, keys] of milestones) {
    if (at > previous && at <= state.wave) keys.forEach(key => register(state, key, true));
  }
  // An addendum reopens the unread indicator only when crossing its threshold.
  state.read = state.read.filter(id => !pages.find(p => p.id === id)?.notes?.some(n => previous < n.wave && n.wave <= state.wave));
}

export function archiveOf(data: SaveData): ArchiveState {
  if (data.archive) return data.archive;
  const a: ArchiveState = { unlocked:["story1"], seen:["story1"], wave:0, read:[] };
  // Legacy stats are used once. Subsequent daily results must not leak into the archive.
  const s = data.stats;
  const best = Math.max(s.bestWave, s.endlessBest, s.wins ? 20 : 0);
  // Previous releases used these keys for the older nine-line script.
  data.dispatchRead = data.dispatchRead?.filter(key => !/^(story_intro|down[0-4]|victory)$/.test(key));
  if (best || s.runs) register(a, "story2", true);
  for (const [key, owned] of Object.entries(data.chars)) {
    if (owned && (best || s.runs || key !== "neon")) register(a, "person:" + key, true);
  }
  clearMilestone(a, best);
  if (best >= 20) register(a, "story11", true);
  return data.archive = a;
}

export function unreadCount(a: ArchiveState) {
  return a.unlocked.filter(id => !a.read.includes(id)).length;
}
