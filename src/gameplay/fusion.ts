import { FUSION, heavyMaxHp, type SegKind } from "../config/segments";

export interface FuseSeg {
  bodyDefense?: { hp: number };
  kind: SegKind;
  hp: number;
  maxHp: number;
  overclock: number;
}

export interface IdentFuseSeg extends FuseSeg {
  id: number;
}

export function countKind(segs: FuseSeg[], kind: SegKind): number {
  return segs.filter((s) => s.kind === kind).length;
}

export function lastNormalIndices(segs: { kind: SegKind }[], count: number): number[] {
  const idxs: number[] = [];
  for (let i = segs.length - 1; i >= 1 && idxs.length < count; i--) {
    if (segs[i].kind === "normal") idxs.push(i);
  }
  return idxs;
}

export function fuseNormals(segs: FuseSeg[], wave: number, force = false, threshold: number = FUSION.normalThreshold): FuseSeg[] {
  const next = segs.map((s) => ({ ...s }));
  while (countKind(next, "normal") >= threshold || (force && countKind(next, "normal") >= FUSION.fuseCount)) {
    const idxs = lastNormalIndices(next, FUSION.fuseCount);
    if (idxs.length < FUSION.fuseCount) break;
    idxs.sort((a, b) => b - a);
    const insertAt = idxs[idxs.length - 1];
    for (const i of idxs) next.splice(i, 1);
    if (countKind(next, "heavy") >= FUSION.heavyCap) {
      const heavies = next.filter((s) => s.kind === "heavy");
      const target = heavies[heavies.length - 1];
      if (target) {
        target.overclock += 1;
        target.maxHp = heavyMaxHp(wave, target.overclock) + (target.bodyDefense?.hp ?? 0);
        target.hp = Math.min(target.maxHp, target.hp + FUSION.overclockHp);
      }
    } else {
      const maxHp = heavyMaxHp(wave, 0);
      next.splice(insertAt, 0, { kind: "heavy", hp: maxHp, maxHp, overclock: 0 });
    }
    if (!force && countKind(next, "normal") < threshold) break;
    if (force) break;
  }
  return next;
}

export interface FusionPlan<T extends IdentFuseSeg> {
  segs: T[];
  consumedIds: number[];
  insertAt: number;
  overclockId: number | null;
  createdHeavy: boolean;
}

export function planFusionById<T extends IdentFuseSeg>(
  segs: T[],
  wave: number,
  force = false,
  threshold: number = FUSION.normalThreshold,
): FusionPlan<T> | null {
  if (!(countKind(segs, "normal") >= threshold || (force && countKind(segs, "normal") >= FUSION.fuseCount))) return null;
  const idxs = lastNormalIndices(segs, FUSION.fuseCount);
  if (idxs.length < FUSION.fuseCount) return null;
  const consumedIds = idxs.map((i) => segs[i].id);
  const insertAt = Math.min(...idxs);
  const remain = segs.filter((s) => !consumedIds.includes(s.id));
  if (countKind(remain, "heavy") >= FUSION.heavyCap) {
    const heavies = remain.filter((s) => s.kind === "heavy");
    const target = heavies[heavies.length - 1];
    return {
      segs: remain.map((s) => {
        if (!target || s.id !== target.id) return { ...s };
        const overclock = s.overclock + 1;
        const maxHp = heavyMaxHp(wave, overclock) + (s.bodyDefense?.hp ?? 0);
        return { ...s, overclock, maxHp, hp: Math.min(maxHp, s.hp + FUSION.overclockHp) };
      }),
      consumedIds,
      insertAt,
      overclockId: target?.id ?? null,
      createdHeavy: false,
    };
  }
  return { segs: remain, consumedIds, insertAt, overclockId: null, createdHeavy: true };
}

export function applyFusionPlan<T extends IdentFuseSeg>(
  original: T[],
  plan: FusionPlan<T>,
  makeHeavy: (insertAt: number, wave: number) => T,
  wave: number,
): T[] {
  const kept = original.filter((s) => !plan.consumedIds.includes(s.id)).map((s) => {
    const next = plan.segs.find((x) => x.id === s.id);
    return next ? ({ ...s, ...next } as T) : s;
  });
  if (!plan.createdHeavy) return kept;
  const insertAt = Math.min(plan.insertAt, kept.length);
  const heavy = makeHeavy(insertAt, wave);
  kept.splice(insertAt, 0, heavy);
  return kept;
}

export function heavySubgunMul(overclock: number): number {
  return 1 + overclock * FUSION.overclockDmg;
}
