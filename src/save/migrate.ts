import { parseArchive, type ArchiveState } from "../gameplay/archive";
import { parseReceipts, type Receipts } from "./rewards";
import type { WeaponId } from "../config/weapons";
import { eligibleWeapons, parseUnlockedWeapons } from "../gameplay/arsenal";
import { CHIP_IDS, minChipGrade, type ChipId } from "../config/chips";
import { setStack, validStack, type ChipStacks } from "../gameplay/chipFusion";
import { socketsAt, type ChipBag, type Grade } from "../gameplay/chipKit";
import { SUPPORT_IDS, type SupportId } from "../gameplay/support";
import type { TailId } from "../gameplay/tail";
import { parseTailResearch } from "../gameplay/tailResearch";
import { META } from "../config/meta";
import type { SnakeId } from "../config/snakes";
import { defaultAchievements, parseAchievements, type AchievementMap } from "../gameplay/achievements";
import { defaultDailySave, parseDailySave, type DailySave } from "../gameplay/r10";
import { parseProtocolId } from "../gameplay/r12";
import type { ProtocolId } from "../config/r12";
import type { RankGrade } from "../config/r6";

export const SAVE_KEY_V2 = "neonSnakeArmed_v2";
export const SAVE_KEY_V3 = "neonSnakeArmed_v3";

export interface SaveStats {
  runs: number;
  wins: number;
  bestWave: number;
  bosses: number;
  kills: number;
  endless: number;
  endlessBest: number;
  bestDps: number;
  bestEffectiveDps?: number;
  bestHeatClear: number;
}

export interface SaveData {
  version: 3;
  receipts?: Receipts;
  souls: number;
  meta: Record<string, number>;
  chars: Record<string, boolean>;
  char: SnakeId;
  sound: boolean;
  stats: SaveStats;
  evos: Record<string, boolean>;
  weaponPoints: number;
  unlockedWeapons: WeaponId[];
  heat: number;
  heatMax: number;
  heatTest: boolean;
  achievements: AchievementMap;
  evoPoints: number;
  chipsOwned: Record<string, boolean>;
  chipVault: ChipBag;
  chipStacks: ChipStacks;
  chipLoadout: ChipId[];
  chipUnread: ChipId[];
  supportLevels: Partial<Record<SupportId, number>>;
  tailResearch: TailId[];
  equippedTail: TailId;
  eventsDone: number;
  partsBroken: number;
  gloryHeat10: boolean;
  gloryEndless: boolean;
  bestRank: RankGrade | "";
  ramEver: boolean;
  guideDone: boolean;
  dispatchRead?: string[];
  archive?: ArchiveState;
  daily: DailySave;
  selectedProtocol: ProtocolId;
  migratedFrom?: "v2";
}

export const DEFAULT_STATS: SaveStats = {
  runs: 0,
  wins: 0,
  bestWave: 0,
  bosses: 0,
  kills: 0,
  endless: 0,
  endlessBest: 0,
  bestDps: 0,
  bestHeatClear: 0,
};

