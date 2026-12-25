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

test("主武器满位时可继续双挂同名武器，买新品提示去编组，卖出后能换装", async ({ page, isMobile }) => {
  const next = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    for (const id of g.unlockedWeapons()) {
      if (g.armoryFull()) break;
      if (!r.segs.some(s => s.weaponId === id)) g.giveWeapon(id, 1);
    }
    const extra = g.unlockedWeapons().find(id => !r.segs.some(s => s.weaponId === id))!;
    window.__NS.skipToShop();
    r.shopOffers = [{kind:"weapon",id:"blaster"},{kind:"weapon",id:extra},{kind:"support",id:"medic"}];
    g.renderShop();
    return extra;
  });
  const press = (selector: string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  const buy = `.shop-offer[data-arg="${next}"] .buy-btn`;
  await expect(page.locator(".shop-head .alert")).toBeVisible();
  await expect(page.locator('.shop-offer[data-arg="blaster"] .buy-btn')).toContainText("双挂");
  const gold = await page.evaluate(() => window.__NS.game.run!.gold);
  await press(buy);
  await expect(page.getByRole("dialog")).toContainText("主武器位已满");
  await expect(page.getByRole("dialog")).toContainText("合体腾出位置");
  await page.keyboard.press("KeyR");
  expect(await page.evaluate(() => window.__NS.game.run!.gold)).toBe(gold);
  await press('.station-alert [data-act="openBench"]');
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".unit-offer")).toHaveCount(0);
  const slots = await page.locator(".station-slot").count();
  await press('[data-act="closeBench"]');
  await press('[data-act="installUnit"][data-arg="medic"]');
  await expect(page.locator(".shop-head")).toContainText("主武器位 3/3");
  await expect(page.locator(".shop-head")).toContainText("蛇节占用 4/4");
  await press('[data-act="openBench"]');
  await expect(page.locator(".station-slot")).toHaveCount(slots);
  await expect(page.locator(".station-slot:has([data-unit=medic])")).toHaveCount(1);
  await press('[data-act="undoShop"]');
  await expect(page.locator(".station-slot:has([data-unit=medic])")).toHaveCount(0);
  await press('.station-slot:has([data-weapon="blaster"])');
  await press('[data-act="sell"]');
  await press('[data-act="closeBench"]');
  await expect(page.locator(".shop-head .alert")).toHaveCount(0);
  await press(buy);
  expect(await page.evaluate(id => window.__NS.game.run!.segs.some(s => s.weaponId === id), next)).toBe(true);
});

test("初始补给三张，分页保留整手卡与金币，离线状态可在维修页修复并撤销", async ({ page }) => {
  const offers = await page.evaluate(() => {
    const g = window.__NS.game;
    Object.assign(g.run!.segs.find(s => s.weaponId)!, { hp: 0, shield: 0, paralyzed: true });
    window.__NS.skipToShop();
    return g.run!.shopOffers;
  });
  await expect(page.locator(".supply-card")).toHaveCount(3);
  await expect(page.locator(".shop-body > *")).toHaveCount(2);
  await expect(page.locator(".station-links .bench-open")).toBeInViewport();
  await expect(page.locator(".station-links [data-act=openService]")).toContainText("1 节离线");
  await expect(page.locator(".lock-btn")).toHaveCount(0);
  await page.locator("[data-act=openBench]").click();
  await expect(page.locator(".shop-body > *")).toHaveCount(1);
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
  await expect(page.locator(".supply-card")).toHaveCount(3);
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

test("同型号可双挂或改装，撤销不洗牌，双发共用一节且不能重复双挂", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.arsenal = ["blaster", "tesla", "shotgun"];
    g.phase = "rest";
    g.showShop();
    g.run!.shopOffers=[{kind:"weapon",id:"blaster"},{kind:"support",id:"medic"},{kind:"mod",id:"speed"}];
    g.renderShop();
  });
  const buy = page.locator('.shop-offer[data-arg="blaster"] .buy-btn');
  const open = async () => {
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 50);
    await buy.click();
    await expect(page.locator(".shop-mod")).toBeVisible();
  };
  const width = await buy.evaluate(el => el.closest("article")!.clientWidth);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.arsenal = ["blaster"];
    g.run!.shopOffers=[{kind:"weapon",id:"blaster"}];
    g.renderShop();
  });
  await expect(page.locator(".shop-offer")).toHaveCount(1);
  expect(await buy.evaluate(el => el.closest("article")!.clientWidth)).toBe(width);
  await open();
  const cards = page.locator(".shop-mod .lv-card");
  const draft = await cards.allInnerTexts();
  await page.locator("[data-act=shopCancel]").click();
  await open();
  expect(await cards.allInnerTexts()).toEqual(draft);
  await cards.first().click();
  await expect(page.locator(".supply-card.taken")).toBeVisible();
  expect(await page.evaluate(() => window.__NS.game.run!.segs.find(s => s.weaponId)!.weaponLv)).toBe(2);
  await page.locator('[data-act="undoShop"]').click();
  await open();
  expect(await cards.allInnerTexts()).toEqual(draft);
  await page.locator('[data-act="shopMod"][data-arg="twin"]').click();
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const s = r.segs.find(s => s.weaponId)!;
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x: s.x + 60, y: s.y });
    g.enemies = [target];
    g.bullets = [];
    g.fireWeapon(s, r.segs.indexOf(s), { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 });
    const bullets = g.bullets.length;
    const starts = new Set(g.bullets.map(b => b.y)).size;
    const used = g.armoryUsed();
    r.wave++;
    g.renderShop();
    return [used, s.weaponLv, bullets, starts, s.twin];
  });
  expect(result).toEqual([1, 1, 2, 2, true]);
  await open();
  await expect(page.locator('[data-act="shopMod"][data-arg="twin"]')).toHaveCount(0);
});
