import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    const head = g.run!.segs[0];
    g.cam.x = head.x;
    g.cam.y = head.y;
    g.renderHud();
    g.syncTouchChrome();
  });
});

test("鼠标相对蛇头瞄准，转向只跟随键盘，暂停后不会留下按键", async ({ page, isMobile }) => {
  test.skip(isMobile);
  const { width, height } = page.viewportSize()!;
  const zoom = await page.evaluate(() => {
    const g = window.__NS.game;
    g.cam.x -= 38;
    return g.zoom;
  });
  await page.mouse.move(width / 2 + 140, height / 2);
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [g.manualAim(), g.manualAimDistance(), g.input.desiredHeading()];
  });
  const [angle, distance, movement] = await read();
  expect(angle).toBeCloseTo(0);
  expect(distance).toBeCloseTo(140 / zoom - 38);
  expect(movement).toBeNull();
  await page.keyboard.down("KeyW");
  expect((await read())[2]).toBeCloseTo(-Math.PI / 2);
  await page.mouse.move(width / 2 - 130, height / 2);
  expect((await read())[0]).toBeCloseTo(Math.PI);
  expect((await read())[2]).toBeCloseTo(-Math.PI / 2);
  await page.keyboard.up("KeyW");
  await page.keyboard.down("ArrowDown");
  expect((await read())[2]).toBeCloseTo(Math.PI / 2);
  await page.keyboard.press("Escape");
  expect(await read()).toEqual([null, null, null]);
});

test("左右半屏同时拖动可越过中线，加速按钮独立，大招特写不夺取摇杆", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium");
  const { width, height } = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  const left = { id: 1, x: Math.round(width * .23), y: Math.round(height * .5) };
  const right = { id: 2, x: Math.round(width * .77), y: Math.round(height * .5) };
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return {
      aim: g.manualAim(), distance: g.manualAimDistance(), move: g.input.desiredHeading(),
      boost: g.input.dashing, live: document.querySelectorAll(".combat-stick.live").length,
    };
  });
  expect(await read()).toEqual({ aim: null, distance: null, move: null, boost: false, live: 0 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [left, right] });
  const up = { ...left, y: left.y - 46 }, across = { ...right, x: width * .4 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [up, across] });
  const after = await read();
  expect(after.aim).toBeCloseTo(Math.PI);
  expect(after.move).toBeCloseTo(-Math.PI / 2);
  expect(after).toMatchObject({ live: 2, distance: null, boost: false });
  const b = (await page.locator("#boostBtn").boundingBox())!;
  const boost = { id: 3, x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [up, across, boost] });
  expect(await read()).toEqual({ ...after, boost: true });
  await page.evaluate(() => {
    const g = window.__NS.game, h = g.run!.segs[0];
    g.run!.ult = 100;
    const target = g.spawnEnemy("grunt", false, { x: h.x + 140, y: h.y })!;
    target.hp = target.maxHp = 1000;
    target.armT = 0;
    g.updatePlay(1 / 60);
    g.syncTouchChrome();
  });
  await expect(page.locator("#cutinBanner")).toBeVisible();
  expect(await read()).toEqual({ ...after, boost: true });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect(await read()).toEqual({ ...after, boost: false, move: null, live: 0 });
});

test("右半屏点按朝该点开火，松手保持方向，UI 点按不改瞄准，暂停清除双杆", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium");
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width / 2 + 76, height / 2 - 44);
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [g.manualAim(), g.manualAimDistance(), g.input.stickActive];
  });
  const tapped = await read();
  expect(tapped[0]).toBeCloseTo(Math.atan2(-44, 76));
  expect(tapped.slice(1)).toEqual([null, false]);
  await page.locator("#coilBtn").tap();
  expect(await read()).toEqual(tapped);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [
    { id: 1, x: width * .25, y: height * .48 }, { id: 2, x: width * .75, y: height * .47 },
  ] });
  await expect(page.locator(".combat-stick.live")).toHaveCount(2);
  await page.evaluate(() => window.__NS.game.togglePause());
  await expect(page.locator(".combat-stick.live")).toHaveCount(0);
  expect(await read()).toEqual([null, null, false]);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
});
