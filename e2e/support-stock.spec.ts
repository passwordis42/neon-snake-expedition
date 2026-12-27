import { expect, test } from "@playwright/test";
import { BASE_WEAPON_IDS } from "../src/config/weapons";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.save.data.stats.bestWave=20;
    g.save.data.meta.supply=2;
    g.save.data.meta.reroll=1;
    g.startRun();
    g.addNormal();
    g.startWave();
    Object.assign(g.run!,{wave:2,gold:300});
    g.shopRng=()=>.95;
    window.__NS.skipToShop();
  });
});

test("首排可全为武器，免费和付费刷新共用一个辅助位，购买和撤销不补发",async({page,isMobile})=>{
  const press=async(act:string)=>{
    await page.waitForFunction(()=>performance.now()-window.__NS.game.actionGate.lastAt>50);
    const b=page.locator(`[data-act="${act}"]`);
    if(isMobile) await b.tap(); else await b.click();
  };
  const state=()=>page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return [r.gold,r.shopFreeRefresh,r.shopRerollN,r.shopOffers.length];
  });
  await expect(page.locator(".shop-offer")).toHaveCount(5);
  await expect(page.locator(".unit-offer")).toHaveCount(0);
  expect(await state()).toEqual([300,1,0,5]);
  await page.evaluate(()=>{window.__NS.game.shopRng=()=>0});
  await press("rerollShop");
  expect(await state()).toEqual([300,0,0,5]);
  const unit=page.locator(".unit-offer");
  await expect(unit).toHaveCount(1);
  await press("installUnit");
  await expect(unit).toHaveCount(1);
  await expect(unit).toContainText("已购入");
  await press("undoShop");
  await expect(unit).toHaveCount(1);
  await expect(unit.locator(".buy-btn")).toBeEnabled();
  await press("rerollShop");
  expect(await state()).toEqual([295,0,1,5]);
  await expect(unit).toHaveCount(1);
});

test("三至五卡位在初始与完整武器库中均可抽到零或一件辅助并填满不同商品",async({page})=>{
  const rows=await page.evaluate(all=>{
    const g=window.__NS.game,r=g.run!;
    let seed=940;
    g.shopRng=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const rows=[];
    for (const arsenal of [r.arsenal,all]) {
      r.arsenal=arsenal;
      for(const size of [3,4,5]) {
        r.supplySize=size;
        const counts=new Set<number>();
        for(let i=0;i<120;i++) {
          if (!(i%3)) r.shopWave=-1;
          g.ensureShopOffers(!!(i%3));
          const cards=r.shopOffers;
          const keys=cards.map(c=>c.kind+"/"+c.id+(c.kind==="weapon"?"/"+c.grade:""));
          if(cards.length!==size || new Set(keys).size!==size || !cards.some(c=>c.kind==="weapon"))
            throw Error("补给卡重复、缺位或没有主武器 "+JSON.stringify(cards));
          counts.add(cards.filter(c=>c.kind==="support").length);
        }
        rows.push([...counts].sort());
      }
    }
    return rows;
  },BASE_WEAPON_IDS);
  expect(rows).toEqual(Array(6).fill([0,1]));
});

test("旧档和撤销中的多张辅助只保留已购卡，武器与尾武改装不变",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    const point=g.save.resume()!;
    point.run.shopOffers=[
      {kind:"support",id:"field"},{kind:"weapon",id:"shotgun",grade:2,sold:true},
      {kind:"support",id:"field",sold:true},{kind:"mod",id:"power"},{kind:"support",id:"relay"},
    ];
    const expected=point.run.shopOffers.slice(1,4);
    g.save.checkpoint(point);
    const old=g.save.resume()!;
    g.startRun(old);
    const resumed=g.run!.shopOffers;
    g.snapshotShop();
    g.run!.shopUndo!.offers=point.run.shopOffers;
    g.undoShop();
    return {expected,checkpoint:old.run.shopOffers,resumed,undone:g.run!.shopOffers};
  });
  expect(result.checkpoint).toEqual(result.expected);
  expect(result.resumed).toEqual(result.expected);
  expect(result.undone).toEqual(result.expected);
  await expect(page.locator(".unit-offer")).toHaveCount(1);
  await expect(page.locator(".unit-offer")).toContainText("已购入");
});
