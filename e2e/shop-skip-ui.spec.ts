import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(learnedControls);
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    const r=g.run!;
    r.wave=1;
    r.gold=200;
    g.addNormal();
    window.__NS.skipToShop();
    r.shopFreeRefresh=0;
    r.shopRerollN=0;
    r.trackedRecipe="stormgun";
    r.shopSkips={tesla:2,shotgun:3};
    r.shopOffers=[{kind:"weapon",id:"tesla",grade:0},{kind:"weapon",id:"blaster",grade:0}];
    g.renderShop();
  });
});

test("再次刷新将使追踪缺件下架，展开说明不挡刷新，买过同款任一品质解除提醒", async ({page}) => {
  const refresh=page.locator("[data-act=rerollShop]");
  const mark=page.locator(".stock-skip");
  await expect(mark).toHaveText("已跳过 2 次");
  await expect(mark).toBeInViewport({ratio:.99});
  await expect(refresh).not.toContainText("追踪 ×2");
  await page.locator(".stock-help").click();
  await expect(page.locator(".stock-guide")).toContainText("100% → 50% → 25% → 0");
  await expect(page.locator(".stock-guide")).toContainText("离站重进恢复");
  await expect(refresh).toBeInViewport({ratio:.99});
  expect(await page.locator(".shop-body").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.locator("[data-act=openFusion]").click();
  await expect(page.locator("#plan-stormgun .fusion-level")).toHaveText(["Lv1 / 10","再刷下架","已下架"]);
  await expect(page.locator("#plan-stormgun .track-rule")).not.toContainText("缺件权重");
  await page.locator("[data-act=closeBench]").click();
  await expect(mark).toHaveCount(1);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.shopOffers.push({kind:"weapon",id:"tesla",grade:2,sold:true});
    g.renderShop();
  });
  await expect(mark).toHaveCount(0);
  await expect(refresh).toContainText("追踪 ×2");
});

test("所有主武器暂时下架仍可购买其他补给，无新商品时禁用刷新并告知恢复办法", async ({page}) => {
  await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    g.save.data.stats.bestWave=7;
    r.shopSkips={tesla:3,shotgun:3,blaster:3};
    r.shopOffers=[{kind:"support",id:"medic"}];
    g.renderShop();
  });
  const refresh=page.locator("[data-act=rerollShop]");
  await expect(page.locator(".stock-help")).toContainText("主武器已下架");
  await expect(page.locator(".unit-offer .buy-btn")).toBeEnabled();
  await expect(refresh).toBeEnabled();
  await expect(refresh).not.toContainText("追踪 ×2");
  await expect(refresh).toContainText("无主武器");
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.stats.bestWave=0;
    g.run!.shopOffers=[];
    g.renderShop();
  });
  await expect(refresh).toBeDisabled();
  await expect(refresh).toContainText("离站重进");
  await expect(page.locator(".stock-empty")).toContainText("已跳过 3 次");
  await expect(page.locator("[data-act=leaveShop]")).toBeEnabled();
});
