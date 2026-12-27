import { BASE_ATTACK_RATE } from "../config/attackSpeed";
import { SNAKES, SNAKE_IDS, type SnakeId } from "../config/snakes";
import { weaponDps, type WeaponId } from "../config/weapons";
import { FUSION } from "../config/segments";
import { JUICE, SNAKE_R6, type RankGrade } from "../config/r6";
import { PERF_CAPS } from "../config/r5";
import { ParticlePool } from "./particles";
import { angDiff } from "./math";
import { shopPrice, simulateWave } from "./balance";
import { clearReward, startingGold } from "./economy";

export interface RankInput {
  wavesCleared: number;
  flawlessWaves: number;
  maxCombo: number;
  heat: number;
  win: boolean;
}

export function flawlessRateOf(flawlessWaves: number, wavesCleared: number): number {
  if (wavesCleared <= 0) return 0;
  return Math.max(0, Math.min(1, flawlessWaves / wavesCleared));
}

export function gradeRun(input: RankInput): RankGrade {
  const waveScore = Math.min(1, input.wavesCleared / 20);
  const flawless = flawlessRateOf(input.flawlessWaves, Math.max(1, input.wavesCleared));
  const comboScore = Math.min(1, input.maxCombo / 60);
  const heatScore = Math.min(1, input.heat / 10);
  const total = waveScore * 0.42 + flawless * 0.24 + comboScore * 0.18 + heatScore * 0.16 + (input.win ? 0.08 : 0);
  if (input.win && input.wavesCleared >= 18 && total >= 0.78) return "S";
  if (input.wavesCleared >= 10 && total >= 0.4) return "A";
  return "B";
}

export function isSharpTurn(prevHeading: number, heading: number, dt: number, sharpBoost: boolean): boolean {
  if (dt <= 1e-6) return false;
  const omega = Math.abs(angDiff(prevHeading, heading)) / dt;
  return omega >= JUICE.sharpOmega || sharpBoost;
}

export function sparkCount(omega: number): number {
  return omega > 10 ? JUICE.sparkCountMax : JUICE.sparkCountMin;
}

export function recoilOffset(recoilT: number, px: number = JUICE.recoilPx): number {
  if (recoilT <= 0) return 0;
  return px * Math.min(1, recoilT / (JUICE.recoilMs / 1000));
}

export function dashVisual(current: number, dashing: boolean, dt: number): number {
  const target = dashing ? 1 : 0;
  const k = 1 - Math.exp(-dt * JUICE.dashDecay);
  return current + (target - current) * k;
}

export function snakeStartDps(id: SnakeId): number {
  const def = SNAKES[id];
  let dps = 8;
  for (const w of def.startWeapons) dps += weaponDps(w, 1) * 0.78;
  dps += def.startNormals * 3.6 * BASE_ATTACK_RATE;
  if (id === "neon") dps *= 1.03;
  if (id === "ember") dps *= 1.06;
  if (id === "volt") dps *= 1.05;
  if (id === "frost") dps *= 1.04;
  if (id === "midas") dps *= 1.02;
  return dps;
}

export function snakeWaveDps(id: SnakeId, waveIndex: number): number {
  const grow = 1 + waveIndex * 0.11;
  let dps = snakeStartDps(id) * grow;
  const weapons = Math.min(6, SNAKES[id].startWeapons.length + Math.floor(waveIndex / 3));
  const lv = Math.min(5, 1 + Math.floor(waveIndex / 4));
  const roster: WeaponId[] = id === "frost" ? ["frost", "blade", "laser", "sniper", "zero", "plasma"]
    : id === "ember" ? ["flamer", "shotgun", "dragon", "missile", "blaster", "tesla"]
    : id === "volt" ? ["tesla", "blaster", "stormgun", "laser", "plasma", "sniper"]
    : id === "midas" ? ["shotgun", "blaster", "missile", "sniper", "cluster", "starbreaker"]
    : ["blaster", "tesla", "frost", "missile", "flamer", "sniper"];
  for (let i = SNAKES[id].startWeapons.length; i < weapons; i++) dps += weaponDps(roster[i], lv) * 0.62;
  if (waveIndex >= 5) dps += 8;
  if (waveIndex >= 9) dps += weaponDps("stormgun", 5) * 0.28;
  if (waveIndex >= 14) dps += 22;
  if (id === "neon" && waveIndex >= 2) dps *= 1.04;
  if (id === "ember") dps *= 1 + SNAKE_R6.emberBurnBonus * 0.45;
  if (id === "frost") dps *= 1.02;
  if (id === "midas") dps *= 1 + Math.min(0.18, 0.04 + waveIndex * 0.006);
  if (id === "volt" && waveIndex >= 4) dps *= 1.06;
  return dps;
}

export interface SnakeWaveSim {
  id: SnakeId;
  name: string;
  wave: number;
  ttk: number;
  gold: number;
  fused: boolean;
  hp: number;
}

