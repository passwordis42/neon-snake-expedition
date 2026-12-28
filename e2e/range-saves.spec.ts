import { openGroup, closeGroup } from "./menu-helpers";
import { unlockFromMenu } from "./developer-session";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { SAVE_KEY_V2, SAVE_KEY_V3 } from "../src/save/migrate";
import { RESUME_KEY } from "../src/save/expedition";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

const keys = [SAVE_KEY_V2, SAVE_KEY_V3, RESUME_KEY];
const audit = "test.range.saveWrites";

// 跨刷新、离场也记录操作。即使代码先覆盖存档再还原原文，仍会留下写入记录。
test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ audit }) => {
    if (new URL(location.href).searchParams.get("range") !== "1") return;
    const record = (op: string, key: string) => {
      const log = JSON.parse(sessionStorage.getItem(audit) ?? "[]");
      log.push([op, key]);
      sessionStorage.setItem(audit, JSON.stringify(log));
    };
    const proto = Storage.prototype;
    const { setItem, removeItem, clear } = proto;
    proto.setItem = function (key, value) {
      if (this === localStorage) record("set", key);
      setItem.call(this, key, value);
    };
    proto.removeItem = function (key) {
      if (this === localStorage) record("remove", key);
      removeItem.call(this, key);
    };
    proto.clear = function () {
      if (this === localStorage) record("clear", "*");
      clear.call(this);
    };
  }, { audit });
});

const snapshot = (page: Page) => page.evaluate(keys => keys.map(k => localStorage.getItem(k)), keys);

async function waitReady(page: Page) {
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
}

async function exitRange(page: Page) {
  await page.locator("#rangeExit").click();
  await page.waitForURL(url => !url.searchParams.has("range"));
  await waitReady(page);
  await expect(page.locator(".menu-panel")).toBeVisible();
  expect(await page.evaluate(key => JSON.parse(sessionStorage.getItem(key) ?? "[]"), audit)).toEqual([]);
}

test("有续档时试用未解锁武器，切后台和刷新后仍从原来的波次与装备继续", async ({ page }) => {
  await page.goto("/");
  await waitReady(page);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    const run = g.run!;
    run.wave = 1;
    run.gold = 137;
    run.segs.find(s => s.weaponId)!.mods = { damage: 14, rate: 16, range: 8, variant: 3 };
    g.save.data.souls = 87;
    g.save.data.stats.kills = 249;
    g.save.data.chipVault = { blast_core: 2 };
    g.beginWaveIntro();
    g.showMenu();
  });
  const original = await snapshot(page);
  expect(original[1]).toBeTruthy();
  expect(original[2]).toBeTruthy();
  await expect(page.locator(".start-btn")).toContainText("第 2 波");
  await unlockFromMenu(page);
  await page.locator('[data-act="range"]').click();
  await page.waitForURL(url => url.searchParams.get("range") === "1");
  await waitReady(page);
  await page.locator("#rangeWeapon").selectOption("zero");
  await page.locator("#rangeTrait").selectOption("zero_deep");
  await page.locator("#rangeSpawn").click();
  await expect.poll(async () => parseFloat((await page.locator("#rangeTotal").innerText()).replace(/,/g, ""))).toBeGreaterThan(0);
  await page.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
    window.dispatchEvent(new Event("focus"));
  });
  expect(await snapshot(page)).toEqual(original);
  await page.reload();
  await waitReady(page);
  await expect(page.locator("#rangeWeapon")).toBeVisible();
  expect(await snapshot(page)).toEqual(original);
  await exitRange(page);
  expect(await snapshot(page)).toEqual(original);
  await openGroup(page, "record");
  await expect(page.locator(".arsenal-count")).toHaveText("5/20 + 1/12");
  await closeGroup(page);
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    return [r.wave, r.gold, r.segs.find(s => s.weaponId)?.mods, g.save.data.souls,
      g.save.data.stats.runs, g.save.data.stats.kills, g.save.data.chipVault];
  })).toEqual([1, 137, { damage: 14, rate: 16, range: 8, variant: 3 }, 87, 1, 249, { blast_core: 2 }]);
});

test("空档直达测试场，击杀、暂停和离场不会创建存档或续档", async ({ page, isMobile }) => {
  await page.goto("/");
  await unlockFromMenu(page);
  await page.goto("/?range=1");
  await waitReady(page);
  const empty = [null, null, null];
  expect(await snapshot(page)).toEqual(empty);
  await page.locator("#rangeTarget").selectOption("grunt");
  // 停住自动射击，让断言覆盖到同一只怪的死亡结算，即使慢设备上一帧也能击杀。
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
  await page.locator("#rangeSpawn").click();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    const e = [...g.enemies].reverse().find(enemy => enemy.type === "grunt" && !enemy.dead);
    if (!e) return false;
    g.hurtEnemy(e, e.maxHp * 10, { src: "stormgun" });
    window.dispatchEvent(new Event("blur"));
    return e.dead || !g.enemies.includes(e);
  })).toBe(true);
  expect(await snapshot(page)).toEqual(empty);
  await exitRange(page);
  expect(await snapshot(page)).toEqual(empty);
  await expect(page.locator(".start-btn")).toContainText("新游戏");
  const resume = page.getByRole("button", { name: "继续游戏", exact: true });
  if (isMobile) await expect(resume).toBeHidden();
  else await expect(resume).toBeDisabled();
});
