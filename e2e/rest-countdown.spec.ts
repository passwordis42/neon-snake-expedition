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
    g.updateWave(g.waveDur);
    g.dispatchAct("waveReward", "0");
    g.updateWave(10);
  });
});

test("路线选完才计时，进店、查看武器和切后台停表，归零直接开战", async ({ page }) => {
  const initial = await page.evaluate(() => {
    const g = window.__NS.game;
    g.handleEscapeOrPause("KeyP");
    g.updateWave(12);
    return [g.phase, g.state, g.restLeft];
  });
  expect(initial).toEqual(["rest", "ui", 10]);
  await page.locator('[data-act="route"]:not([data-arg="rift_zone"])').first().click();
  await page.locator(".map-flight button").click();
  await page.evaluate(() => window.__NS.game.renderHud());
  await expect(page.locator(".rest-timer")).toHaveText("10 秒后开战");
  await expect(page.locator("#nextBtn")).toBeVisible();
  const held = await page.evaluate(() => {
    const g = window.__NS.game;
    // 每帧物理时间上限 50ms，低帧率时按前台耗时倒计时。
    for (let i = 0; i < 16; i++) g.updateWave(0.05, 0.2);
    g.showInspect("weapon", "blaster");
    g.updateWave(12);
    g.hideInspect();
    g.autoPauseForBackground();
    g.updateWave(12);
    g.keepPausedAfterShow();
    const pause = g.state;
    g.togglePause();
    Object.assign(g.run!.segs[0], g.station);
    g.updatePickups(0);
    g.updateWave(12);
    g.renderHud();
    return { pause, shop: g.state, left: g.restLeft };
  });
  expect(held.pause).toBe("pause");
  expect(held.shop).toBe("ui");
  expect(held.left).toBeCloseTo(6.8);
  await page.locator('[data-act="leaveShop"]').click();
  const onMap = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updatePickups(0); // 正在站内也能退出购物
    g.updateWave(4);
    g.renderHud();
    return [g.state, g.hotkeyContext()];
  });
  expect(onMap).toEqual(["play", "play"]);
  await expect(page.locator(".rest-timer.soon")).toHaveText("3 秒后开战");
  const opened = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(2.79);
    const before = g.phase;
    g.updateWave(0.01);
    g.updateWave(0.05);
    g.renderHud();
    return { before, after: g.phase, state: g.state, wave: g.run!.wave, time: g.waveT };
  });
  expect(opened).toEqual({ before: "rest", after: "fight", state: "play", wave: 1, time: 0.05 });
  await expect(page.locator(".rest-timer, .wave-intro")).toHaveCount(0);
  await expect(page.locator("#nextBtn")).toBeHidden();
});

test("每波重新计时，手动按钮和 N 可提前开战，旧按钮与重复按键不能重开", async ({ page, isMobile }) => {
  const size = page.viewportSize()!;
  if (isMobile && size.width < size.height) await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.chooseRoute("repair_zone");
    g.flight.skip();
    g.updateWave(7);
    g.renderHud();
  });
  const meters = await page.locator(".hud-tl").boundingBox();
  const timer = await page.locator(".rest-timer").boundingBox();
  expect(meters!.x + meters!.width).toBeLessThan(timer!.x);
  await page.locator("#nextBtn").click();
  const second = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(1);
    document.getElementById("nextBtn")!.click();
    const elapsed = g.waveT;
    g.updateWave(g.waveDur);
    for (const foe of g.enemies) g.killEnemy(foe);
    g.updateWave(0.05);
    g.dispatchAct("waveReward", "0");
    g.updateWave(10);
    g.chooseRoute("black_market_zone");
    g.flight.skip();
    g.renderHud();
    return [elapsed, g.restLeft];
  });
  expect(second).toEqual([1, 10]);
  await page.keyboard.press("KeyN");
  await page.evaluate(() => window.__NS.game.updateWave(1));
  await page.keyboard.press("KeyN");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.phase, g.run!.wave, g.waveT, g.enemies.every((e) => !e.boss)];
  })).toEqual(["fight", 2, 1, true]);
});

test("异界、加载和首领转场不扣休整时间，重新远征仍由玩家开始", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.chooseRoute("repair_zone");
    g.flight.skip();
    g.enterPocket("trial", "wave");
    g.updatePocket(0.01);
    const pocket = [g.phase, g.restLeft, g.flight.active];
    g.flight.skip();
    g.exitPocket();
    g.updateWave(15);
    const reward = [g.phase, g.state, g.restLeft, g.flight.active];
    g.flight.skip();
    g.run!.wave = 4;
    const ready = g.waveReady;
    g.waveReady = () => false;
    g.updateWave(10);
    g.renderHud();
    const waiting = [g.phase, document.querySelector(".rest-timer")?.textContent];
    g.waveReady = ready;
    g.updateWave(0.02);
    const boss = [g.phase, g.enemies.some((e) => e.boss)];
    g.skipBossCutin();
    for (const foe of g.enemies) g.killEnemy(foe);
    g.updateWave(0.05);
    const beforePick = [g.flight.active, g.save.resume()?.stage];
    g.dispatchAct("waveReward", "0");
    const inTransit = g.flight.active;
    g.updateWave(20);
    g.flight.step(2);
    const next = [g.phase, g.restLeft, g.flight.active];
    g.enterPocket("orchard", "wave");
    g.startRun();
    return { pocket, reward, waiting, boss, beforePick, inTransit, next, reset: [g.state, g.pocket, g.flight.active, g.run!.wave, !!document.querySelector(".wave-intro")] };
  });
  expect(result).toEqual({
    pocket: ["pocket", 10, true], reward: ["rest", "play", 10, true], waiting: ["rest", "布置战场"], boss: ["fight", true],
    beforePick: [false, "waveReward"], inTransit: true, next: ["rest", 10, false], reset: ["ui", null, false, 0, true],
  });
});
