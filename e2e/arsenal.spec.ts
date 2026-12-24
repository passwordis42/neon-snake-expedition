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
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
});

test("新档只展示三种武器和一套可达成配方，换蛇、试用、货架锁定和旧箱子均无法越过进度", async ({ page }) => {
  await expect(page.locator(".menu-actions .arsenal-count")).toHaveText("3/14");
  await page.locator('.menu-actions [data-act="codex"]').click();
  await expect(page.locator(".codex-panel .arsenal-notice")).toContainText("通过第 1 波");
  await page.locator(".arsenal-goals summary").click();
  await expect(page.locator(".arsenal-goals")).toContainText("累计击杀");
  await expect(page.locator(".arsenal-goals")).toContainText("破甲专家");
  await expect(page.locator(".codex-card [data-weapon]")).toHaveCount(3);
  await expect(page.locator(".codex-panel")).not.toContainText("冰霜射线");
  await page.locator('[data-act="codexTab"][data-arg="triads"]').click();
  await expect(page.locator(".codex-card")).toHaveCount(1);
  await expect(page.locator(".codex-panel")).toContainText("风暴加特林");
  await expect(page.locator(".codex-panel")).not.toContainText("绝对零度");
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.chars.frost = true;
    g.save.data.char = "frost";
    g.startRun();
    g.startWave();
    const r = g.run!;
    const start = r.segs.flatMap((s) => s.weaponId || []);
    r.wave = 1;
    r.gold = 500;
    r.trialTicket = true;
    r.shopOffers = ["frost", "laser"];
    r.shopLocked = [true, true];
    g.giveWeapon("blade", 1);
    g.dispatchAct("buyW", "laser");
    g.collect({ x: 0, y: 0, kind: "crate", weaponId: "frost", v: 1 });
    window.__NS.skipToShop();
    g.dispatchAct("trialStart", "frost");
    g.showInspect("weapon", "laser");
    return {
      start, gold: r.gold, trial: r.trialWeapon, details: g.inspectHtml,
      offers: [...r.shopOffers].sort(), weapons: r.segs.flatMap((s) => s.weaponId || []),
    };
  });
  expect(result.start).toEqual(["blaster", "shotgun"]);
  expect(result.gold).toBe(500);
  expect(result.trial).toBeFalsy();
  expect(result.details).toBe("");
  expect(result.offers).toEqual(["blaster", "shotgun", "tesla"]);
  expect(result.weapons.every((id) => result.offers.includes(id))).toBe(true);
  await expect(page.locator(".shop-panel")).not.toContainText("冰霜射线");
  await expect(page.locator(".shop-panel")).not.toContainText("激光炮");
});

test("击杀达标立即解锁，清场后解锁的新武器可购买，重载后保留且结算不重复计数", async ({ page }) => {
  const first = await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.kills = 99;
    g.startRun();
    g.startWave();
    g.enemies = [];
    const e = g.spawnEnemy("grunt")!;
    g.killEnemy(e);
    const atKill = g.unlockedWeapons();
    g.run!.waveHurt = true;
    g.waveT = g.waveDur;
    g.updateWave(0.01);
    const afterClear = g.unlockedWeapons();
    g.updateWave(10);
    return { atKill, afterClear };
  });
  expect(first.atKill).toContain("flamer");
  expect(first.atKill).not.toContain("frost");
  expect(first.afterClear).toContain("frost");
  await expect(page.locator(".route-panel .arsenal-notice")).toContainText("冰霜射线");
  await page.locator('[data-act="route"]:not([data-arg="rift_zone"])').first().click();
  await page.evaluate(() => {
    window.__NS.game.run!.gold = 999;
    window.__NS.skipToShop();
  });
  await page.locator('.shop-offer[data-arg="frost"] .buy-btn').click();
  expect(await page.evaluate(() => window.__NS.game.run!.segs.some((s) => s.weaponId === "frost"))).toBe(true);
  await page.evaluate(() => window.__NS.game.runEnd(false));
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  const persisted = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    return { wave: g.run!.wave, kills: g.save.data.stats.kills, unlocked: g.unlockedWeapons() };
  });
  expect(persisted).toMatchObject({ wave: 0, kills: 100 });
  expect(persisted.unlocked).toEqual(expect.arrayContaining(["frost", "flamer"]));
});

test("旧存档曾合成的武器仍受图鉴规则约束，陨石伤害不能提前展示配方名称", async ({page}) => {
  const report = await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.evos.dragon = true;
    g.startRun();
    g.run!.dmgByWeapon.dragon = 300;
    return g.settleAnalyticsHtml();
  });
  expect(report).not.toContain("龙息炮");
  expect(report).toContain("技能与机关");
});
