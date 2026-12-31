import { SEG, weaponMaxHp } from "../config/segments";
import { EVOS, ingredients } from "../config/weapons";
import type { Game } from "../engine/Game";
import { MAX_TRAIT_POINTS } from "./traitStation";

// 仅机库直入第 21 波使用。沿用角色主武器、已研发型号和玩家自己的挂架上限。
// 这是本局借用的编组，不调用合体领奖逻辑，不写入图鉴或研发记录。
export function prepareEndlessKit(g: Game): void {
  const r = g.run!;
  const known = g.unlockedWeapons();
  const main = r.segs.find(s => s.weaponId);
  if (!main) return;
  const level = 8;
  const hp = weaponMaxHp(level) + (main.bodyDefense?.hp ?? 0);
  Object.assign(main, {weaponLv:level, hp, maxHp:hp});
  while (r.segs.length <= Math.min(8, g.bodySlots())) {
    if (!g.addNormal()) break;
  }
  const loans = EVOS.filter(ev => (ev.to === "stormgun" || g.save.data.evos[ev.to])
    && ingredients(ev).every(id => known.includes(id))).slice(0, 2);
  for (const ev of loans) {
    if (g.armoryFull()) break;
    const mount = g.obtainMount();
    if (!mount) break;
    const life = SEG.ultimate.hp + (mount.bodyDefense?.hp ?? 0);
    Object.assign(mount, {kind:"ultimate", weaponId:ev.to, weaponLv:1, fusionPoints:3,
      maxHp:life, hp:life, armor:SEG.ultimate.armor, radius:SEG.ultimate.radius, cd:0.3});
  }
  for (const id of known) {
    if (g.armoryUsed() >= 5 || g.armoryFull() || !g.canMountBody()) break;
    if (id !== main.weaponId) g.giveWeapon(id, level);
  }
  r.level = 40;
  r.perks.allDamage = 90;
  r.perks.allRate = 45;
  r.traitPoints = (r.traitBonus ?? 0) + MAX_TRAIT_POINTS;
  r.traitSeed = r.openingDraft;
  delete r.openingDraft;
  g.checkEvolve();
  g.syncBody();
}
