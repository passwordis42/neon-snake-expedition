import type { SaveData } from "../save/migrate";
import { TAIL_IDS, TAILS, type TailId } from "./tail";

export const RESEARCH_ORDER = [...TAIL_IDS].sort((a, b) => TAILS[a].wave - TAILS[b].wave);
export const RESEARCH_COST: Record<TailId, number> = {
  blade: 0, saber: 25, lance: 35, hook: 45, axe: 55,
  disc: 65, saw: 75, hammer: 85, aegis: 95,
};

/** 旧版通关记录只开放研发资格，未研发的尾武无法装配。 */
export function parseTailResearch(raw: unknown, best: number): TailId[] {
  if (!Array.isArray(raw)) return [];
  return RESEARCH_ORDER.filter(id => id !== "blade" && best >= TAILS[id].wave && raw.includes(id));
}

export function researchedTails(d: SaveData): TailId[] {
  return ["blade", ...parseTailResearch(d.tailResearch, d.stats.bestWave)];
}

export function equipTail(d: SaveData, key: string): boolean {
  const id = researchedTails(d).find(id => id === key);
  if (!id || d.equippedTail === id) return false;
  d.equippedTail = id;
  return true;
}

export function researchTail(d: SaveData, key: string): boolean {
  if (!Object.hasOwn(TAILS, key)) return false;
  const id = key as TailId;
  const cost = RESEARCH_COST[id];
  if (id === "blade" || d.tailResearch.includes(id) || d.stats.bestWave < TAILS[id].wave || d.souls < cost) return false;
  d.souls -= cost;
  d.tailResearch.push(id);
  return true;
}
