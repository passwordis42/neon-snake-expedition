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

test("超时停止刷怪，清场后到中央站选区并进入商店", async ({ page, isMobile }) => {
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
  await page.evaluate(() => window.__NS.game.renderHud());
  await expect(page.locator(".route-timer")).toContainText("10 秒后选区");
  await expect(page.locator(".hud-tc")).toContainText("调整蛇节");
  await expect(page.locator("#nextBtn")).toBeHidden();
  await page.keyboard.press("KeyN");
  const arrived = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(1);
    const before = [g.phase, g.routeLeft];
    Object.assign(g.run!.segs[0], g.station);
    g.updatePickups(0);
    g.updateWave(0.01);
    return [before, g.state, g.run!.wavesCleared];
  });
  expect(arrived).toEqual([["return", 9], "ui", 1]);
  if (compact) {
    await expect.poll(() => page.locator(".route-card").evaluateAll((cards) =>
      cards.length === 2 && cards.every((card) => card.getBoundingClientRect().bottom <= innerHeight))).toBe(true);
  }
  await page.locator('[data-act="route"]:not([data-arg="rift_zone"])').first().click();
  await expect(page.locator(".shop-panel")).toBeVisible();
});

test("清场后才开始选区倒计时，暂停、切后台和详情停表，倒数归零只开一次选区", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(g.waveDur);
    g.dispatchAct("waveReward", "0");
    g.updateWave(2.5);
    g.autoPauseForBackground();
    g.updateWave(30);
    g.keepPausedAfterShow();
    g.togglePause();
    g.showInspect("weapon", "blaster");
    g.updateWave(30);
    g.hideInspect();
    const remaining = g.routeLeft;
    g.updateWave(7.49);
    const before = [g.phase, g.state];
    g.updateWave(0.01);
    g.updateWave(20);
    return [remaining, before, g.phase, g.state, g.run!.wave, g.restLeft];
  });
  expect(result).toEqual([7.5, ["return", "play"], "rest", "ui", 1, 10]);
  await expect(page.locator(".route-panel")).toBeVisible();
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
  await expect(page.locator(".map-flight")).toContainText("熔岩锻造厂");
  expect(await page.evaluate(() => Object.keys(window.__NS.game.run!.chipBag ?? {}).length)).toBeGreaterThan(0);
  await expect(page.locator(".route-panel, .chip-panel")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(page.locator(".map-flight")).toHaveCount(0);
  expect(await page.evaluate(() => window.__NS.game.input.dashing)).toBe(false);
});
