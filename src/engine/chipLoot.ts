import { CHIPS } from "../config/chips";
import { RARITY } from "../config/perks";
import { CHIP_HINT, chipIcon } from "../ui/chipIcons";
import { chooseDrop, type ChipDrop } from "../gameplay/chipKit";
import type { Enemy, Game } from "./Game";
import { waveReceipt, type BossSeat } from "../save/rewards";

/** 波初续玩会重建敌人和 uid。首领奖励用场景、单双子席位定位，未拾取时沿用原掉落。 */
export function dropChip(g: Game, enemy: Enemy): boolean {
  if (!g.run || enemy.clone || enemy.noLoot || enemy.splitChild || enemy.part) return true;
  if (!enemy.boss && g.lootRng() >= (enemy.elite ? 0.01 : 0.001) * g.dailyMods().chipDropMul) return true;
  const receipt = enemy.boss ? waveReceipt(g.save.data, g.run) : undefined;
  const seat: BossSeat = `${g.pocket?.source ?? "field"}${enemy.twinBoss ? 1 : 0}`;
  const previous = receipt?.bosses[seat];
  if (previous?.collected) return false;
  const pending = g.pickups.flatMap(p => p.chip ? [p.chip.id] : []);
  const chip = previous?.chip ?? chooseDrop(g.run, pending, !!enemy.boss, () => g.lootRng());
  if (receipt) receipt.bosses[seat] = { chip };
  g.pickups.push({ x: enemy.x, y: enemy.y, kind: "relic", v: 1, chip: receipt ? { ...chip, seat } : chip });
  return !previous;
}

export function collectChip(g: Game, { id, grade, seat }: ChipDrop & { seat?: BossSeat }): void {
  const r = g.run!;
  const claim = seat ? waveReceipt(g.save.data, r)?.bosses[seat] : undefined;
  if (claim?.collected) return;
  if (claim) claim.collected = true;
  const bag = r.chipBag ??= {};
  const duplicate = (bag[id] ?? -1) >= grade;
  const mounted = r.chips.includes(id);
  if (!duplicate) {
    if (mounted) (r.chipInUse ??= {})[id] ??= bag[id] ?? 0;
    bag[id] = grade;
    r.chipFinds = [id, ...(r.chipFinds || []).filter(i => i !== id)];
  }
  const d = g.save.data;
  const improved = (d.chipVault[id] ?? -1) < grade;
  if (improved) {
    d.chipVault[id] = grade;
    d.chipsOwned[id] = true;
    d.chipUnread = [id, ...d.chipUnread.filter(i => i !== id)];
  }
  if (improved || claim) g.save.persist();
  g.audio.chip();
  const quality = RARITY[grade];
  const text = `${quality.name} · ${CHIPS[id].name}`;
  const note = duplicate ? "已保留最高品质" : mounted ? "已升品 · 回维修与芯片确认" : r.bagUnlocked ? "已入包 · 回站装配" : "已暂存 · 回机库解锁背包";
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