export function simulateSnakeWave(id: SnakeId, waveIndex: number): SnakeWaveSim {
  const base = simulateWave(waveIndex);
  const dps = snakeWaveDps(id, waveIndex);
  const hpMul = SNAKES[id].hp / SNAKES.neon.hp;
  const ttk = base.totalHp / Math.max(1, dps) / Math.max(0.82, hpMul * 0.92 + 0.08);
  const reward = clearReward(waveIndex, base.boss, false);
  const gold = reward + (base.gold - reward) * (id === "midas" ? 1.3 : 1) + (waveIndex === 0 ? startingGold(0, SNAKES[id].startGold) : 0);
  const fused = waveIndex >= 4 && (9 + waveIndex >= FUSION.normalThreshold);
  return { id, name: SNAKES[id].name, wave: waveIndex + 1, ttk, gold, fused, hp: SNAKES[id].hp };
}

export function simulateSnakeCampaign(id: SnakeId): SnakeWaveSim[] {
  return Array.from({ length: 20 }, (_, i) => simulateSnakeWave(id, i));
}

export function snakeClearPower(id: SnakeId): number {
  const waves = simulateSnakeCampaign(id);
  const end = waves[19];
  const early = waves.slice(0, 3).reduce((a, w) => a + 14 / Math.max(3.5, w.ttk), 0) / 3;
  // 第 6–12 波按结算后商店购买力估计成长。每次购入或升级计 2 分，与原经济项约 16 分的量级一致。
  const midBuys = waves.slice(5, 12).reduce((a, w) => a + w.gold / shopPrice(w.wave), 0);
  return (1 / Math.max(4, end.ttk)) * 80 + early * 6 + midBuys * 2 + SNAKES[id].hp * 0.01;
}

export function snakeBalanceReport(): {
  rows: { id: SnakeId; name: string; earlyMax: number; midGold: number; midFused: boolean; endTtk: number; power: number }[];
  ratio: number;
  beforeHint: Record<SnakeId, number>;
} {
  const rows = SNAKE_IDS.map((id) => {
    const waves = simulateSnakeCampaign(id);
    return {
      id,
      name: SNAKES[id].name,
      earlyMax: Math.max(...waves.slice(0, 3).map((w) => w.ttk)),
      midGold: waves.slice(5, 12).reduce((a, w) => a + w.gold, 0),
      midFused: waves[6].fused,
      endTtk: waves[19].ttk,
      power: snakeClearPower(id),
    };
  });
  const powers = rows.map((r) => r.power);
  const ratio = Math.max(...powers) / Math.max(0.001, Math.min(...powers));
  return {
    rows,
    ratio,
    beforeHint: { neon: 1, ember: 1, volt: 1, frost: 1.18, midas: 1.04 },
  };
}

export interface StressResult {
  frames: number;
  avgMs: number;
  maxMs: number;
  particles: number;
  enemies: number;
  bullets: number;
  leaked: boolean;
  nan: boolean;
}

export function runHighWaveStress(frames = 600): StressResult {
  const pool = new ParticlePool(PERF_CAPS.particles);
  const enemies = Array.from({ length: PERF_CAPS.enemies }, (_, i) => ({
    x: 200 + (i % 13) * 40,
    y: 180 + Math.floor(i / 13) * 36,
    hp: 40 + (i % 7),
    vx: ((i % 5) - 2) * 18,
    vy: ((i % 3) - 1) * 16,
  }));
  const bullets = Array.from({ length: PERF_CAPS.enemyBullets }, (_, i) => ({
    x: 80 + (i % 20) * 22,
    y: 60 + Math.floor(i / 20) * 18,
    vx: 40 + (i % 9) * 8,
    vy: -30 + (i % 7) * 6,
    life: 2 + (i % 5) * 0.2,
  }));
  for (let i = 0; i < PERF_CAPS.particles; i++) {
    pool.spawn(i, 0, 12, -8, 1.2, 0xffffff, 2);
  }
  const dt = 1 / 60;
  let total = 0;
  let maxMs = 0;
  let nan = false;
  for (let f = 0; f < frames; f++) {
    const t0 = performance.now();
    for (const e of enemies) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < 40 || e.x > 3500) e.vx *= -1;
      if (e.y < 40 || e.y > 2300) e.vy *= -1;
      e.hp -= 0.02;
      if (!Number.isFinite(e.x + e.y + e.hp)) nan = true;
    }
    for (const b of bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        b.life = 2.4;
        b.x = 120;
        b.y = 90;
      }
      if (!Number.isFinite(b.x + b.y + b.life)) nan = true;
    }
    if (f % 4 === 0) pool.spawn(100 + f, 80, 20, -12, 0.4, 0x67e8f9, 2.4);
    pool.tick(dt);
    pool.forEachAlive((p) => {
      if (!Number.isFinite(p.x + p.y + p.life)) nan = true;
    });
    const ms = performance.now() - t0;
    total += ms;
    if (ms > maxMs) maxMs = ms;
  }
  return {
    frames,
    avgMs: total / frames,
    maxMs,
    particles: pool.length,
    enemies: enemies.length,
    bullets: bullets.length,
    leaked: pool.length > PERF_CAPS.particles || pool.slots.length !== PERF_CAPS.particles,
    nan,
  };
}
