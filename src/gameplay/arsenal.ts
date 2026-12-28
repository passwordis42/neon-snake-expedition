import { achievementById, type AchievementId } from "../config/achievements";
import { CAMPAIGN, WAVES_PER_CH } from "../config/campaign";
import { BASE_WEAPON_IDS, type WeaponId } from "../config/weapons";
import type { SaveData } from "../save/migrate";

type Progress = Pick<SaveData, "stats" | "achievements">;

type Milestone = { id: WeaponId; minWave?: number } & (
  | { type: "clear" | "kills" | "boss"; goal: number }
  | { type: "achievement"; achievement: AchievementId }
);

const ORIGINAL_STARTERS: readonly WeaponId[] = ["blaster", "shotgun", "tesla"];
export const STARTERS: readonly WeaponId[] = [...ORIGINAL_STARTERS, "mine", "boomerang"];
export const MILESTONES: readonly Milestone[] = [
  { id: "frost", type: "boss", goal: 1 },
  { id: "flamer", type: "kills", minWave: 7, goal: 250 },
  { id: "blade", type: "achievement", minWave: 8, achievement: "flawless_wave" },
  { id: "laser", type: "clear", goal: 9 },
  { id: "missile", type: "boss", goal: 2 },
  { id: "sniper", type: "achievement", minWave: 13, achievement: "armor_break" },
  { id: "plasma", type: "kills", minWave: 14, goal: 900 },
  { id: "shockwave", type: "boss", goal: 3 },
  { id: "poison", type: "boss", goal: 4 },
  { id: "kestrel", type: "boss", goal: 1 },
  { id: "harrier", type: "boss", goal: 2 },
  { id: "kite", type: "boss", goal: 3 },
  { id: "swift", type: "clear", goal: 11 },
  { id: "sawwing", type: "clear", goal: 14 },
  { id: "maul", type: "clear", goal: 18 },
];

export const KILL_MILESTONES = new Set(MILESTONES.flatMap((m) => m.type === "kills" ? [m.goal] : []));

/** 只决定哪些图纸可以研发。重复击破首领仍给点数，但不会越过章节门槛。 */
export function weaponProgress({ stats, achievements }: Progress) {
  const best = Math.max(stats.bestWave, stats.endlessBest, stats.wins ? CAMPAIGN : 0);
  return MILESTONES.map((m) => {
    const id = m.id;
    if (m.minWave && best < m.minWave) {
      const extra = m.type === "achievement" ? achievementById(m.achievement)!.name : m.type === "kills" ? `累计击杀 ${m.goal} 只` : "";
      return { id, label: `通过第 ${m.minWave} 波`, hint: "同时满足 · " + extra, value: best, goal: m.minWave };
    }
    if (m.type === "achievement") {
      const a = achievementById(m.achievement)!;
      const flag = achievements[m.achievement];
      return { id, label: "成就 · " + a.name, hint: a.desc, value: flag?.unlocked ? a.goal : flag?.progress || 0, goal: a.goal };
    }
    const goal = m.goal;
    if (m.type === "kills") return { id, label: "累计击杀", value: stats.kills, goal };
    if (m.type === "boss") return { id, label: "击败第 " + goal + " 章首领", value: Math.floor(best / WAVES_PER_CH), goal };
    return { id, label: "通过第 " + goal + " 波", value: best, goal };
  });
}

export function eligibleWeapons(save: Progress): WeaponId[] {
  return weaponProgress(save).filter(row => row.value >= row.goal).map(row => row.id);
}

/** 只保留常规武器的永久研发记录，顺序固定以保证货架随机种子可复现。 */
export function parseUnlockedWeapons(ids: unknown): WeaponId[] {
  if (!Array.isArray(ids)) return [];
  return MILESTONES.map(row => row.id).filter(id => ids.includes(id));
}

export function arsenalFor(save: Pick<SaveData,"unlockedWeapons">): WeaponId[] {
  return [...STARTERS, ...parseUnlockedWeapons(save.unlockedWeapons)];
}

/** 旧断点只补全原来的三件。新赠型号从下次出发加入，已研发并带入本局的仍按原顺序保留。 */
export function restoreArsenal(save: Pick<SaveData,"unlockedWeapons">, snapshot: unknown): WeaponId[] {
  const permanent = arsenalFor(save);
  if (!Array.isArray(snapshot)) return permanent;
  const pool = new Set(ORIGINAL_STARTERS);
  for (const id of snapshot) if (permanent.includes(id)) pool.add(id);
  return [...pool];
}

export function researchWeapon(save: SaveData, id: WeaponId): boolean {
  if (!Number.isSafeInteger(save.weaponPoints) || save.weaponPoints < 1 ||
      save.unlockedWeapons.includes(id) || !eligibleWeapons(save).includes(id)) return false;
  save.weaponPoints--;
  save.unlockedWeapons.push(id);
  return true;
}

/** 角色只自带一把起始主武器，优先选该角色已解锁的型号。 */
export function startingWeapons(preferred: readonly WeaponId[], unlocked: readonly WeaponId[]): WeaponId[] {
  const first = preferred.find(id => unlocked.includes(id)) ?? STARTERS.find(id => unlocked.includes(id));
  return first ? [first] : [];
}

interface Armament {
  weaponId: WeaponId | null;
  weaponLv: number;
  trial?: boolean;
}

/** 商店只出售已解锁的基础型号，同型号按品质分别装配或升阶。上架、重绘、刷新和成交共用同一份校验。 */
export function weaponPool(unlocked: readonly WeaponId[], segs: readonly Armament[]): WeaponId[] {
  return BASE_WEAPON_IDS.filter(id => unlocked.includes(id) && !segs.some(s => s.weaponId === id && s.trial));
}
