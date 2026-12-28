import { BASE_ATTACK_RATE } from "../config/attackSpeed";
import { BOSSES, isBossWave, waveDuration } from "../config/campaign";
import { ENEMY, enemyPool, scaleHp } from "../config/enemies";
import { APPLE } from "../config/movement";
import { eliteChance } from "../config/r3";
import { encounter } from "../config/encounters";
import { createDirector, deployment } from "./director";
import { TUTORIAL } from "../config/r15";
import { clearReward, coinDropChance, startingGold } from "./economy";
import { heatMods, shopPriceOf } from "./r4";
import { campaignSpawnRate, endlessHpMul, endlessShotMul, endlessSpdMul, scaleDmgR5 } from "./r5";
import { PERF_CAPS, ENDLESS_SCALE } from "../config/r5";
import { BASE_WEAPON_IDS, EVOS, WEAPONS, weaponDps, type WeaponId } from "../config/weapons";

export interface WaveSim {
  wave: number;
  duration: number;
  totalHp: number;
  playerDps: number;
  ttk: number;
  apples: number;
  heal: number;
  expectedLoss: number;
  gold: number;
  boss: boolean;
}

export function dpsSpread(ids: WeaponId[], lv = 1): { min: number; max: number; ratio: number; values: Record<string, number> } {
  const values: Record<string, number> = {};
  for (const id of ids) values[id] = weaponDps(id, lv);
  const nums = Object.values(values);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return { min, max, ratio: max / Math.max(0.001, min), values };
}

export function baseWeaponSpread(): ReturnType<typeof dpsSpread> {
  return dpsSpread(BASE_WEAPON_IDS, 1);
}

export function evoWeaponSpread(): ReturnType<typeof dpsSpread> {
  return dpsSpread(EVOS.map((e) => e.to), 5);
}

function avgEnemyHp(waveIndex: number): number {
  const pool = enemyPool(waveIndex);
  const wsum = pool.reduce((a, [, w]) => a + w, 0) || 1;
  let hp = 0;
  for (const [type, w] of pool) hp += (ENEMY[type]?.hp || 22) * w;
  return (hp / wsum) * scaleHp(waveIndex);
}

export function estimatePlayerDps(waveIndex: number): number {
  const weapons = Math.min(6, 1 + Math.floor(waveIndex / 3));
  const lv = Math.min(5, 1 + Math.floor(waveIndex / 4));
  const roster: WeaponId[] = ["blaster", "tesla", "frost", "missile", "flamer", "sniper"];
  let dps = 8 + waveIndex * 1.4;
  for (let i = 0; i < weapons; i++) dps += weaponDps(roster[i], lv) * 0.72;
  dps += Math.min(12, 2 + Math.floor(waveIndex / 2)) * 3.8 * BASE_ATTACK_RATE;
  if (waveIndex >= 9) dps += weaponDps("stormgun", 5) * 0.42;
  if (waveIndex >= 14) dps += weaponDps("zero", 5) * 0.36;
  if (waveIndex >= 15) dps += 36;
  return dps;
}

/** 常规路线、无经济加成，按拾取六成估算。不含活动、回收和跳过升级。 */
function estimateGold(wave: number, duration: number, boss: boolean, elite: number): number {
  const pool = enemyPool(wave);
  const weight = pool.reduce((sum, [, w]) => sum + w, 0);
  const chance = pool.reduce((sum, [type, w]) => {
    const base = ENEMY[type].gold;
    return sum + w * ((1 - elite) * coinDropChance(base, wave, false) + elite * coinDropChance(base, wave, true));
  }, 0) / weight;
  // 普通波按原节拍近似玩家的清怪速度。实际补员取决于击杀，另计教学群。
  const director = createDirector();
  let count = wave === 0 ? TUTORIAL.ramPack + 2 : 0;
  for (let t = 0.25; t <= duration; t += 0.25) {
    const beat = deployment(director, wave, t, 0.25);
    count += campaignSpawnRate(wave) * beat.rate * 0.25 + (beat.squad ? 3 : 0);
  }
  const fixedDrops = boss ? 9 : wave === 0 ? TUTORIAL.coins : 0;
  return clearReward(wave, boss, false) + (count * chance + fixedDrops) * 0.6;
}