export function defaultSave(): SaveData {
  return {
    version: 3,
    souls: 0,
    meta: {},
    chars: { neon: true },
    char: "neon",
    sound: true,
    stats: { ...DEFAULT_STATS },
    evos: {},
    weaponPoints: 0,
    unlockedWeapons: [],
    heat: 0,
    heatMax: 0,
    heatTest: false,
    achievements: defaultAchievements(),
    evoPoints: 0,
    chipsOwned: {},
    chipVault: {},
    chipStacks: {},
    chipLoadout: [],
    chipUnread: [],
    supportLevels: {},
    tailResearch: [],
    equippedTail: "blade",
    eventsDone: 0,
    partsBroken: 0,
    gloryHeat10: false,
    gloryEndless: false,
    bestRank: "",
    ramEver: false,
    guideDone: false,
    daily: defaultDailySave(),
    selectedProtocol: "standard",
  };
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

function num(v: unknown, d = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : d;
}

function nonNeg(v: unknown, d = 0): number {
  return Math.max(0, num(v, d));
}

function safeStats(raw: unknown, fallback = DEFAULT_STATS): SaveStats {
  const statsRaw = asRecord(raw);
  return {
    runs: nonNeg(statsRaw.runs, fallback.runs),
    wins: nonNeg(statsRaw.wins, fallback.wins),
    bestWave: nonNeg(statsRaw.bestWave, fallback.bestWave),
    bosses: nonNeg(statsRaw.bosses, fallback.bosses),
    kills: nonNeg(statsRaw.kills, fallback.kills),
    endless: nonNeg(statsRaw.endless, fallback.endless),
    endlessBest: nonNeg(statsRaw.endlessBest, fallback.endlessBest),
    bestDps: nonNeg(statsRaw.bestDps, fallback.bestDps),
    bestEffectiveDps: nonNeg(statsRaw.bestEffectiveDps, 0),
    bestHeatClear: nonNeg(statsRaw.bestHeatClear, fallback.bestHeatClear),
  };
}

export function migrateV2(raw: unknown): SaveData {
  const s = asRecord(raw);
  const statsRaw = asRecord(s.stats);
  const metaRaw = asRecord(s.meta);
  const charsRaw = asRecord(s.chars);
  const evosRaw = asRecord(s.evos);
  const meta: Record<string, number> = {};
  for (const { id, max } of META) meta[id] = Math.min(max, Math.floor(nonNeg(metaRaw[id])));
  if (!meta.bag) meta.sockets = 0;
  const chars: Record<string, boolean> = { neon: true };
  for (const id of ["neon", "ember", "volt", "frost", "midas"]) {
    if (charsRaw[id]) chars[id] = true;
  }
  const char = (["neon", "ember", "volt", "frost", "midas"] as SnakeId[]).includes(s.char as SnakeId)
    ? (s.char as SnakeId)
    : "neon";
  const evos: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(evosRaw)) if (v) evos[k] = true;
  const stats = safeStats(statsRaw);
  const achievements = defaultAchievements();
  return {
    version: 3,
    souls: Math.max(0, Math.floor(num(s.souls, 0))),
    meta,
    chars,
    char: chars[char] ? char : "neon",
    sound: s.sound !== false,
    stats,
    evos,
    weaponPoints: 0,
    unlockedWeapons: eligibleWeapons({ stats, achievements }),
    heat: 0,
    heatMax: 0,
    heatTest: false,
    achievements,
    evoPoints: 0,
    chipsOwned: {},
    chipVault: {},
    chipStacks: {},
    chipLoadout: [],
    chipUnread: [],
    supportLevels: {},
    tailResearch: [],
    equippedTail: "blade",
    eventsDone: 0,
    partsBroken: 0,
    gloryHeat10: false,
    gloryEndless: false,
    bestRank: "",
    ramEver: false,
    guideDone: false,
    daily: defaultDailySave(),
    selectedProtocol: "standard",
    migratedFrom: "v2",
  };
}

