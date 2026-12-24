/** R8：升级去重、连击状态机、部位破甲易伤与章节首刷经济 */

import { PERKS } from "../config/perks";
import { WEAPONS, type WeaponId } from "../config/weapons";
import { STARTERS, weaponPool } from "./arsenal";
import { CHAPTER_FIRST_SHOP_WAVES, COMBO, PART_BREAK, SHOP_REROLL } from "../config/r8";
import { DRAFT, PACTS, PACT_IDS, type PactId } from "../config/threat";
import { heatMods } from "./r4";

export type DraftKind = "wup" | "wnew" | "perk" | "pact";

export interface DraftSeg {
  id: number;
  weaponId: WeaponId | null;
  weaponLv: number;
  evo?: boolean;
  trial?: boolean;
}

export interface LevelDraftCard {
  k: DraftKind;
  id?: string;
  weaponId?: WeaponId;
  name: string;
  desc: string;
  key: string;
}

export interface ComboState {
  n: number;
  t: number;
  max: number;
}

export type HighlightKind = "ram" | "dodge" | "part" | "clear";

export const HIGHLIGHT_COPY: Record<HighlightKind, string> = {
  ram: "连环冲撞",
  dodge: "完美闪避",
  part: "部位破甲",
  clear: "极速清场",
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function draftKey(card: Pick<LevelDraftCard, "k" | "id" | "weaponId">): string {
  if (card.k === "perk" || card.k === "pact") return `${card.k}:${card.id}`;
  if (card.k === "wnew") return `weapon:${card.id}`;
  return `weapon:${card.weaponId || card.id}`;
}

export function uniqueDraftIds(cards: { key?: string; id?: string; k?: string; weaponId?: string }[]): boolean {
  const ids = cards.map((c) => c.key || draftKey({ k: (c.k || "perk") as DraftKind, id: c.id, weaponId: c.weaponId as WeaponId | undefined }));
  return new Set(ids).size === ids.length;
}

function pickIndex(len: number, rng: () => number): number {
  return Math.floor(rng() * len);
}

function takeRandom<T>(pool: T[], rng: () => number): T | undefined {
  if (!pool.length) return undefined;
  const i = pickIndex(pool.length, rng);
  return pool.splice(i, 1)[0];
}

function takeWeightedPerk(pool: string[], rng: () => number): string | undefined {
  let r = rng() * pool.reduce((a, id) => a + DRAFT.rarity[PERKS[id].r], 0);
  for (let i = 0; i < pool.length; i++) {
    r -= DRAFT.rarity[PERKS[pool[i]].r];
    if (r <= 0) return pool.splice(i, 1)[0];
  }
  return pool.pop();
}

export function rollPact(owned: readonly PactId[], level: number, dry: number, rng: () => number): PactId | null {
  const pool = PACT_IDS.filter((id) => !owned.includes(id));
  if (!pool.length || level < DRAFT.pactFrom) return null;
  if (dry < DRAFT.pactPity && rng() >= DRAFT.pactChance) return null;
  return pool[pickIndex(pool.length, rng)];
}

export function rollLevelDraft(input: {
  n: number;
  segs: DraftSeg[];
  unlocked?: readonly WeaponId[];
  perks?: Record<string, number>;
  rng?: () => number;
  /** 本轮固定占用最后一格的契约 */
  pact?: PactId | null;
  /** 武器位已满：不再出新武器，改为多给一张升级 */
  slotsFull?: boolean;
}): LevelDraftCard[] {
  const rng = input.rng || Math.random;
  const n = Math.max(1, input.n) - (input.pact ? 1 : 0);
  const out: LevelDraftCard[] = [];
  const used = new Set<string>();

  const push = (card: LevelDraftCard) => {
    if (used.has(card.key) || out.length >= n) return false;
    used.add(card.key);
    out.push(card);
    return true;
  };

  const pool = weaponPool(input.unlocked ?? STARTERS, input.segs);
  const weapons = input.segs.filter((s) => s.weaponId && !s.evo && pool.includes(s.weaponId));
  const upgrades = input.slotsFull ? 2 : 1;
  for (let i = 0; i < upgrades && weapons.length; i++) {
    const seg = takeRandom(weapons, rng)!;
    const wid = seg.weaponId!;
    push({
      k: "wup",
      id: String(seg.id),
      weaponId: wid,
      name: WEAPONS[wid].name,
      desc: `Lv${seg.weaponLv} → Lv${seg.weaponLv + 1}，伤害 +28%，冷却 -6%`,
      key: `weapon:${wid}`,
    });
  }

  const newWeapons = input.slotsFull ? [] : pool.filter((id) => !input.segs.some((s) => s.weaponId === id));
  const perkPool = Object.keys(PERKS).filter((id) => {
    const max = PERKS[id].max;
    if (max != null && (input.perks?.[id] || 0) >= max) return false;
    return !used.has(`perk:${id}`);
  });

  while (out.length < n && (newWeapons.length || perkPool.length)) {
    const wantWeapon = newWeapons.length > 0 && (perkPool.length === 0 || rng() < 0.45);
    if (wantWeapon) {
      const id = takeRandom(newWeapons, rng);
      if (!id) continue;
      push({ k: "wnew", id, weaponId: id, name: WEAPONS[id].name, desc: WEAPONS[id].desc, key: `weapon:${id}` });
    } else {
      const id = takeWeightedPerk(perkPool, rng);
      if (!id) continue;
      push({ k: "perk", id, name: PERKS[id].name, desc: PERKS[id].desc, key: `perk:${id}` });
    }
  }

  while (out.length < n && newWeapons.length) {
    const id = takeRandom(newWeapons, rng)!;
    push({ k: "wnew", id, weaponId: id, name: WEAPONS[id].name, desc: WEAPONS[id].desc, key: `weapon:${id}` });
  }
  while (out.length < n && perkPool.length) {
    const id = takeRandom(perkPool, rng)!;
    push({ k: "perk", id, name: PERKS[id].name, desc: PERKS[id].desc, key: `perk:${id}` });
  }

  const picked = out.slice(0, n);
  if (input.pact) {
    const p = PACTS[input.pact];
    picked.push({ k: "pact", id: input.pact, name: p.name, desc: `${p.gain}；${p.cost}`, key: `pact:${input.pact}` });
  }
  return picked;
}

export function createComboState(): ComboState {
  return { n: 0, t: 0, max: 0 };
}

export function tickCombo(state: ComboState, dt: number): ComboState {
  const t = Math.max(0, state.t - dt);
  if (t <= 0) return { n: 0, t: 0, max: state.max };
  return { ...state, t };
}

export function bumpCombo(state: ComboState, add = 1): ComboState {
  const n = state.n + add;
  return { n, t: COMBO.window, max: Math.max(state.max, n) };
}

export function comboMagnetMul(n: number): number {
  return n >= COMBO.magnetAt ? COMBO.magnetMul : 1;
}

export function comboGoldMul(n: number): number {
  if (n >= COMBO.goldAt50) return COMBO.goldMul50;
  if (n >= COMBO.goldAt25) return COMBO.goldMul25;
  if (n >= COMBO.goldAt10) return COMBO.goldMul10;
  return 1;
}

export function comboTier(n: number): "cyan" | "gold" | "rose" {
  if (n >= 16) return "rose";
  if (n >= 8) return "gold";
  return "cyan";
}

export function bossPartVulnMul(broken: boolean): number {
  return broken ? PART_BREAK.vulnMul : 1;
}

export function isChapterFirstShop(wave: number): boolean {
  return (CHAPTER_FIRST_SHOP_WAVES as readonly number[]).includes(wave);
}

export function grantChapterFreeRefresh(wave: number, current: number, grantedWave: number): { free: number; grantedWave: number } {
  if (!isChapterFirstShop(wave) || grantedWave === wave) return { free: current, grantedWave };
  return { free: Math.max(current, 1), grantedWave: wave };
}

export function shopRerollCost(heat: number, paidCount: number): number {
  return Math.round((SHOP_REROLL.base + SHOP_REROLL.step * Math.max(0, paidCount)) * heatMods(heat).shopCost);
}

export function shopRerollLabel(free: number, blackMarket: boolean, cost: number): string {
  if (free > 0) return `免费刷新 (${free})`;
  if (blackMarket) return "免费刷新";
  return `刷新商店 ${cost}`;
}

export function partBrokenLabel(broken: boolean): string {
  return broken ? "已破甲" : "完整";
}

export function highlightPitch(kind: HighlightKind, combo: number): number {
  const base = kind === "part" ? 420 : kind === "ram" ? 520 : kind === "dodge" ? 640 : 480;
  return base + Math.min(12, combo) * 18;
}