export function simulateWave(waveIndex: number): WaveSim {
  const duration = waveDuration(waveIndex);
  const boss = isBossWave(waveIndex);
  const elite = eliteChance(waveIndex);
  const avgHp = avgEnemyHp(waveIndex) * (1 + elite * 1.4);
  const concurrent = Math.min(encounter(waveIndex).max, 7 + waveIndex * 1.35);
  let totalHp = concurrent * avgHp;
  if (boss) {
    const kind = Math.min(4, Math.floor(waveIndex / 5));
    totalHp += BOSSES[kind].hp * (waveIndex >= 20 ? 1.15 : 1);
  }
  const playerDps = estimatePlayerDps(waveIndex);
  const ttk = totalHp / Math.max(1, playerDps);
  const apples = 10 + duration * 0.5;
  const chapter = Math.min(3, Math.floor(waveIndex / 5));
  const heal = apples * (APPLE.baseHeal + APPLE.chapterBonus * chapter) * 0.42;
  const expectedLoss = (18 + waveIndex * 3.4) * (boss ? 1.35 : 1) * duration * 0.085;
  const gold = estimateGold(waveIndex, duration, boss, elite);
  return { wave: waveIndex + 1, duration, totalHp, playerDps, ttk, apples, heal, expectedLoss, gold, boss };
}

export function simulateCampaign(): WaveSim[] {
  return Array.from({ length: 20 }, (_, i) => simulateWave(i));
}

export function shopPrice(waveIndex: number): number {
  return shopPriceOf(waveIndex, 0, false);
}

export function simulateHeatCurve(heat: number): { wave: number; ttk: number; enemyHpMul: number; bossHpMul: number; appleCover: number }[] {
  const mods = heatMods(heat);
  return simulateCampaign().map((w) => {
    const heal = w.heal * mods.appleHeal / Math.max(1, mods.appleInterval);
    const loss = w.expectedLoss * mods.enemyDmg * (mods.level >= 10 ? 1.08 : 1);
    return {
      wave: w.wave,
      ttk: w.ttk * mods.enemyHp * (w.boss ? mods.bossHp : 1) * (mods.level >= 10 ? 1.08 : 1) * (mods.level >= 7 ? 1.04 : 1),
      enemyHpMul: mods.enemyHp,
      bossHpMul: mods.bossHp,
      appleCover: heal / Math.max(0.001, loss),
    };
  });
}

export function simulateEndlessWave(waveDisplay: number): {
  wave: number;
  k: number;
  hpMul: number;
  dmgMul: number;
  spdMul: number;
  shotMul: number;
  enemyCap: number;
  bulletCap: number;
  particleCap: number;
} {
  const waveIndex = waveDisplay - 1;
  return {
    wave: waveDisplay,
    k: Math.max(0, waveDisplay - 20),
    hpMul: endlessHpMul(waveIndex),
    dmgMul: scaleDmgR5(waveIndex),
    spdMul: endlessSpdMul(waveIndex),
    shotMul: endlessShotMul(waveIndex),
    enemyCap: PERF_CAPS.enemies,
    bulletCap: PERF_CAPS.enemyBullets,
    particleCap: PERF_CAPS.particles,
  };
}

export function endlessCapsHold(from = 21, to = 35): boolean {
  for (let w = from; w <= to; w++) {
    const s = simulateEndlessWave(w);
    if (s.spdMul > ENDLESS_SCALE.spdCap + 1e-9) return false;
    if (s.shotMul > ENDLESS_SCALE.shotCap + 1e-9) return false;
    if (s.dmgMul > ENDLESS_SCALE.dmgCap + 1e-9) return false;
    if (s.enemyCap > 65 || s.bulletCap > 220 || s.particleCap > 180) return false;
  }
  return true;
}

export function goldAtBossGates(): Record<number, number> {
  const waves = simulateCampaign();
  const out: Record<number, number> = {};
  let gold = startingGold(0, 0);
  for (const w of waves) {
    gold += w.gold;
    if ([5, 10, 15, 20].includes(w.wave)) out[w.wave] = gold;
  }
  return out;
}

export function weaponName(id: WeaponId): string {
  return WEAPONS[id].name;
}
