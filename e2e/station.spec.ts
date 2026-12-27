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
    g.save.data.unlockedWeapons = ["plasma"];
    g.startRun();
    g.startWave();
    g.run!.gold = 999;
    g.run!.wave = 1;
  });
});

test("普通等离子球未追踪也能亮色加装，缺金币时提示差额并保留商品", async ({ page, isMobile }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.addNormal();
    window.__NS.skipToShop();
    const r = g.run!;
    delete r.trackedRecipe;
    r.shopOffers = [{ kind:"weapon", id:"plasma", grade:0, stat:"damage" }];
    g.renderShop();
  });
  const offer = page.locator('.shop-offer[data-arg="plasma"]');
  const buy = offer.locator(".buy-btn");
  const press = () => isMobile ? buy.tap() : buy.click();
  await expect(offer.locator(".supply-type")).toContainText("普通");
  await expect(offer.locator(".tracked-part")).toHaveCount(0);
  await expect(offer.locator(".upgrade-gun")).toBeDisabled();
  await expect(buy).toContainText("加装");
  await expect(buy).toBeEnabled();
  await expect(buy).not.toHaveClass(/unavailable/);
  // 检查真实计算出的操作色，避免普通品质的灰色或未追踪样式覆盖可用按钮。
  await expect(buy).toHaveCSS("background-color", "rgb(252, 238, 10)");
  const price = Number((await offer.locator(".stock-price").innerText()).trim());
  expect(price).toBeGreaterThan(3);
  const setGold = (amount:number) => page.evaluate(gold => {
    const g = window.__NS.game;
    g.run!.gold = gold;
    g.renderShop();
  }, amount);
  const state = () => page.evaluate(() => {
    const r = window.__NS.game.run!;
    return { gold:r.gold, sold:!!r.shopOffers[0].sold,
      guns:r.segs.filter(s=>s.weaponId==="plasma").map(s=>[s.grade,s.weaponLv]) };
  });
  await setGold(price-3);
  await expect(buy).toHaveClass(/unavailable/);
  await expect(buy).toContainText("差 3 金币");
  await press();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("金币不足");
  await expect(dialog).toContainText("购买等离子球还差 3 金币");
  expect(await state()).toEqual({ gold:price-3, sold:false, guns:[] });
  await dialog.locator('[data-act="closeAlert"]').click();
  await setGold(price);
  await expect(buy).not.toHaveClass(/unavailable/);
  await press();
  await expect(buy).toBeDisabled();
  expect(await state()).toEqual({ gold:0, sold:true, guns:[[0,1]] });
});

