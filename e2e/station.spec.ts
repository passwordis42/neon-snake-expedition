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
    Object.assign(g.save.data.stats, { bestWave: 20, kills: 1200 });
    g.startRun();
    g.startWave();
    g.run!.gold = 999;
    g.run!.wave = 1;
  });
});

test("主武器满位时同名可升级，买新品提示去编组，卖出后能换装", async ({ page, isMobile }) => {
  const next = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    for (const id of g.unlockedWeapons()) {
      if (g.armoryFull()) break;
      if (!r.segs.some(s => s.weaponId === id)) g.giveWeapon(id, 1);
    }
    const extra = g.unlockedWeapons().find(id => !r.segs.some(s => s.weaponId === id))!;
    r.shopWave = r.wave;
    r.shopOffers = ["blaster", extra];
    r.shopLocked = [false, true];
    window.__NS.skipToShop();
    return extra;
  });
  const press = (selector: string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  const buy = `.shop-offer[data-arg="${next}"] .buy-btn`;
  await expect(page.locator(".shop-head .alert")).toBeVisible();
  await press('.shop-offer[data-arg="blaster"] .buy-btn');
  await expect(page.locator('.shop-offer[data-arg="blaster"] .buy-btn')).toContainText("升 Lv3");
  const gold = await page.evaluate(() => window.__NS.game.run!.gold);
  await press(buy);
  await expect(page.getByRole("dialog")).toContainText("主武器位已满");
  await expect(page.getByRole("dialog")).toContainText("升级已有武器");
  await page.keyboard.press("KeyR");
  expect(await page.evaluate(() => window.__NS.game.run!.gold)).toBe(gold);
  await press('.station-alert [data-act="openBench"]');
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const slots = await page.locator(".station-slot").count();
  const main = await page.locator(".shop-head .alert").innerText();
  await press('[data-act="installUnit"][data-arg="medic"]');
  await expect(page.locator(".station-slot")).toHaveCount(slots + 1);
  await expect(page.locator(".station-slot.sel")).toContainText("修复无人机");
  await expect(page.locator(".shop-head .alert")).toHaveText(main);
  await press('[data-act="undoShop"]');
  await expect(page.locator(".station-slot")).toHaveCount(slots);
  await press('.station-slot:has([data-weapon="blaster"])');
  await press('[data-act="sell"]');
  await press('[data-act="closeBench"]');
  await expect(page.locator(".shop-head .alert")).toHaveCount(0);
  await press(buy);
  expect(await page.evaluate(id => window.__NS.game.run!.segs.some(s => s.weaponId === id), next)).toBe(true);
});

test("补给最多三件，分页保留锁定与金币，离线状态可在维修页修复并撤销", async ({ page }) => {
  const offers = await page.evaluate(() => {
    const g = window.__NS.game;
    Object.assign(g.run!.segs.find(s => s.weaponId)!, { hp: 0, shield: 0, paralyzed: true });
    window.__NS.skipToShop();
    return g.run!.shopOffers;
  });
  await expect(page.locator(".shop-offer")).toHaveCount(3);
  await expect(page.locator(".shop-body > *")).toHaveCount(2);
  await expect(page.locator(".station-links .bench-open")).toBeInViewport();
  await expect(page.locator(".station-links [data-act=openService]")).toContainText("1 节离线");
  await page.locator(".lock-btn").first().click();
  await page.locator("[data-act=openBench]").click();
  await expect(page.locator(".shop-body > *")).toHaveCount(2);
  await expect(page.locator(".station-slot.para")).toContainText("离线");
  await expect(page.locator(".station-slot.para .slot-durability")).toHaveAccessibleName(/耐久 0.+护盾 0/);
  await page.keyboard.press("Escape");
  await page.locator("[data-act=openFusion]").click();
  await expect(page.locator(".shop-body")).toContainText("超级武器");
  await page.locator("[data-act=closeBench]").click();
  await page.locator("[data-act=openService]").click();
  await expect(page.locator(".shop-body > *")).toHaveCount(2);
  await page.locator("[data-act=repair]").click();
  await expect(page.locator(".shop-body")).toContainText("状态良好");
  await page.locator("[data-act=undoShop]").click();
  await expect(page.locator(".shop-body")).toContainText("1 节离线");
  await page.locator("[data-act=closeBench]").click();
  await expect(page.locator(".shop-offer.locked")).toHaveCount(1);
  expect(await page.evaluate(() => {
    const r = window.__NS.game.run!;
    return { gold: r.gold, offers: r.shopOffers };
  })).toEqual({ gold: 999, offers });
  await page.evaluate(() => {
    window.__NS.game.run!.gold = 0;
    window.__NS.game.renderShop();
  });
  await page.locator(".buy-btn").first().click();
  await expect(page.getByRole("dialog")).toContainText("金币不足");
  await page.locator("[data-act=closeAlert]").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
