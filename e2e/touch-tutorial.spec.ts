import { openGroup } from "./menu-helpers";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

const key = "neonSnakeArmed_dualStick_v2";
const lesson = ".touch-lesson";
const practice = '[data-act="practiceSticks"]';
const settings = '.menu-panel [data-act="settings"]';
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

test("教学允许单指依次操作，盘踞需右侧按键，拖出松手才冲刺，首次出击不扣资源", async ({ page }) => {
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
  // 教学沿用战场左杆行程，推到新外圈的 96% 加 1 像素即可完成加速。
  const baseRadius = h > w ? (w <= 340 ? 50 : Math.min(71, Math.max(56, w * .16)))
    : Math.min(65, Math.max(54, h * .16));
  const push = [left[0] + (baseRadius + 3) * .96 + 1, left[1]], aim = [right[0], right[1] - 50];
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...points: number[][]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x,y],i) => ({ id:i+1, x, y })) });
  await touch("touchStart", left);
  await touch("touchMove", [left[0]+32, left[1]]);
  await stage(page, "boost");
  await touch("touchMove", push);
  await stage(page, "aim");
  await touch("touchEnd");
  await touch("touchStart", right);
  await touch("touchMove", aim);
  await touch("touchEnd");
  await stage(page, "coil");

  // 左杆回中不再触发盘踞。按键提前松开或回到起点松开都可重新练习。
  await touch("touchStart", left);
  await touch("touchMove", push);
  await touch("touchMove", left);
  await page.waitForTimeout(250);
  await stage(page, "coil");
  await touch("touchEnd");
  const box = (await page.locator(".lesson-coil").boundingBox())!;
  const pad = [box.x + box.width / 2, box.y + box.height / 2];
  const drag = [pad[0] - 52, pad[1] - 39];
  await touch("touchStart", pad);
  await touch("touchEnd");
  await stage(page, "coil");
  await touch("touchStart", pad);
  await stage(page, "launch");
  await touch("touchMove", drag);
  await touch("touchMove", pad);
  await touch("touchEnd");
  await stage(page, "coil");
  expect(await flag(page)).toBeNull();
  await touch("touchStart", pad);
  await stage(page, "launch");
  await touch("touchMove", drag);
  await stage(page, "launch");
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

test("旧教学用户可跳过瞄准，取消触点不会误冲刺，重练不消耗存档", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("neonSnakeArmed_dualStick_v1", "1"));
  await open(page);
  await page.locator(".start-btn").tap();
  await page.locator(".wave-go").tap();
  await stage(page, "move");
  const cdp = await page.context().newCDPSession(page);
  const size = page.viewportSize()!;
  const left = { x: size.width * .20, y: size.height * .65, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[left]});
  await cdp.send("Input.dispatchTouchEvent", {type:"touchMove", touchPoints:[{ ...left, x: left.x+83 }]});
  await stage(page, "aim");
  await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
  await page.locator(".lesson-next").tap();
  await stage(page, "coil");
  const b = (await page.locator(".lesson-coil").boundingBox())!;
  const pad = { id:2, x:b.x + b.width/2, y:b.y + b.height/2 };
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[pad]});
  await stage(page, "launch");
  await cdp.send("Input.dispatchTouchEvent", {type:"touchMove", touchPoints:[{ ...pad, y:pad.y-80 }]});
  await cdp.send("Input.dispatchTouchEvent", {type:"touchCancel",touchPoints:[]});
  await stage(page, "coil");
  expect(await flag(page)).toBeNull();
  await page.locator(".lesson-leave").tap();
  expect(await flag(page)).toBe("1");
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
  await openGroup(page, "record");
  await page.locator('[data-act="newGame"]').tap();
  await page.locator('[data-act="confirmNew"]').tap();
  expect(await flag(page)).toBeNull();
  await page.locator(".wave-go").tap();
  await stage(page, "move");
});

test("机库可独立练习，自由转屏后仍能教学，返回设置不创建存档", async ({ page }) => {
  const size = page.viewportSize()!;
  await page.locator(settings).tap();
  await page.locator(practice).tap();
  await stage(page, "move");
  await page.setViewportSize({ width: size.height, height: size.width });
  await expect(page.locator(".landscape-guide")).toHaveCount(0);
  await expect(page.locator(".lesson-leave")).toHaveText("返回设置");
  await page.setViewportSize(size);
  await expect(page.locator(".landscape-guide")).toHaveCount(0);
  await stage(page, "move");
  await page.locator(".lesson-leave").tap();
  await expect(page.locator(".settings-panel")).toBeVisible();
  await expect(page.locator(lesson)).toHaveCount(0);
  expect(await flag(page)).toBeNull();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.run, g.save.resume(), g.save.data.stats.runs];
  })).toEqual([null, null, 0]);
});
