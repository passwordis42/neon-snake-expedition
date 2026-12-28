import { openGroup, closeGroup } from "./menu-helpers";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

async function ready(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
}
test.beforeEach(async ({ page }) => ready(page));

test("旧档继续继承战绩，新游戏必须确认才会清除历史、解锁和本局", async ({ page, isMobile }) => {
  await expect(page.locator(".start-btn")).toContainText("新游戏");
  const resume = page.getByRole("button", { name: "继续游戏", exact: true });
  if (isMobile) await expect(resume).toBeHidden();
  else await expect(resume).toBeDisabled();
  await page.evaluate(() => {
    localStorage.removeItem("neonSnakeArmed_v3");
    localStorage.setItem("neonSnakeArmed_v2",JSON.stringify({chars:{ember:true},char:"ember",souls:88,stats:{runs:4,bestWave:10,kills:500}}));
    localStorage.setItem("unrelated","保留");
  });
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("继续游戏");
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(()=>window.__NS.game.run?.char)).toBe("ember");
  expect(await page.evaluate(()=>window.__NS.game.unlockedWeapons())).toEqual(expect.arrayContaining(["frost","flamer","laser","kestrel"]));
  expect(await page.evaluate(()=>window.__NS.game.run!.segs[1].weaponId)).toBe("flamer");
  await page.evaluate(()=>{
    const save=window.__NS.game.save;
    save.data.weaponPoints=2;
    save.persist();
  });
  await ready(page);
  await openGroup(page, "record");
  await page.locator('[data-act="newGame"]').click();
  await expect(page.locator(".reset-panel")).toContainText("无法撤销");
  await page.getByRole("button",{name:"取消"}).click();
  expect(await page.evaluate(()=>window.__NS.game.save.data.souls)).toBe(88);
  await openGroup(page, "record");
  await page.locator('[data-act="newGame"]').click();
  await page.locator('[data-act="confirmNew"]').click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(()=>{
    const g = window.__NS.game;
    return [g.save.data.stats.runs,g.save.data.stats.bestWave,g.save.data.souls,g.run?.char,g.unlockedWeapons(),g.save.data.weaponPoints,localStorage.getItem("neonSnakeArmed_v2"),localStorage.getItem("unrelated")];
  })).toEqual([1,0,0,"neon",["blaster","shotgun","tesla","mine","boomerang"],0,null,"保留"]);
  await ready(page);
  await openGroup(page, "record");
  await expect(page.locator(".arsenal-count")).toHaveText("5/20 + 1/12");
  await closeGroup(page);
});

test("清场后保留随机战区和已购物品，战斗中刷新回到本波开局，结算清除本局", async ({ page }) => {
  const choices = await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    g.enemies=[];
    g.phase="cleanup";
    g.endWave(false);
    g.dispatchAct("waveReward", "0");
    return g.run!.route;
  });
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("补给站");
  await page.locator(".start-btn").click();
  await expect(page.locator(".shop-panel")).toBeVisible();
  expect(await page.evaluate(()=>window.__NS.game.run!.route)).toEqual(choices);
  const offers = await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.gold=100;
    g.addNormal();
    window.__NS.skipToShop();
    g.run!.shopOffers=[{kind:"support",id:"medic"}];
    g.renderShop();
    g.installUnit("medic");
    return g.run!.shopOffers;
  });
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("补给站");
  await page.locator(".start-btn").click();
  await expect(page.locator(".shop-panel")).toBeVisible();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    const state=[r.gold,r.segs.filter(s=>s.support==="medic").length,r.shopOffers,g.save.data.stats.runs];
    g.startWave();
    r.gold+=66;
    return state;
  })).toEqual([74,1,offers,1]);
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("第 2 波 · 波初");
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    const before=[g.run!.wave,g.run!.gold,g.run!.segs.some(s=>s.support==="medic"),g.save.data.stats.runs];
    g.runEnd(false);
    return [...before,g.save.resume()];
  })).toEqual([1,74,true,1,null]);
});

test("本局记录损坏时保留已研发型号与余额，达标未研发的同章武器仍然锁定", async ({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.stats.runs=4;
    g.save.data.stats.bestWave=5;
    g.save.data.unlockedWeapons=["frost"];
    g.save.data.weaponPoints=1;
    g.save.persist();
    localStorage.setItem("neonSnakeExpedition_v1",'{"version":1,"run":{},"stage":"shop"}');
  });
  await ready(page);
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(()=>window.__NS.game.unlockedWeapons())).toEqual(["blaster","shotgun","tesla","mine","boomerang","frost"]);
  expect(await page.evaluate(()=>window.__NS.game.save.data.weaponPoints)).toBe(1);
});

