import { WEAPONS, type WeaponId } from "../config/weapons";
import { STARTERS, weaponPool } from "../gameplay/arsenal";
import { applyReward } from "../gameplay/rewards";
import { rollLevelDraft, type DraftSeg, type LevelDraftCard } from "../gameplay/weaponMods";
import type { Game, Run } from "./Game";

/** 自动拾取不能像商店主动购买那样拆掉重甲。 */
export function hasFreeMount(g: Game): boolean {
  const r = g.run;
  return !!r && g.canMountBody() && (r.segs.length - 1 < g.bodySlots() || r.segs.some(s => s.kind === "normal"));
}

type CrateReward = { k: "new"; id: WeaponId } | LevelDraftCard | { k: "global"; damage: number };

/** 在拾取时检查空位和已有型号，连续开箱也只会拿到本局开场已解锁的武器。 */
export function rollWeaponCrate(r: Pick<Run, "arsenal" | "perks"> & { segs: DraftSeg[] }, free: boolean, luck: number, rng: () => number): CrateReward {
  const pool = weaponPool(r.arsenal ?? STARTERS, r.segs);
  if (free) {
    const missing = pool.filter(id => !r.segs.some(s => s.weaponId === id));
    if (missing.length) return { k: "new", id: missing[Math.floor(rng() * missing.length)] };
  }
  const segs = r.segs.filter(s => s.weaponId && pool.includes(s.weaponId));
  const [card] = rollLevelDraft({ n: 1, segs, luck, runLuck: r.perks.luck, rng });
  // 已经只剩超级武器时，按一张普通全体火力卡结算，不写入单件属性。
  return card ?? { k: "global", damage: 6 };
}

export function collectWeaponCrate(g: Game): void {
  const r = g.run;
  if (!r || g.range) return;
  const reward = rollWeaponCrate(r, !g.armoryFull() && hasFreeMount(g), g.save.meta("luck"), g.lootRng);
  r.shopUndo = null;
  g.audio.weaponCrate();
  if (reward.k === "new") {
    if (g.giveWeapon(reward.id, 1)) g.syncBody();
  } else if (reward.k === "global") {
    r.perks.allDamage = (r.perks.allDamage || 0) + reward.damage;
    g.showBanner(`武器箱 · 全体伤害 +${reward.damage}%`);
  } else if (applyReward(r, reward)) {
    const bonus = reward.stat === "variant" || reward.stat === "special" ? reward.name : reward.desc;
    g.showBanner(`${WEAPONS[reward.weaponId].name} Lv.${reward.lv + 1} · ${bonus}`);
    const ready = g.checkEvolve();
    if (ready.length) g.assembly.offer(g, ready);
  }
}
