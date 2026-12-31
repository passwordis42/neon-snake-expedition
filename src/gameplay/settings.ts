import { DEFAULT_SETTINGS, SETTINGS_KEY, type GameSettings, type ShakeLevel } from "../config/r5";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.volume;
  return Math.max(0, Math.min(1, n));
}

function level(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? clamp01(value) : fallback;
}

function asShake(v: unknown): ShakeLevel {
  return v === "gentle" || v === "off" || v === "standard" ? v : "standard";
}

export function parseSettings(raw: unknown, feedback = DEFAULT_SETTINGS.hitFeedback): GameSettings {
  const s = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    quality: s.quality === "high" || s.quality === "medium" || s.quality === "low" ? s.quality : "auto",
    volume: clamp01(typeof s.volume === "number" ? s.volume : DEFAULT_SETTINGS.volume),
    bgm: s.bgm !== false,
    musicVolume: level(s.musicVolume, DEFAULT_SETTINGS.musicVolume),
    effectsVolume: level(s.effectsVolume, DEFAULT_SETTINGS.effectsVolume),
    battleText: s.battleText !== false,
    shake: asShake(s.shake),
    hitstop: s.hitstop !== false,
    dmgNumbers: s.dmgNumbers !== false,
    hitFeedback: s.hitFeedback === "fx" || s.hitFeedback === "numbers" ? s.hitFeedback : feedback,
    enemyOutline: s.enemyOutline !== false,
    translucentWeapons: s.translucentWeapons !== false,
    turnFeel: s.turnFeel === "agile" ? "agile" : "standard",
    reduceMotion: s.reduceMotion === true,
    touchAutoAttack: s.touchAutoAttack !== false,
  };
}

export function loadSettings(storage: StorageLike = localStorage, feedback = DEFAULT_SETTINGS.hitFeedback): GameSettings {
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return parseSettings(null, feedback);
    const saved = JSON.parse(raw);
    const settings = parseSettings(saved, feedback);
    // v9.38 会把两个默认关闭项一并写入。迁移一次，之后保留玩家各自的开关。
    if (!saved?.visibilityVersion) {
      settings.enemyOutline = DEFAULT_SETTINGS.enemyOutline;
      settings.translucentWeapons = DEFAULT_SETTINGS.translucentWeapons;
      persistSettings(settings, storage);
    }
    return settings;
  } catch {
    return parseSettings(null, feedback);
  }
}

export function persistSettings(settings: GameSettings, storage: StorageLike = localStorage): void {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify({ ...parseSettings(settings), visibilityVersion: 1 }));
  } catch {
    /* ignore quota */
  }
}
