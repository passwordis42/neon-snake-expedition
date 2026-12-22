import { scoreToGrow } from "../config/segments";

export function growIfReady(score: number, totalSegs: number): { grew: boolean; score: number; need: number } {
  const need = scoreToGrow(totalSegs);
  if (score >= need) return { grew: true, score: score - need, need };
  return { grew: false, score, need };
}

export { scoreToGrow };
