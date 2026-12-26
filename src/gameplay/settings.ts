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

export function parseSettings(raw: unknown): GameSettings {
  const s = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    quality: s.quality === "high" || s.quality === "medium" || s.quality === "low" ? s.quality : "auto",
    volume: clamp01(typeof s.volume === "number" ? s.volume : DEFAULT_SETTINGS.volume),
    bgm: s.bgm !== false,
    musicVolume: level(s.musicVolume, DEFAULT_SETTINGS.musicVolume),
    effectsVolume: level(s.effectsVolume, DEFAULT_SETTINGS.effectsVolume),
    voiceVolume: level(s.voiceVolume, DEFAULT_SETTINGS.voiceVolume),
    radioOn: s.radioOn !== false,
    radioCaptions: s.radioCaptions !== false,
    radioLanguage: s.radioLanguage === "en" || s.radioLanguage === "ja" ? s.radioLanguage : "zh",
    radioDensity: s.radioDensity === "alerts" || s.radioDensity === "live" ? s.radioDensity : "standard",
    shake: asShake(s.shake),
    hitstop: s.hitstop !== false,
    dmgNumbers: s.dmgNumbers !== false,
    turnFeel: s.turnFeel === "agile" ? "agile" : "standard",
    reduceMotion: s.reduceMotion === true,
    touchAutoAttack: s.touchAutoAttack !== false,
  };
}

export function loadSettings(storage: StorageLike = localStorage): GameSettings {
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return parseSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function persistSettings(settings: GameSettings, storage: StorageLike = localStorage): void {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(parseSettings(settings)));
  } catch {
    /* ignore quota */
  }
}
