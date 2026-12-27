import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.save.data.meta.reroll=1;
    g.startRun();
    g.addNormal();
    g.startWave();
    // 三种起始武器，未解锁辅助和改装。固定抽数避免追同款干扰跳过次数。
    g.save.data.stats.bestWave=0;
    Object.assign(g.run!,{wave:2,gold:200});
    g.shopRng=()=>.95;
    window.__NS.skipToShop();
  });
  await expect(page.locator(".shop-offer")).toHaveCount(3);
});

async function press(page: Page, act:string) {
  await page.waitForFunction(()=>performance.now()-window.__NS.game.actionGate.lastAt>50);
  await page.locator(`[data-act="${act}"]`).click();
}

const stock=(page:Page)=>page.evaluate(()=>{
  const r=window.__NS.game.run!;
  const s=r.shopSkips;
  return {counts:[s?.blaster??0,s?.shotgun??0,s?.tesla??0],gold:r.gold,free:r.shopFreeRefresh,
    paid:r.shopRerollN,offers:r.shopOffers,seed:r.shopModSeed};
});

const pair=(page:Page)=>page.evaluate(()=>{
  const g=window.__NS.game;
  g.run!.shopOffers=[
    {kind:"weapon",id:"blaster",grade:0,stat:"damage"},
    {kind:"weapon",id:"blaster",grade:1,stat:"rate"},
    {kind:"weapon",id:"shotgun",grade:0,stat:"damage"},
  ];
  g.renderShop();
});

test("同款每排只记一次，第三次刷新立即退池，续玩和编组不重置，离站重进不白送刷新",async({page})=>{
  await pair(page);
  await press(page,"rerollShop");
  expect(await stock(page)).toMatchObject({counts:[1,1,0],gold:200,free:0,paid:0});
  await press(page,"rerollShop");
  const twice=await stock(page);
  expect(twice).toMatchObject({counts:[2,2,1],gold:195,paid:1});
  await press(page,"openBench");
  await press(page,"closeBench");
  await page.evaluate(()=>window.__NS.game.renderShop());
  expect(await stock(page)).toEqual(twice);
  await page.reload();
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
  await page.locator(".menu-panel .start-btn").click();
  await expect(page.locator(".station-home")).toBeVisible();
  expect(await stock(page)).toEqual(twice);
  await page.evaluate(()=>{window.__NS.game.shopRng=()=>.95});
  await press(page,"rerollShop");
  const third=await stock(page);
  expect(third).toMatchObject({counts:[3,3,2],free:0,paid:2});
  await expect(page.locator(".shop-offer:is([data-arg=blaster],[data-arg=shotgun])")).toHaveCount(0);
  expect(third.offers.some(c=>c.kind==="weapon" && c.id==="tesla")).toBe(true);
  await press(page,"leaveShop");
  expect(await stock(page)).toEqual(third);
  await page.evaluate(()=>window.__NS.game.renderHud());
  await page.locator("#backToShop").click();
  await expect(page.locator(".station-home")).toBeVisible();
  expect(await stock(page)).toEqual({...third,counts:[0,0,0]});
  await press(page,"rerollShop");
  await expect(page.locator(".shop-offer[data-arg=blaster]")).toHaveCount(1);
  await expect(page.locator(".shop-offer[data-arg=shotgun]")).toHaveCount(1);
});

test("同排同款买下一张就不记跳过，撤销和余额不足不误计，下一波清零",async({page})=>{
  await press(page,"rerollShop");
  await pair(page);
  const before=await stock(page);
  expect(before.counts).toEqual([1,1,1]);
  const buy=page.locator(".shop-offer[data-arg=blaster] .upgrade-gun").first();
  await buy.click();
  await expect(page.locator(".shop-offer.taken")).toHaveCount(1);
  await press(page,"undoShop");
  expect(await stock(page)).toEqual(before);
  await buy.click();
  await expect(page.locator(".shop-offer.taken")).toHaveCount(1);
  const bought=await stock(page);
  expect(bought.counts).toEqual(before.counts);
  await page.evaluate(()=>{const g=window.__NS.game;g.run!.gold=0;g.renderShop()});
  await expect(page.locator("[data-act=rerollShop]")).toBeDisabled();
  await page.keyboard.press("KeyR");
  expect(await stock(page)).toEqual({...bought,gold:0});
  await page.evaluate(gold=>{const g=window.__NS.game;g.run!.gold=gold;g.renderShop()},bought.gold);
  await press(page,"rerollShop");
  expect(await stock(page)).toMatchObject({counts:[1,2,1],paid:1});
  await page.evaluate(()=>{const g=window.__NS.game;g.run!.wave++;g.renderShop()});
  expect(await stock(page)).toMatchObject({counts:[0,0,0],paid:0,free:1});
});

test("当前三款均已跳过两次，刷新将导致空架时不扣金币或增加跳过次数",async({page})=>{
  await press(page,"rerollShop");
  await press(page,"rerollShop");
  const before=await stock(page);
  expect(before).toMatchObject({counts:[2,2,2],gold:195,paid:1});
  await expect(page.locator("[data-act=rerollShop]")).toBeDisabled();
  await page.keyboard.press("KeyR");
  await page.evaluate(()=>window.__NS.game.rerollShop());
  expect(await stock(page)).toEqual(before);
});