test("续玩保留改装和已购卡位，旧版未解锁的锁定商品与试装不会复活", async ({page}) => {
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    const r=g.run!;
    r.wave=1;
    g.addNormal();
    r.gold=300;
    r.segs.find(s=>s.weaponId)!.mods={damage:14, rate:16, range:8, variant:3};
    window.__NS.skipToShop();
    r.shopOffers=[{kind:"weapon",id:"shotgun"},{kind:"weapon",id:"tesla"},{kind:"mod",id:"speed"}];
    g.renderShop();
    g.dispatchAct("buyW","shotgun");
  });
  await ready(page);
  await page.locator(".start-btn").click();
  await expect(page.locator('.shop-offer[data-arg="shotgun"] button.buy-btn')).toBeDisabled();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    const r=g.run!;
    g.dispatchAct("buyW","shotgun");
    const key="neonSnakeExpedition_v1";
    const p=JSON.parse(localStorage.getItem(key)!);
    p.version=1;
    p.run.arsenal=["blaster","shotgun","tesla"];
    delete p.run.purchaseWave;
    p.run.shopOffers=["flamer","laser","frost"];
    p.run.shopLocked=[true,true,true];
    p.discoveries=["frost","flamer"];
    p.run.segs.find((s:{weaponId:string})=>s.weaponId==="shotgun").trial=true;
    localStorage.setItem(key,JSON.stringify(p));
    return [r.gold,r.purchaseWave,r.segs.filter(s=>s.weaponId).length,r.segs.find(s=>s.weaponId==="blaster")?.mods];
  })).toEqual([269,1,2,{damage:14,rate:16,range:8,variant:3}]);
  await ready(page);
  await page.locator(".start-btn").click();
  await expect(page.locator(".supply-card")).toHaveCount(3);
  expect(await page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return [r.arsenal,r.shopOffers.every(c=>c.kind!=="weapon"||r.arsenal!.includes(c.id)),r.segs.flatMap(s=>s.weaponId||[]),r.gold,r.segs.find(s=>s.weaponId==="blaster")?.mods?.rate];
  })).toEqual([["blaster","shotgun","tesla"],true,["blaster"],269,6.4]);
  await expect(page.locator(".shop-panel")).not.toContainText("冰霜射线");
});

test("旧射程词条只拆分一次，新存档独立保留射程、范围与专属等级", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, key = "neonSnakeExpedition_v1";
    g.startRun();
    g.startWave();
    const old = JSON.parse(localStorage.getItem(key)!);
    old.version = 2;
    old.run.segs[1].mods = { damage: 0, rate: 0, range: 14 };
    old.run.perks.allRange = 10;
    localStorage.setItem(key, JSON.stringify(old));
    const point = g.save.resume()!;
    const legacy = [point.run.segs[1].mods!.area, point.run.perks.allArea];
    Object.assign(point.run.segs[1].mods!, { special: 2, range: 22, area: 40 });
    point.run.perks.allRange = 14;
    g.save.checkpoint(point);
    const next = g.save.resume()!.run;
    return { legacy, mods: next.segs[1].mods, global: [next.perks.allRange, next.perks.allArea] };
  });
  expect(result.legacy).toEqual([14, 10]);
  expect(result.mods).toMatchObject({ special: 2, range: 22, area: 40 });
  expect(result.global).toEqual([14, 10]);
});

test("旧鹞式多级弹舱折算为满载，读档保留其他强化并拒绝损坏的载弹量", async ({page}) => {
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,key="neonSnakeExpedition_v1";
    g.save.data.stats.bosses=2;
    g.startRun();
    g.startWave();
    const old=JSON.parse(localStorage.getItem(key)!);
    old.version=4;
    const s=old.run.segs[1];
    s.weaponId="harrier";
    s.mods={damage:12,rate:10,range:14,area:32,variant:4,special:1};
    return [0,1,2,8,9,-1,1.5].map(load=>{
      s.mods.bombLoad=load;
      localStorage.setItem(key,JSON.stringify(old));
      const point=g.save.resume();
      if (!point) return null;
      g.save.checkpoint(point);
      return g.save.resume()?.run.segs[1].mods;
    });
  });
  const mods={damage:12,rate:4,range:14,area:32,variant:4,special:1};
  expect(result).toEqual([...[0,1,1,1].map(bombLoad=>({...mods,bombLoad})),null,null,null]);
});

test("旧选区存档自动进入商店，旧裂隙回程不重复进入，未出发的裂隙读档不重抽", async ({page}) => {
  const result = await page.evaluate(() => {
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    const legacy=g.save.resume()!;
    legacy.run.wave=1;
    g.save.checkpoint({ ...legacy, stage:"route", routes:["repair_zone","black_market_zone"] });
    g.startRun(g.save.resume());
    const chosen=g.save.resume()!;
    const converted=[chosen.stage,chosen.run.route,!!document.querySelector(".route-panel")];
    g.save.checkpoint({ ...chosen, stage:"shop", run:{...chosen.run, route:"rift_zone"} });
    g.startRun(g.save.resume());
    const old=g.run!.route;
    g.chooseRoute("rift_zone");
    const planned=g.run!.pendingRift!;
    g.startRun(g.save.resume());
    g.dispatchAct("nextWave","");
    return [converted, old, !!planned, g.pocket?.type===planned, g.phase];
  });
  expect(result).toEqual([["shop",expect.stringMatching(/^(repair|black_market)_zone$/),false],null,true,true,"pocket"]);
});
