import { chapterIndex, type SegKind } from "../config/segments";
import { talentValue } from "../config/talents";

export interface BodyDefense {
  hp: number;
  shield: number;
  armor: number;
}

/** 第 1 章保留原难度。无尽沿用第 4 章上限。 */
export function bodyDefense(wave: number, meta: Record<string, number>): BodyDefense {
  const chapters = chapterIndex(wave);
  return {
    hp: chapters * talentValue("bodyHealth", meta.bodyHealth),
    shield: chapters * talentValue("bodyShield", meta.bodyShield),
    armor: chapters ? talentValue("bodyArmor", meta.bodyArmor) : 0,
  };
}

interface Cell {
  kind: SegKind;
  bodyDefense?: BodyDefense;
  hp: number;
  maxHp: number;
  hpLag?: number;
  shield?: number;
  shieldMax?: number;
}

// 只替换上次已结算的增量。保留受损比例、停机状态及其他来源的耐久，读档和开波不会重复叠加。
export function syncBodyDefense(segs: readonly Cell[], bonus: BodyDefense) {
  for (const s of segs) {
    if (s.kind === "head") continue;
    const prior = s.bodyDefense;
    const hp = bonus.hp - (prior?.hp ?? 0);
    const shield = bonus.shield - (prior?.shield ?? 0);
    if (hp) {
      const next = Math.max(1, s.maxHp + hp);
      s.hp = Math.min(1, s.hp / s.maxHp) * next;
      if (s.hpLag !== undefined) s.hpLag = Math.min(1, s.hpLag / s.maxHp) * next;
      s.maxHp = next;
    }
    if (shield && s.shieldMax) {
      const next = Math.max(1, s.shieldMax + shield);
      s.shield = Math.min(1, (s.shield ?? 0) / s.shieldMax) * next;
      s.shieldMax = next;
    }
    if (bonus.hp || bonus.shield || bonus.armor) s.bodyDefense = bonus;
    else if (prior) delete s.bodyDefense;
  }
}