export function parseV3(raw: unknown): SaveData {
  const s = asRecord(raw);
  if (s.version !== 3) return migrateV2(raw);
  const base = migrateV2(raw);
  const heat = Math.max(0, Math.min(10, Math.floor(num(s.heat, 0))));
  const heatMax = Math.max(heat, Math.min(10, Math.floor(num(s.heatMax, heat))));
  const statsRaw = asRecord(s.stats);
  const chipsRaw = asRecord(s.chipsOwned);
  const chipsOwned: Record<string, boolean> = {};
  const vaultRaw = asRecord(s.chipVault);
  const chipVault: ChipBag = {};
  const stacks = asRecord(s.chipStacks);
  const chipStacks: ChipStacks = {};
  for (const id of CHIP_IDS) {
    const stack = stacks[id];
    if (validStack(stack)) {
      setStack({chipVault,chipStacks},id,[...stack]);
      if (chipsRaw[id] === true || chipVault[id] !== undefined) chipsOwned[id] = true;
      continue;
    }
    const tier = num(vaultRaw[id], -1);
    if (Number.isInteger(tier) && tier >= minChipGrade(id) && tier <= 3) chipVault[id] = tier as Grade;
    else if (chipsRaw[id] === true && !minChipGrade(id)) chipVault[id] = 0; // 旧版图鉴未保存品质
    if (chipVault[id] !== undefined) chipsOwned[id] = true;
  }
  const validList = (v: unknown): ChipId[] => Array.isArray(v)
    ? [...new Set<ChipId>(v.filter(id => CHIP_IDS.includes(id) && chipVault[id as ChipId] !== undefined))]
    : [];
  const chipLoadout = base.meta.bag ? validList(s.chipLoadout).slice(0, socketsAt(base.meta.sockets)) : [];
  const chipUnread = validList(s.chipUnread).filter(id => !chipLoadout.includes(id));
  const levels = asRecord(s.supportLevels);
  const supportLevels: SaveData["supportLevels"] = {};
  for (const id of SUPPORT_IDS) {
    const lv = Math.floor(nonNeg(levels[id]));
    if (lv > 1) supportLevels[id] = Math.min(5, lv);
  }
  const stats = safeStats(statsRaw, base.stats);
  const achievements = parseAchievements(s.achievements);
  const tailResearch = parseTailResearch(s.tailResearch, stats.bestWave);
  // 旧版按战绩自动开放。只在两个新字段都不存在时继承，空清单表示尚未花点。
  const legacy = !Object.hasOwn(s, "unlockedWeapons") && !Object.hasOwn(s, "weaponPoints");
  return {
    ...base,
    version: 3,
    stats,
    weaponPoints: typeof s.weaponPoints === "number" && Number.isSafeInteger(s.weaponPoints) && s.weaponPoints > 0 ? s.weaponPoints : 0,
    unlockedWeapons: legacy ? eligibleWeapons({ stats, achievements }) : parseUnlockedWeapons(s.unlockedWeapons),
    receipts: parseReceipts(s.receipts),
    heat,
    heatMax,
    heatTest: s.heatTest === true,
    achievements,
    evoPoints: Math.max(0, Math.floor(num(s.evoPoints, 0))),
    chipsOwned,
    chipVault,
    chipStacks,
    chipLoadout,
    chipUnread,
    supportLevels,
    tailResearch,
    equippedTail: tailResearch.find(id => id === s.equippedTail) ?? "blade",
    // 旧工坊未使用的零件按 1:1 折成蛇魂。新存档不再写零件，重复读档不叠加。
    souls: base.souls + Math.floor(nonNeg(s.scrap)),
    eventsDone: Math.max(0, Math.floor(num(s.eventsDone, 0))),
    partsBroken: Math.max(0, Math.floor(num(s.partsBroken, 0))),
    gloryHeat10: s.gloryHeat10 === true,
    gloryEndless: s.gloryEndless === true,
    bestRank: s.bestRank === "S" || s.bestRank === "A" || s.bestRank === "B" ? s.bestRank : "",
    ramEver: s.ramEver === true || achievements.ram_master?.unlocked === true,
    guideDone: s.guideDone === true,
    archive: parseArchive(s.archive),
    dispatchRead: Array.isArray(s.dispatchRead)
      ? [...new Set(s.dispatchRead.filter(id => typeof id === "string" && id.length <= 48))].slice(0, 128)
      : undefined,
    daily: parseDailySave(s.daily),
    selectedProtocol: parseProtocolId(s.selectedProtocol),
    migratedFrom: s.migratedFrom === "v2" ? "v2" : undefined,
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadAndMigrate(storage: StorageLike): SaveData {
  try {
    const v3 = storage.getItem(SAVE_KEY_V3);
    if (v3) {
      const parsed = JSON.parse(v3);
      if (parsed && typeof parsed === "object") return parseV3(parsed);
    }
  } catch {
    /* ignore broken v3 */
  }
  try {
    const v2 = storage.getItem(SAVE_KEY_V2);
    if (v2) {
      const parsed = JSON.parse(v2);
      if (parsed && typeof parsed === "object") {
        const migrated = migrateV2(parsed);
        try {
          storage.setItem(SAVE_KEY_V3, JSON.stringify(migrated));
        } catch {
          /* keep playing even if write fails */
        }
        return migrated;
      }
    }
  } catch {
    /* ignore broken v2 */
  }
  return defaultSave();
}

export function persistSave(storage: StorageLike, data: SaveData): boolean {
  try {
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ ...data, version: 3 }));
    return true;
  } catch {
    return false;
  }
}
