import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
  });
});

test("第一章放任敌人累积也不超过限额，教学、事件和小队都无法绕过", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    const result = [];
    for (let wave = 0; wave < 4; wave++) {
      g.enemies = [];
      g.run!.wave = wave;
      g.startWave();
      const types = new Set<string>();
      let ranged = 0;
      for (let i = 0; i < g.waveDur * 10 - 1; i++) {
        g.updateWave(0.1);
        g.tickTutorial(0.1);
        for (const e of g.enemies) types.add(e.type);
        ranged = Math.max(ranged, g.enemies.filter(e => e.type === "shooter").length);
      }
      const blocked = g.spawnEnemy("mini") === null;
      const count = g.enemies.length;
      const first = [...types][0];
      const clear = { count, blocked, first, ranged, event: g.waveEventFired, overflow: g.run!.overflowSkip };
      g.updateWave(0.2);
      result.push({ ...clear, phase: g.phase, cleanupBlocked: g.spawnEnemy("grunt") === null });
    }
    return result;
  });
  expect(data.map(w => w.count)).toEqual([6, 8, 10, 12]);
  expect(data.map(w => w.first)).toEqual(["grunt", "runner", "shooter", "splitter"]);
  expect(data.slice(0, 3).map(w => w.ranged)).toEqual([0, 0, 1]);
  expect(data[3].ranged).toBeLessThanOrEqual(1);
  for (const w of data) {
    expect(w).toMatchObject({ blocked: true, event: false, overflow: 0, phase: "cleanup", cleanupBlocked: true });
  }
});

test("射手、迫击炮与首领落点限制作用于实际攻击，且不吞玩家子弹", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 2;
    g.startWave();
    const shooter = g.spawnEnemy("shooter")!;
    const noSecond = !g.spawnEnemy("shooter") && !g.spawnEnemy("sniperE") && !g.spawnEnemy("mortar");
    for (let i = 0; i < 20; i++) g.spawnEnemyShot(shooter, 0, 220, 1);
    g.spawnBullet(100, 100, 0, { spd: 200, dmg: 3, r: 3, color: "#fff", alpha: 1, life: 1 });
    const enemy = g.bullets.filter(b => b.enemy).length;
    const friendly = g.bullets.filter(b => !b.enemy).length;
    g.enemies = [];
    g.run!.wave = 4;
    g.startWave();
    const boss = g.enemies.find(e => e.boss)!;
    boss.p2 = true;
    for (let i = 0; i < 4; i++) {
      boss.atk = 0;
      boss.skillN = 1;
      g.bossAI(boss, 0.01, 1, 0, 300);
    }
    return { enemy, friendly, noSecond, areas: g.strikes.length,
      delays: g.strikes.map(s => s.delay), radii: g.strikes.map(s => s.r) };
  });
  expect(data).toMatchObject({ enemy: 4, friendly: 1, noSecond: true, areas: 4, radii: [150, 58, 58, 58] });
  expect(data.delays).toEqual([0, 0.32, 0.64, 0.96]);
});
