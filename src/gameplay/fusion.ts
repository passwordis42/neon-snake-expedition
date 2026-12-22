import { FUSION, heavyMaxHp, type SegKind } from "../config/segments";

export interface FuseSeg {
  kind: SegKind;
  hp: number;
  maxHp: number;
  overclock: number;
}

export function countKind(segs: FuseSeg[], kind: SegKind): number {
  return segs.filter((s) => s.kind === kind).length;
}

export function fuseNormals(segs: FuseSeg[], wave: number, force = false, threshold: number = FUSION.normalThreshold): FuseSeg[] {
  const next = segs.map((s) => ({ ...s }));
  while (countKind(next, "normal") >= threshold || (force && countKind(next, "normal") >= FUSION.fuseCount)) {
    const idxs: number[] = [];
    for (let i = next.length - 1; i >= 1 && idxs.length < FUSION.fuseCount; i--) {
      if (next[i].kind === "normal") idxs.push(i);
    }
    if (idxs.length < FUSION.fuseCount) break;
    idxs.sort((a, b) => b - a);
    const insertAt = idxs[idxs.length - 1];
    for (const i of idxs) next.splice(i, 1);
    if (countKind(next, "heavy") >= FUSION.heavyCap) {
      const heavies = next.filter((s) => s.kind === "heavy");
      const target = heavies[heavies.length - 1];
      if (target) {
        target.overclock += 1;
        target.maxHp = heavyMaxHp(wave, target.overclock);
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

export function heavySubgunMul(overclock: number): number {
  return 1 + overclock * FUSION.overclockDmg;
}