test("主武器满位时可继续强化同款同品质武器，买新品提示去编组，卖出后能换装", async ({ page, isMobile }) => {
  const next = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    for (const id of g.unlockedWeapons()) {
      if (g.armoryFull()) break;
      if (!r.segs.some(s => s.weaponId === id)) g.grantTestGun(id, 1);
    }
    g.addNormal();
    const extra = g.unlockedWeapons().find(id => !r.segs.some(s => s.weaponId === id))!;
    window.__NS.skipToShop();
    r.shopOffers = [{kind:"weapon",id:"blaster"},{kind:"weapon",id:extra},{kind:"support",id:"medic"}];
    g.renderShop();
    return extra;
  });
  const press = (selector: string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  const buy = `.shop-offer[data-arg="${next}"] .buy-btn`;
  await expect(page.locator(".shop-head .alert")).toBeVisible();
  await expect(page.locator('.shop-offer[data-arg="blaster"] .upgrade-gun')).toContainText("升级");
  const gold = await page.evaluate(() => window.__NS.game.run!.gold);
  await press(buy);
  await expect(page.getByRole("dialog")).toContainText("主武器位已满");
  await expect(page.getByRole("dialog")).toContainText("合体");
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
  await expect(page.locator(".shop-body > :not(.dispatch)")).toHaveCount(2);
  await expect(page.locator(".station-links .bench-open")).toBeInViewport();
  await expect(page.locator(".station-links [data-act=openService]")).toContainText("1 节离线");
  await expect(page.locator(".lock-btn")).toHaveCount(0);
  await page.locator("[data-act=openBench]").click();
  await expect(page.locator(".shop-body > :not(.dispatch)")).toHaveCount(1);
  await expect(page.locator(".station-slot.para")).toContainText("离线");
  await expect(page.locator(".station-slot.para .slot-durability")).toHaveAccessibleName(/耐久 0.+护盾 0/);
  await page.keyboard.press("Escape");
  await page.locator("[data-act=openFusion]").click();
  await expect(page.locator(".shop-body")).toContainText("超级武器");
  await page.locator("[data-act=closeBench]").click();
  await page.locator("[data-act=openService]").click();
  await expect(page.locator(".shop-body > :not(.dispatch)")).toHaveCount(2);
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
    // 满位不再保证首张为已持有型号。单独固定余额不足场景的可升级商品。
    const g=window.__NS.game;
    g.run!.gold = 0;
    g.run!.shopOffers = [{kind:"weapon",id:"blaster",grade:0,stat:"damage"}];
    g.renderShop();
  });
  await page.locator('.shop-offer[data-arg="blaster"] .upgrade-gun').click();
  await expect(page.getByRole("dialog")).toContainText("金币不足");
  await page.locator("[data-act=closeAlert]").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("同型号两种品质同台，升级和加装独立选择，满装可合成且续局保留",async({page})=>{
  const layout=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.addNormal();g.addNormal();
    window.__NS.skipToShop();
    r.shopOffers=[
      {kind:"weapon",id:"blaster",grade:0,stat:"damage"},
      {kind:"weapon",id:"blaster",grade:3,stat:"range"},
      {kind:"weapon",id:"blaster",grade:0,stat:"rate"},
    ];
    g.renderShop();
    return r.gold;
  });
  const cards=page.locator(".shop-offer");
  await expect(cards.nth(0).locator(".upgrade-gun")).toContainText("火力强化");
  await expect(cards.nth(1).locator(".upgrade-gun")).toContainText("射程延伸");
  await expect(cards.nth(0)).not.toContainText("伤害 +14%");
  await expect(cards.nth(1)).not.toContainText("射程 +32%");
  await cards.nth(0).locator(".inspect-btn").click();
  await expect(page.locator("#inspectLayer")).toContainText("伤害 +14%");
  await page.locator("[data-act=inspectClose]").click();
  await expect(cards.nth(1).locator(".buy-btn")).toContainText("额外加装");
  await cards.nth(1).locator(".inspect-btn").click();
  await expect(page.locator("#inspectLayer")).toContainText("传奇");
  await expect(page.locator("#inspectLayer")).toContainText("射程 +32%");
  await page.locator("[data-act=inspectClose]").click();
  const read=()=>page.evaluate(()=>window.__NS.game.run!.segs.filter(s=>s.weaponId).map(s=>[s.grade,s.copies,s.weaponLv,s.mods?.damage??0,s.mods?.range??0]));
  await cards.nth(1).locator(".upgrade-gun").click();
  expect(await read()).toEqual([[0,1,2,0,32]]);
  await expect(cards.nth(1).locator(".buy-btn")).toBeDisabled();
  await page.evaluate(()=>window.__NS.game.undoShop());
  expect(await page.evaluate(()=>window.__NS.game.run!.gold)).toBe(layout);
  await cards.nth(0).locator(".buy-btn").click();
  expect(await read()).toEqual([[0,1,1,0,0],[0,1,1,0,0]]);
  await expect(cards.nth(0).locator(".upgrade-gun")).toBeDisabled();
  const gun=cards.nth(2);
  await gun.locator(".gun-target").click();
  await expect(gun.locator(".gun-target")).toContainText("第 2 节");
  await gun.locator(".upgrade-gun").click();
  expect(await page.evaluate(()=>window.__NS.game.run!.segs.map(s=>s.mods?.rate??0))).toEqual([0,0,4,0]);
  await page.evaluate(()=>window.__NS.game.undoShop());
  await cards.nth(1).locator(".buy-btn").click();
  expect(await read()).toEqual([[0,1,1,0,0],[0,1,1,0,0],[3,1,1,0,0]]);
  await expect(gun).toContainText("合成优秀");
  await gun.locator(".buy-btn").click();
  expect(await read()).toEqual([[1,1,1,0,0],[3,1,1,0,0]]);
  const summary=await page.evaluate(()=>{
    const g=window.__NS.game;
    const saved=g.save.resume()!.run;
    const fx=(g.hullFx as unknown as {fits:Map<number,{age:number;action:string}>}).fits;
    const fit=fx.get(g.run!.segs[1].id)!;
    const age=fit.age;
    g.startWave();
    g.updatePlay(.035);
    g.renderWorld();
    return [fit.action,age,fit.age,saved.segs.map(s=>s.grade??-1),saved.shopOffers.map(c=>!!c.sold)];
  });
  expect(summary.slice(0,2)).toEqual(["merge",0]);
  expect(summary[2]).toBeGreaterThan(0);
  expect(summary[3]).toEqual([-1,1,-1,3]);
  expect(summary[4]).toEqual([true,true,true]);
});

test("同品质双炮独立开火、读档后仍是双炮，未持有武器禁止升级",async({page})=>{
  const got=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.addNormal();
    window.__NS.skipToShop();
    r.shopOffers=[{kind:"weapon",id:"blaster",grade:0,stat:"rate"},{kind:"weapon",id:"shotgun",grade:1,stat:"damage"}];
    g.renderShop();
    g.dispatchAct("upgradeW","shotgun");
    const left=r.gold;
    g.dispatchAct("buyW","blaster");
    const saved=g.save.resume()!;
    g.startRun(saved);
    const weapons=g.run!.segs.filter(s=>s.weaponId==="blaster");
    g.startWave();
    g.input.touchAim=0;
    g.input.touchAiming=true;
    g.settings.touchAutoAttack=false;
    for(const s of weapons) s.cd=0;
    g.bullets=[];
    g.updateWeapons(.01);
    return [left,weapons.length,g.bullets.filter(b=>b.src==="blaster").length];
  });
  expect(got).toEqual([999,2,2]);
});

test("一节开局先开箱只强化，吃够四个零件再开箱才装第二把",async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.lootRng=()=>0;
    const grab=(kind:"gem"|"crate",v:number)=>g.collect({x:0,y:0,kind,v});
    const snap=()=>[r.segs.length-1,g.armoryUsed(),r.segs[1].weaponLv,r.score];
    const start=snap();
    grab("gem",3);grab("crate",1);
    const early=snap();
    grab("gem",1);
    const grown=snap();
    grab("crate",1);
    const equipped=snap();
    const second=r.segs[2];
    g.breakSeg(second);
    g.renderWorld();
    return {start,early,grown,equipped,offline:second.paralyzed,blocked:!g.canMountBody()};
  });
  expect(data).toEqual({start:[1,1,1,0],early:[1,1,2,3],grown:[2,1,2,0],equipped:[2,2,2,0],offline:true,blocked:true});
});
