import { chapterIndex, heavyMaxHp, normalMaxHp, type SegKind } from "../config/segments";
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
  overclock?: number;
  bodyDefense?: BodyDefense;
  hp: number;
  maxHp: number;
  hpLag?: number;
  shield?: number;
  shieldMax?: number;
}

// 旧普通节（含辅助挂架）和重甲节至少追平本章新造节。先剔除旧天赋，保留无尽强化等更高底板，再加新天赋。
// 只改上限和同比例的当前值，开波、读档、加节重复调用不治疗、不重启。
export function syncBodyDefense(segs: readonly Cell[], bonus: BodyDefense, wave?: number) {
  for (const s of segs) {
    if (s.kind === "head") continue;
    const prior = s.bodyDefense;
    const floor = wave === undefined ? 0 : s.kind === "normal" || s.kind === "support" ? normalMaxHp(wave)
      : s.kind === "heavy" ? heavyMaxHp(wave, s.overclock) : 0;
    const next = Math.max(1, Math.max(floor, s.maxHp - (prior?.hp ?? 0)) + bonus.hp);
    const shield = bonus.shield - (prior?.shield ?? 0);
    if (next !== s.maxHp) {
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
