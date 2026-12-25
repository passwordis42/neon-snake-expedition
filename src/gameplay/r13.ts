/** R13：600 帧满载纯逻辑压测 */

import { ARENA, MOVE } from "../config/movement";
import { PERF_CAPS } from "../config/r5";
import { BOUNTY } from "../config/r11";
import { WEATHER } from "../config/r12";
import { R13_PERF } from "../config/r13";
import { ParticlePool } from "./particles";
import { PathTrail, sampleBody } from "./path";
import { clamp } from "./math";
import {
  assignEliteTraits,
  collectGrazeThreats,
  createBounty,
  tickBounty,
  tryGraze,
} from "./r11";
import { WeatherPool } from "./r12";
import {
  createGizmo,
  placeChapterGizmos,
  tickCapacitor,
  tickFrostPillar,
  tickGravityAnchor,
  tickHeatVent,
} from "./r10";
import type { SegKind } from "../config/segments";

export interface R13StressResult {
  frames: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  enemies: number;
  elites: number;
  bullets: number;
  weather: number;
  gizmos: number;
  particles: number;
  grazes: number;
  leaked: boolean;
  nan: boolean;
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

function finiteAll(values: number[]): boolean {
  for (const v of values) if (!Number.isFinite(v)) return false;
  return true;
}

export function runR13Stress(frames = R13_PERF.frames): R13StressResult {
  const pool = new ParticlePool(PERF_CAPS.particles);
  const weather = new WeatherPool(WEATHER.cap);
  weather.reset(0, false);
  const gizmos = [
    ...placeChapterGizmos(0, () => 0.4),
    createGizmo(90, "heatvent", 1400, 900),
    createGizmo(91, "frostpillar", 2100, 1100),
    createGizmo(92, "gravityanchor", 1700, 1500),
  ];
  const enemies = Array.from({ length: PERF_CAPS.enemies }, (_, i) => {
    const elite = i % 7 === 0;
    const traits = assignEliteTraits({ wave: 16, heat: 7, elite, rng: () => ((i * 17) % 100) / 100 });
    return {
      x: 220 + (i % 13) * 42,
      y: 180 + Math.floor(i / 13) * 38,
      hp: 48 + (i % 9),
      vx: ((i % 5) - 2) * 20,
      vy: ((i % 3) - 1) * 18,
      r: elite ? 16 : 11,
      elite,
      mutators: traits.r11,
      charging: i % 11 === 0,
    };
  });
  const bullets = Array.from({ length: PERF_CAPS.enemyBullets }, (_, i) => ({
    x: 90 + (i % 20) * 24,
    y: 70 + Math.floor(i / 20) * 18,
    vx: 46 + (i % 9) * 8,
    vy: -28 + (i % 7) * 6,
    r: 5,
    life: 2 + (i % 5) * 0.2,
    enemy: true,
    grazed: false,
  }));
  for (let i = 0; i < PERF_CAPS.particles; i++) {
    pool.spawn(i, 0, 12, -8, 1.2, 0xffffff, 2);
  }

  const kinds: SegKind[] = Array.from({ length: 14 }, (_, i) => (i === 0 ? "head" : i === 13 ? "ultimate" : i % 3 === 0 ? "weapon" : "normal"));
  const trail = new PathTrail();
  let hx = ARENA.margin + 8;
  let hy = 1180;
  let heading = -Math.PI / 2;
  trail.reset(hx, hy);
  let grazes = 0;
  let grazeCd = 0;
  let bounty = createBounty(2, () => 0.3);
  const dt = 1 / 60;
  const samples: number[] = [];
  let nan = false;
  let peakEnemies = enemies.length;
  let peakBullets = bullets.length;
  let peakWeather = weather.alive;
  let peakParticles = pool.length;

  for (let f = 0; f < frames; f++) {
    const t0 = performance.now();
    heading += 0.085;
    hx = clamp(hx + Math.cos(heading) * MOVE.baseSpeed * dt, ARENA.margin, ARENA.width - ARENA.margin);
    hy = clamp(hy + Math.sin(heading) * MOVE.baseSpeed * dt, ARENA.margin, ARENA.height - ARENA.margin);
    trail.push(hx, hy);
    const body = sampleBody(trail, kinds);
    if (!finiteAll(body.flatMap((p) => [p.x, p.y]))) nan = true;
    for (const e of enemies) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < 40 || e.x > ARENA.width - 40) e.vx *= -1;
      if (e.y < 40 || e.y > ARENA.height - 40) e.vy *= -1;
      e.hp -= 0.015;
      if (e.hp <= 0) e.hp = 48;
      if (!finiteAll([e.x, e.y, e.hp])) nan = true;
    }
    for (const b of bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        b.life = 2.4;
        b.x = hx + 18;
        b.y = hy + 10;
        b.grazed = false;
      }
      if (!finiteAll([b.x, b.y, b.life])) nan = true;
    }

    grazeCd = Math.max(0, grazeCd - dt);
    const threats = collectGrazeThreats(
      hx,
      hy,
      12,
      bullets,
      enemies.map((e) => ({ charging: e.charging, x: e.x, y: e.y, r: e.r })),
    );
    const graze = tryGraze(
      { headX: hx, headY: hy, headR: 12, invuln: 0, cooldown: grazeCd, waveUlt: 8, dashing: false },
      threats,
    );
    if (graze.triggered) {
      grazes++;
      grazeCd = graze.cooldown;
    }

    weather.tick(dt, hx, hy, 1280, 720, 1);
    weather.forEachAlive((p) => {
      if (!finiteAll([p.x, p.y, p.life])) nan = true;
    });

    for (const g of gizmos) {
      if (g.kind === "capacitor") tickCapacitor(g, { dt, near: Math.hypot(g.x - hx, g.y - hy) < 70, chargedByShot: f % 40 === 0 });
      else if (g.kind === "heatvent") tickHeatVent(g, dt);
      else if (g.kind === "frostpillar") tickFrostPillar(g, dt, Math.hypot(g.x - hx, g.y - hy) < 54);
      else tickGravityAnchor(g, dt);
    }

    bounty = tickBounty(bounty, dt);
    if (bounty.t <= 0 && !bounty.done) bounty = createBounty(2, () => 0.4);
    if (f % 4 === 0) pool.spawn(100 + f, hx, 20, -12, 0.4, 0x67e8f9, 2.4);
    pool.tick(dt);
    pool.forEachAlive((p) => {
      if (!finiteAll([p.x, p.y, p.life])) nan = true;
    });

    peakEnemies = Math.max(peakEnemies, enemies.length);
    peakBullets = Math.max(peakBullets, bullets.length);
    peakWeather = Math.max(peakWeather, weather.alive);
    peakParticles = Math.max(peakParticles, pool.length);
    samples.push(performance.now() - t0);
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const avgMs = samples.reduce((a, v) => a + v, 0) / Math.max(1, samples.length);
  return {
    frames,
    avgMs,
    p95Ms: percentile(sorted, 95),
    maxMs: sorted[sorted.length - 1] || 0,
    enemies: peakEnemies,
    elites: enemies.filter((e) => e.elite).length,
    bullets: peakBullets,
    weather: peakWeather,
    gizmos: gizmos.length,
    particles: peakParticles,
    grazes,
    leaked:
      pool.slots.length !== PERF_CAPS.particles ||
      weather.slots.length !== WEATHER.cap ||
      enemies.length !== PERF_CAPS.enemies ||
      bullets.length !== PERF_CAPS.enemyBullets ||
      peakParticles > PERF_CAPS.particles ||
      peakWeather > WEATHER.cap,
    nan,
  };
}

/** 仅触屏设备旋转后也要保留双杆。带触摸屏的鼠标桌面仍使用键鼠。 */
export function isTouchUiHint(): boolean {
  if (typeof window === "undefined") return false;
  const coarse = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
  // 部分内置浏览器不报告 coarse，仍会提供多点触控能力。
  if (!coarse && !(window.navigator?.maxTouchPoints > 0 && !window.matchMedia?.("(hover: hover)")?.matches)) return false;
  return window.innerWidth < 900 || Boolean(window.matchMedia?.("(hover: none)")?.matches);
}

export { BOUNTY };
