import { openGroup, closeGroup } from "./menu-helpers";
import { test, expect, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

async function lockedMenu(page: Page) {
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  await expect(page.locator(".menu-panel")).toBeVisible();
  await openGroup(page, "mode");
  await expect(page.locator(".menu-panel .range-entry")).toBeVisible();
  await expect(page.locator(".trial-entry, #weaponRange, [data-act=exitTrial]")).toHaveCount(0);
  await closeGroup(page);
  expect(new URL(page.url()).searchParams.has("trial")).toBe(false);
}

test("测试场常驻，未验证时不能通过地址、菜单动作或伪造开关进入全解锁远征", async ({ page }) => {
  await page.goto("/?trial=1&v=test#home");
  await lockedMenu(page);
  expect(page.url()).toMatch(/\?v=test#home$/);
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  await page.evaluate(() => {
    window.__NS.game.dispatchAct("trial","");
    sessionStorage.setItem("neonSnakeDeveloper_v1", "0".repeat(64));
  });
  await lockedMenu(page);
  await page.goto("/?trial=1");
  await lockedMenu(page);
  expect(await page.evaluate(() => window.__NS.game.trial)).toBe(false);
  await openGroup(page, "mode");
  await page.locator(".range-entry").click();
  await expect(page.locator("#rangeWeapon option")).toHaveCount(5);
  await expect(page.locator("#rangeTail option")).toHaveCount(1);
  await page.locator("#rangeExit").click();
  await lockedMenu(page);
  await page.goto("/?trial=1&range=1");
  await expect(page.locator("#rangeWeapon option")).toHaveCount(5);
  expect(new URL(page.url()).searchParams.has("trial")).toBe(false);
});

test("空密码、错误密码和取消不会解锁，键入密码不会触发游戏快捷键", async ({ page, isMobile }) => {
  await page.goto("/");
  await lockedMenu(page);
  const press = (selector: string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  await press('[data-act="settings"]');
  const toggle = '[data-act="setDeveloper"]';
  await press(toggle);
  const input = page.locator(".developer-dialog input");
  await expect(input).toHaveAttribute("type","password");
  await press(".developer-dialog [type=submit]");
  await expect(page.locator("#developer-error")).toHaveText("请输入密码");
  await input.pressSequentially("MpF 123");
  await expect(input).toHaveValue("MpF 123");
  await input.press("Enter");
  await expect(page.locator("#developer-error")).toContainText("密码错误");
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(page.locator(".developer-dialog")).toHaveCount(0);
  await expect(page.locator(toggle)).toHaveAttribute("aria-pressed","false");
  await press(toggle);
  await press(".developer-dialog .alt");
  await press('[data-act="settingsBack"]');
  await lockedMenu(page);
});

test("验证只在本标签页生效，关闭后原地址恢复普通靶场，试玩链接失效", async ({ page, isMobile, context }) => {
  const password = process.env.NEON_DEV_PASSWORD;
  test.skip(!password, "需通过 NEON_DEV_PASSWORD 提供开发者密码");
  const tap = (selector: string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  await page.goto("/");
  await lockedMenu(page);
  await tap('[data-act="settings"]');
  await tap('[data-act="setDeveloper"]');
  await page.locator(".developer-dialog input").fill(password!);
  await page.locator(".developer-dialog input").press("Enter");
  await expect(page.locator(".developer-dialog")).toHaveCount(0);
  await expect(page.locator(".developer-row")).toContainText("已开启");
  await tap('[data-act="settingsBack"]');
  await openGroup(page, "mode");
  await expect(page.locator(".trial-entry")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify([localStorage,sessionStorage]))).not.toContain(password);
  await page.reload();
  await openGroup(page, "mode");
  await expect(page.locator(".trial-entry")).toBeVisible();
  await tap(".range-entry");
  await expect(page.locator("#rangeWeapon")).toHaveValue("stormgun");
  await expect(page.locator("#rangeTail option")).toHaveCount(9);
  const link = page.url();
  const other = await context.newPage();
  await other.goto(link);
  await expect(other.locator("#rangeWeapon option")).toHaveCount(5);
  await other.goto("/?trial=1");
  await lockedMenu(other);
  await other.close();
  await page.bringToFront();
  await tap("#rangeExit");
  await openGroup(page, "mode");
  await expect(page.locator(".trial-entry")).toBeVisible();
  await closeGroup(page);
  await tap('[data-act="settings"]');
  await tap('[data-act="setDeveloper"]');
  await expect(page.locator(".developer-row")).toContainText("已关闭");
  await tap('[data-act="settingsBack"]');
  await lockedMenu(page);
  await page.goto(link);
  await expect(page.locator("#rangeWeapon option")).toHaveCount(5);
  await page.goto("/?trial=1");
  await lockedMenu(page);
});

test("暂停菜单中验证后仍回到暂停界面，继续时保持当前远征", async ({ page }) => {
  const password = process.env.NEON_DEV_PASSWORD;
  test.skip(!password, "需通过 NEON_DEV_PASSWORD 提供开发者密码");
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.run!.gold = 87;
    g.togglePause();
  });
  await page.click('.pause-panel [data-act="settings"]');
  await page.click('[data-act="setDeveloper"]');
  await page.locator(".developer-dialog input").fill(password!);
  await page.click(".developer-dialog [type=submit]");
  await expect(page.locator(".developer-row")).toContainText("已开启");
  await page.click('[data-act="settingsBack"]');
  await expect(page.locator(".pause-panel")).toBeVisible();
  await expect(page.locator(".range-entry")).toHaveCount(0);
  await page.click('[data-act="resume"]');
  expect(await page.evaluate(() => [window.__NS.game.state, window.__NS.game.run?.gold])).toEqual(["play",87]);
});
