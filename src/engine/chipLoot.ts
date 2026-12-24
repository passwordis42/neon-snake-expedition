import { CHIPS } from "../config/chips";
import { RARITY } from "../config/perks";
import { CHIP_HINT, chipIcon } from "../ui/chipIcons";
import { chooseDrop, type ChipDrop } from "../gameplay/chipKit";
import type { Enemy, Game } from "./Game";

export function dropChip(g: Game, enemy: Enemy): void {
  if (!g.run || enemy.clone || enemy.noLoot || enemy.splitChild || enemy.part) return;
  if (!enemy.boss && g.lootRng() >= (enemy.elite ? 0.01 : 0.001) * g.dailyMods().chipDropMul) return;
  const pending = g.pickups.flatMap(p => p.chip ? [p.chip.id] : []);
  const chip = chooseDrop(g.run, pending, !!enemy.boss, () => g.lootRng());
  g.pickups.push({ x: enemy.x, y: enemy.y, kind: "relic", v: 1, chip });
}

export function collectChip(g: Game, { id, grade }: ChipDrop): void {
  const r = g.run!;
  const bag = r.chipBag ??= {};
  const duplicate = (bag[id] ?? -1) >= grade;
  if (!duplicate) {
    bag[id] = grade;
    r.chipFinds = [id, ...(r.chipFinds || []).filter(i => i !== id)];
  }
  const d = g.save.data;
  if ((d.chipVault[id] ?? -1) < grade) {
    d.chipVault[id] = grade;
    d.chipsOwned[id] = true;
    d.chipUnread = [id, ...d.chipUnread.filter(i => i !== id)];
    g.save.persist();
  }
  g.audio.chip();
  const quality = RARITY[grade];
  const text = `${quality.name} · ${CHIPS[id].name}`;
  const note = duplicate ? "已保留最高品质" : r.bagUnlocked ? "已入包 · 回站装配" : "已暂存 · 回机库解锁背包";
  if (g.achToast) g.showBanner(text + " · " + note);
  else {
    const html = `${chipIcon(id,32)}<span><b style="color:${quality.color}">${text}</b><br>${CHIP_HINT[id]}<br>${note}</span>`;
    g.achToast = { text, html, t: 3.2 };
  }
}

/** 最后一只首领阵亡后可能直接转场，先回收未拾取的首领掉落。 */
export function recoverBossChips(g: Game): void {
  for (let i = g.pickups.length - 1; i >= 0; i--) {
    const chip = g.pickups[i].chip;
    if (chip?.boss) {
      g.pickups.splice(i, 1);
      collectChip(g, chip);
    }
  }
}
