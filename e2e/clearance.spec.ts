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
    g.startWave();
  });
});

test("超时停止刷怪，清场领奖后直接进入补给站", async ({ page, isMobile }) => {
  const size = page.viewportSize()!;
  const compact = isMobile && size.width > size.height;
  if (compact) await page.setViewportSize({ width: 667, height: 282 });
  const sweep = await page.evaluate(() => {
    const g = window.__NS.game;
    const h = g.run!.segs[0];
    const split = g.spawnEnemy("splitter")!;
    const summoner = g.spawnEnemy("summoner")!;
    g.portals.push({ type: "orchard", x: h.x, y: h.y, life: 5 });
    g.waveT = g.waveDur - 0.01;
    g.spawnAcc = 1;
    g.updatePlay(0.02);
    g.killEnemy(split);
    g.updateWave(11);
    g.renderHud();
    const alive = g.enemies.filter((e) => !e.dead);
    return [g.phase, g.run!.wave, g.run!.wavesCleared, alive.length, alive[0] === summoner,
      g.pocket, g.spawnEnemy("mini"), g.waveT === g.waveDur];
  });
  expect(sweep).toEqual(["cleanup", 0, 0, 1, true, null, null, true]);
  await expect(page.locator(".cleanup-count")).toContainText("剩余 1 只");
  await expect(page.locator(".route-panel")).toHaveCount(0);
  await page.evaluate(() => {
    const g = window.__NS.game;
    for (const e of g.enemies) g.killEnemy(e);
    g.updateWave(0.05);
    g.renderHud();
  });
  await expect(page.locator(".wave-reward .lv-card")).toHaveCount(3);
  await page.locator(".wave-reward .lv-card").first().click();
  await expect(page.locator(".shop-panel")).toBeVisible();
  await expect(page.locator(".route-panel, .route-timer, .map-flight")).toHaveCount(0);
  await expect(page.locator('[data-act="nextWave"]')).toBeInViewport();
});

test("清场后仍须领取强化，停留补给站不会自动开战", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(g.waveDur);
    g.updateWave(30);
    const pending = g.save.resume()?.stage;
    g.dispatchAct("waveReward", "0");
    const destination = g.run!.route;
    g.updateWave(30);
    return [pending, g.save.resume()?.stage, g.phase, g.state, g.run!.wave, !!destination, destination === g.run!.route, g.flight.active];
  });
  expect(result).toEqual(["waveReward","shop","rest","ui",1,true,true,false]);
  await expect(page.locator(".route-panel")).toHaveCount(0);
});

test("首领存活时不强制结束，清完小怪后回收芯片再跃迁", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 4;
    g.startWave();
    g.skipBossCutin();
    g.waveT = g.waveDur;
    g.updateWave(0.01);
    const before = g.phase;
    g.spawnEnemy("grunt");
    g.killEnemy(g.enemies.find((e) => e.boss)!);
    g.updateWave(0.01);
    const clearing = [g.phase, g.state, g.run!.wavesCleared];
    for (const e of g.enemies) g.killEnemy(e);
    g.updateWave(0.01);
    return [before, clearing, g.run!.wavesCleared, g.run!.wave];
  });
  expect(result).toEqual(["fight", ["cleanup", "play", 0], 1, 5]);
  await page.locator(".wave-reward .lv-card").first().click();
  await page.locator('[data-act="nextWave"]').click();
  await expect(page.locator(".map-flight")).toContainText("熔岩锻造厂");
  expect(await page.evaluate(() => Object.keys(window.__NS.game.run!.chipBag ?? {}).length)).toBeGreaterThan(0);
  await expect(page.locator(".route-panel, .chip-panel")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(page.locator(".map-flight")).toHaveCount(0);
  expect(await page.evaluate(() => window.__NS.game.input.dashing)).toBe(false);
});
