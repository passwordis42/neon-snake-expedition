import { ACHIEVEMENTS, ACHIEVEMENT_IDS, type AchievementId } from "../config/achievements";

export interface AchievementRecord {
  progress: number;
  unlocked: boolean;
  claimed: boolean;
}

export type AchievementMap = Record<string, AchievementRecord>;

export function defaultAchievements(): AchievementMap {
  const out: AchievementMap = {};
  for (const id of ACHIEVEMENT_IDS) out[id] = { progress: 0, unlocked: false, claimed: false };
  return out;
}

export function parseAchievements(raw: unknown): AchievementMap {
  const base = defaultAchievements();
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Record<string, unknown>;
  for (const id of ACHIEVEMENT_IDS) {
    const row = src[id];
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const progress = typeof r.progress === "number" && Number.isFinite(r.progress) ? Math.max(0, r.progress) : 0;
    const unlocked = r.unlocked === true || progress >= (ACHIEVEMENTS.find((a) => a.id === id)?.goal || Infinity);
    base[id] = {
      progress,
      unlocked,
      claimed: r.claimed === true,
    };
  }
  return base;
}

export function bumpAchievement(map: AchievementMap, id: AchievementId, value: number, mode: "max" | "add" = "max"): AchievementRecord {
  const def = ACHIEVEMENTS.find((a) => a.id === id)!;
  const cur = map[id] || { progress: 0, unlocked: false, claimed: false };
  const progress = mode === "add" ? cur.progress + value : Math.max(cur.progress, value);
  const unlocked = cur.unlocked || progress >= def.goal;
  const next = { progress, unlocked, claimed: cur.claimed };
  map[id] = next;
  return next;
}

export function claimAchievement(map: AchievementMap, id: AchievementId): { souls: number; evo: number } | null {
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  const row = map[id];
  if (!def || !row || !row.unlocked || row.claimed) return null;
  row.claimed = true;
  return { souls: def.souls, evo: def.evo };
}

export function claimAllAchievements(map: AchievementMap): { souls: number; evo: number; ids: AchievementId[] } {
  let souls = 0;
  let evo = 0;
  const ids: AchievementId[] = [];
  for (const def of ACHIEVEMENTS) {
    const got = claimAchievement(map, def.id);
    if (!got) continue;
    souls += got.souls;
    evo += got.evo;
    ids.push(def.id);
  }
  return { souls, evo, ids };
}

export function achievementProgressRatio(map: AchievementMap, id: AchievementId): number {
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  const row = map[id];
  if (!def || !row) return 0;
  return Math.max(0, Math.min(1, row.progress / def.goal));
}
