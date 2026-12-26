import { gradeLabel, rollGun, sameGun } from "../gameplay/armament";
import { WEAPONS, type WeaponId } from "../config/weapons";
import { STARTERS, weaponPool } from "../gameplay/arsenal";
import { applyReward } from "../gameplay/rewards";
import { rollLevelDraft, type DraftSeg, type Tier, type LevelDraftCard } from "../gameplay/weaponMods";
import type { Game, Run } from "./Game";

/** 自动拾取不能像商店主动购买那样拆掉重甲。 */
export function hasFreeMount(g: Game): boolean {
  const r = g.run;
  return !!r && g.canMountBody() && r.segs.some(s => s.kind === "normal");
}

type CrateReward = { k: "new"; id: WeaponId } | { k: "copy"; id:number } | { k:"gold"; amount:number } | LevelDraftCard | { k: "global"; damage: number };

/** 在拾取时检查空位和已有型号，连续开箱也只会拿到本局开场已解锁的武器。 */
export function rollWeaponCrate(r: Pick<Run, "arsenal" | "perks"> & { wave?:number; segs: DraftSeg[] }, free: boolean, luck: number, rng: () => number, firstTier?: Tier): CrateReward {
  const pool = weaponPool(r.arsenal ?? STARTERS, r.segs);
  if (free) {
    const missing = pool.filter(id => !r.segs.some(s => s.weaponId === id));
    if (missing.length) return { k: "new", id: missing[Math.floor(rng() * missing.length)] };
  }
  const segs = r.segs.filter(s => !s.trial && s.weaponId && pool.includes(s.weaponId));
  const [card] = rollLevelDraft({ n: 1, firstTier, wave:r.wave, segs, luck, runLuck: r.perks.luck, rng });
  if (card) return card;
  const copies = segs.filter(s => (s.grade??0) < 3);
  if (copies.length) return { k:"copy", id:copies[Math.floor(rng()*copies.length)].id };
  if (segs.length) return { k:"gold", amount:8 };
  // 已经只剩超级武器时，按一张普通全体火力卡结算，不写入单件属性。
  return { k: "global", damage: 6 };
}

function equipCrateGun(g: Game, card: ReturnType<typeof rollGun>) {
  if (!g.acquireCard(card)) return;
  g.syncBody();
  g.showBanner("武器箱 · "+gradeLabel(sameGun(g.run!.segs,card)!)+" "+WEAPONS[card.id].name);
}

export function collectWeaponCrate(g: Game): void {
  const r = g.run;
  if (!r || g.range) return;
  const free = !g.armoryFull() && hasFreeMount(g);
  const luck = g.save.meta("luck");
  r.shopUndo = null;
  g.audio.weaponCrate();
  // 空节以补全配方为主，也有机会拿到同型异品质。满装时绝不拆装备或增生一节。
  // 同型同品质冲突转为新型号或强化时，沿用本箱品质，不再多抽一次。
  let firstTier: Tier | undefined;
  if (free && g.lootRng() >= .8) {
    const pool = weaponPool(r.arsenal ?? STARTERS, r.segs).filter(id => r.segs.some(s => s.weaponId === id));
    if (pool.length) {
      const id = pool[Math.floor(g.lootRng()*pool.length)];
      const card = rollGun(id,r.segs,luck,r.perks.luck??0,g.lootRng,undefined,undefined,r.wave);
      firstTier = card.grade;
      if (!sameGun(r.segs,card)) {
        equipCrateGun(g,card);
        return;
      }
    }
  }
  const reward = rollWeaponCrate(r,free,luck,g.lootRng,firstTier);
  if (reward.k === "new") {
    equipCrateGun(g,rollGun(reward.id,r.segs,luck,r.perks.luck??0,g.lootRng,undefined,firstTier,r.wave));
  } else if (reward.k === "gold") {
    r.gold += reward.amount;
    r.goldEarned += reward.amount;
    g.showBanner(`武器箱 · 已满级 · +${reward.amount} 金币`);
  } else if (reward.k === "copy") {
    const gun = r.segs.find(s=>s.id===reward.id)!;
    const grade = gun.grade;
    g.addWeaponCopy(gun);
    if (gun.grade === grade) g.showBanner(`武器箱 · ${WEAPONS[gun.weaponId!].name} 已满级 · ${gradeLabel(gun)}`);
    const ready = g.checkEvolve();
    if (ready.length) g.assembly.offer(g,ready);
  } else if (reward.k === "global") {
    r.perks.allDamage = (r.perks.allDamage || 0) + reward.damage;
    g.showBanner(`武器箱 · 全体伤害 +${reward.damage}%`);
  } else if (reward.k === "wup" && applyReward(r, reward)) {
    const weapon=r.segs.find(s=>String(s.id)===reward.id)!;
    const bonus = reward.stat === "variant" || reward.stat === "special" ? reward.name : reward.desc;
    g.showBanner(`${WEAPONS[reward.weaponId].name} Lv.${weapon.weaponLv} · ${bonus}`);
    g.addWeaponCopy(weapon);
    const ready = g.checkEvolve();
    if (ready.length) g.assembly.offer(g, ready);
  }
}
