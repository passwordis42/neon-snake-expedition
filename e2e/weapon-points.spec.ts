import { openGroup, closeGroup } from "./menu-helpers";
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
    g.save.checkpoint({run:g.run!,stage:"wave"});
    g.save.data.stats.bestWave = 5;
    g.save.data.weaponPoints = 1;
    g.save.persist();
    g.showMenu();
  });
  await openGroup(page, "lab");
  await page.locator('.menu-panel [data-act=labTab][data-arg=weapons]').click();
});

test("武器点只扣所选的一件，新远征使用研发结果，续玩保留出发清单",async ({page}) => {
  const preview = page.locator(".wl-preview");
  await expect(preview).toContainText("冰霜射线");
  await expect(preview).toContainText("定向攻击");
  await page.locator('.wl-grid [data-arg=kestrel]').click();
  await expect(preview).toContainText("自主攻击");
  await page.evaluate(()=>window.__NS.game.dispatchAct("researchWeapon","frost"));
  await page.locator('[data-act=researchWeapon][data-arg=kestrel]').click();
  await expect(preview).toContainText("解锁成功");
  await expect(preview).toContainText("隼翼截击机");
  await page.locator('.wl-grid [data-arg=frost]').click();
  await expect(page.locator('[data-act=researchWeapon]')).toBeDisabled();
  await page.evaluate(()=>window.__NS.game.dispatchAct("researchWeapon","frost"));
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await openGroup(page, "record");
  await expect(page.locator(".menu-panel .arsenal-count")).toHaveText("6/20 + 1/12");
  await closeGroup(page);
  const result = await page.evaluate(() => {
    const g=window.__NS.game;
    g.app.ticker.stop();
    const d=g.save.data;
    const before=g.unlockedWeapons();
    g.startRun(g.save.resume(false)!);
    const resume=g.unlockedWeapons();
    g.startRun();
    return {before,resume,after:g.unlockedWeapons(),points:d.weaponPoints,owned:d.unlockedWeapons};
  });
  expect(result.points).toBe(0);
  expect(result.owned).toEqual(["kestrel"]);
  expect(result.resume).toEqual(["blaster","shotgun","tesla","mine","boomerang"]);
  expect(result.before).toEqual([...result.resume,"kestrel"]);
  expect(result.after).toEqual(result.before);
});

test("完成研发可直接带入测试场，改网址不能试用未买的图纸",async ({page})=>{
  await page.locator('.wl-grid [data-arg=kestrel]').click();
  await page.locator('[data-act=researchWeapon]').click();
  await page.locator('[data-act=testWeapon]').click();
  await expect(page.locator("#rangeWeapon")).toHaveValue("kestrel");
  await expect(page.locator('#rangeWeapon [value=frost]')).toHaveCount(0);
  expect(await page.evaluate(()=>window.__NS.game.run?.segs.some(s=>s.weaponId==="kestrel"))).toBe(true);
  await page.goto("/?range=1&previewWeapon=frost");
  await expect(page.locator("#rangeWeapon")).toHaveValue("blaster");
});
