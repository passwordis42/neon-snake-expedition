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
    g.startWave();
    g.updateWave(g.waveDur);
    g.updateWave(5);
    g.dispatchAct("waveReward", "0");
    g.chooseRoute("repair_zone");
  });
});

test("补给出发后自动开战，转场结束无需再次确认或等待", async ({page,isMobile}) => {
  const button = page.locator('[data-act="nextWave"]');
  await expect(button).toBeInViewport();
  if (isMobile) await button.tap();
  else await page.keyboard.press("Enter");
  await expect(page.locator(".map-flight")).toContainText("维修空投区");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(6);
    const before = g.waveT;
    g.flight.step(2);
    g.updateWave(.1);
    g.renderHud();
    return [before, g.flight.active, g.state, g.phase, g.waveT, g.save.resume()?.stage];
  })).toEqual([0,false,"play","fight",.1,"wave"]);
  await expect(page.locator(".wave-intro, .route-panel, .rest-timer, .shop-panel")).toHaveCount(0);
  await expect(page.locator("#nextBtn")).toBeHidden();
});

test("返回地图后进中央圈可直接出发，在圈内关闭商店不会误触", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, h = g.run!.segs[0];
    Object.assign(h,g.station);
    g.dispatchAct("leaveShop","");
    g.updatePickups(0);
    g.updateWave(15);
    g.renderHud();
    const idle = [g.phase,g.flight.active,document.querySelector(".station-guide")?.textContent];
    h.x += 110;
    g.updatePickups(0);
    h.x -= 110;
    g.updatePickups(0);
    return [idle,g.flight.active,g.run!.wave];
  });
  expect(result).toEqual([["rest",false,"中央出发圈"],true,1]);
  await page.locator(".map-flight button").click();
  expect(await page.evaluate(() => window.__NS.game.phase)).toBe("fight");
});

test("暂停、详情与后台不会触发出发，返回后也可点击 HUD 或按 N", async ({page,isMobile})=>{
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.dispatchAct("leaveShop","");
    g.autoPauseForBackground();
    g.updateWave(12);
    g.keepPausedAfterShow();
    g.togglePause();
    g.showInspect("weapon", "blaster");
    g.updateWave(30);
    g.hideInspect();
    g.renderHud();
  });
  await expect(page.locator("#nextBtn")).toBeVisible();
  if (isMobile) await page.locator("#nextBtn").tap();
  else await page.keyboard.press("KeyN");
  await expect(page.locator(".map-flight")).toBeVisible();
});

test("波间裂隙先落地异界，回程后首帧即推进下一波", async ({page})=>{
  const result=await page.evaluate(()=>{
    const g = window.__NS.game;
    g.chooseRoute("rift_zone");
    g.run!.pendingRift = "orchard";
    g.dispatchAct("nextWave","");
    const away = [g.phase, !!g.pocket, g.flight.active];
    g.flight.skip();
    g.updatePocket(.1);
    g.updatePocket(20);
    g.updatePocket(5);
    const back = [g.phase, g.flight.active];
    g.flight.skip();
    g.updateWave(.1);
    return [away,back,g.state,g.waveT,g.run!.route,g.save.resume()?.stage];
  });
  expect(result).toEqual([["pocket",true,true],["fight",true],"play",.1,null,"wave"]);
});

test("离开后能回店，不重抽地点、不刷新商品和限购", async ({page})=>{
  const before=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.dispatchAct("leaveShop","");
    g.renderHud();
    return [g.run!.route,g.run!.shopOffers,g.run!.purchaseWave];
  });
  await page.locator("#backToShop").click();
  await expect(page.locator(".shop-panel")).toBeVisible();
  expect(await page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return [r.route,r.shopOffers,r.purchaseWave];
  })).toEqual(before);
});
