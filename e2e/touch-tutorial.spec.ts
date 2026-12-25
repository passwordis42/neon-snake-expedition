import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

const key = "neonSnakeArmed_dualStick_v1";
const lesson = ".touch-lesson";
const practice = '[data-act="practiceSticks"]';
const settings = '.menu-actions [data-act="settings"]';
const flag = (page: Page) => page.evaluate(key => localStorage.getItem(key), key);
const stage = (page: Page, id: string) => expect(page.locator(lesson)).toHaveAttribute("data-stage", id);

async function open(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isCombatReady());
}

test.beforeEach(async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium");
  await open(page);
});

test("实操过关才开战，单指不能替代双指，提前松开取消，首次出击不扣时间和资源", async ({ page }) => {
  await page.locator(".start-btn").tap();
  const snapshot = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [JSON.stringify(g.run), g.waveT, g.time, g.enemies.length, g.save.resume()];
  });
  await page.locator(".wave-go").tap();
  await stage(page, "move");
  const before = await snapshot();
  await expect(page.locator(".lesson-finish")).toBeHidden();
  await page.keyboard.press("Enter");
  const cdp = await page.context().newCDPSession(page);
  const w = page.viewportSize()!.width, h = page.viewportSize()!.height;
  const left = [w * .18, h * .65], right = [w * .82, h * .65];
  const push = [left[0] + 78, left[1]], aim = [right[0], right[1] - 50];
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...points: number[][]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x,y],i) => ({ id:i+1, x, y })) });
  await touch("touchStart", right);
  await touch("touchMove", aim);
  await touch("touchEnd");
  await stage(page, "move");
  await touch("touchStart", left);
  await touch("touchMove", push);
  await stage(page, "aim");
  await touch("touchEnd");
  await touch("touchStart", right);
  await touch("touchMove", aim);
  await touch("touchEnd");
  await stage(page, "aim");
  await touch("touchStart", left, right);
  await touch("touchMove", [left[0]+30, left[1]], right);
  await touch("touchMove", [left[0]+30, left[1]], aim);
  await stage(page, "boost");
  await touch("touchMove", push, aim);
  await stage(page, "center");
  await touch("touchMove", left, aim);
  await stage(page, "charge");
  await touch("touchEnd");
  await stage(page, "boost");
  expect(await flag(page)).toBeNull();
  await touch("touchStart", left);
  await touch("touchMove", push);
  await stage(page, "center");
  await touch("touchMove", left);
  await stage(page, "launch");
  await touch("touchMove", push);
  await touch("touchEnd");
  await stage(page, "done");
  expect(await snapshot()).toEqual(before);
  await page.locator(".lesson-finish").tap();
  await page.waitForFunction(() => window.__NS.game.waveT > 0);
  expect(await flag(page)).toBe("1");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.input.stickActive, g.input.dashing, g.input.coiling, g.manualAim()];
  })).toEqual([false, false, false, null]);
});

test("跳过后重进不再提示，清档重新教学，暂停中练习保留本局", async ({ page }) => {
  await page.locator(".start-btn").tap();
  await page.locator(".wave-go").tap();
  await page.locator(".lesson-leave").tap();
  await expect(page.locator(lesson)).toHaveCount(0);
  expect(await flag(page)).toBe("1");
  await open(page);
  await page.locator(".start-btn").tap();
  await page.locator(".wave-go").tap();
  await page.waitForFunction(() => window.__NS.game.waveT > 0);
  await page.locator("#pauseBtn").tap();
  await page.locator('.pause-panel [data-act="settings"]').tap();
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [g.state, g.waveT, JSON.stringify(g.run)];
  });
  const paused = await read();
  await page.locator(practice).tap();
  await stage(page, "move");
  await page.locator(".lesson-leave").tap();
  await expect(page.locator(".settings-panel")).toBeVisible();
  await page.locator('[data-act="settingsBack"]').tap();
  expect(await read()).toEqual(paused);
  await page.evaluate(() => window.__NS.game.showMenu());
  await page.locator('[data-act="newGame"]').tap();
  await page.locator('[data-act="confirmNew"]').tap();
  expect(await flag(page)).toBeNull();
  await page.locator(".wave-go").tap();
  await stage(page, "move");
});

test("机库可独立练习，转屏时暂停，竖屏返回设置不创建存档", async ({ page }) => {
  const size = page.viewportSize()!;
  await page.locator(settings).tap();
  await page.locator(practice).tap();
  await stage(page, "move");
  await page.setViewportSize({ width: size.height, height: size.width });
  await expect(page.locator(".landscape-guide")).toBeVisible();
  await expect(page.locator(".landscape-guide .alt")).toHaveText("返回设置");
  await page.setViewportSize(size);
  await expect(page.locator(".landscape-guide")).toHaveCount(0);
  await stage(page, "move");
  await page.setViewportSize({ width: size.height, height: size.width });
  await page.locator(".landscape-guide .alt").tap();
  await expect(page.locator(".settings-panel")).toBeVisible();
  await expect(page.locator(lesson)).toHaveCount(0);
  expect(await flag(page)).toBeNull();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.run, g.save.resume(), g.save.data.stats.runs];
  })).toEqual([null, null, 0]);
});
