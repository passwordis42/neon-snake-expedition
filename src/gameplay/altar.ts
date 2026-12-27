import { PERKS } from "../config/perks";
import { CRUISE_CAP, cruiseBonus } from "./survival";
import { cardOdds, tierOf } from "./weaponMods";

export const ALTAR = { radius: 34, life: 30, blessing: .5, restore: .25, foes: 3 } as const;
export type AltarResult = {
  kind: "blessing" | "restore" | "curse";
  title: string;
  detail: string;
  start: number;
};

// 旧词条中这三项在当前战斗引擎没有对应效果，不能占用一次祝福。
const inactive = new Set(["blast", "fasthand", "toxic"]);
export function altarPerk(perks: Record<string, number>, slotFree: boolean, luck: number, wave: number, rng: () => number) {
  const ids = Object.keys(PERKS).filter(id => !inactive.has(id) && (perks[id] || 0) < (PERKS[id].max ?? Infinity)
    && (id !== "slot" || slotFree) && (id !== "agile" || cruiseBonus(perks) < CRUISE_CAP));
  // 先抽品质，再抽对应词条。该档已满时保留普通祝福兜底。
  const tier = tierOf(rng(), cardOdds(luck, false, perks.luck, wave));
  const candidates = ids.filter(id => PERKS[id].r === tier);
  const pool = candidates.length ? candidates : ids.filter(id => PERKS[id].r === 0 && id !== "agile");
  return pool.length ? pool[Math.floor(rng() * pool.length)] : undefined;
}

export function blessingText(id: string, perks: Record<string, number>) {
  const perk = PERKS[id];
  const duration = id === "slot" ? "即时" : id === "phoenix" ? "本局一次" : "本局有效";
  const detail = id === "agile" ? `巡航移速 +${Math.min(3, CRUISE_CAP - cruiseBonus(perks))}%` : perk.desc;
  return { title: `祭坛祝福 · ${perk.name}`, detail: `${duration} · ${detail}` };
}
