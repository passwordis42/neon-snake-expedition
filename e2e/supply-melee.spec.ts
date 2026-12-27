import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    Object.assign(g.save.data.stats, { bestWave:20, runs:1 });
    g.save.data.tailResearch = ["lance", "saber"];
    g.save.data.meta.supply = 2;
    g.save.persist();
    g.startRun();
    g.startWave();
    for (let i=g.run!.segs.length;i<5;i++) g.addNormal();
    g.run!.gold = 200;
    g.run!.wave = 2;
    g.terrain.walls = [];
    g.enemies = [];
    g.renderHud();
    g.syncTouchChrome();
  });
});

test("竖屏补给首屏可选三件，滚到第五件购买时底栏保持可用", async ({page,isMobile}) => {
  const viewport=page.viewportSize()!;
  test.skip(!isMobile || viewport.width>viewport.height);
  await page.evaluate(()=>{
    window.__NS.skipToShop();
    const g=window.__NS.game;
    g.run!.shopOffers=[
      {kind:"weapon",id:"shotgun"}, {kind:"mod",id:"reach"}, {kind:"mod",id:"speed"},
      {kind:"support",id:"medic"}, {kind:"mod",id:"power"},
    ];
    g.renderShop();
  });
  const items=page.locator(".supply-card .buy-btn");
  const next=page.locator(".shop-footer [data-act=nextWave]");
  await expect(items).toHaveCount(5);
  for(const [width,height] of [[320,568],[375,667],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.locator(".shop-body").evaluate(el=>{ el.scrollTop=0 });
    for(let i=0;i<3;i++) await expect(items.nth(i)).toBeInViewport({ratio:.99});
    await expect(next).toBeInViewport({ratio:.99});
    expect(await page.locator(".shop-body").evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0);
    const before=await next.boundingBox();
    await items.last().scrollIntoViewIfNeeded();
    await expect(items.last()).toBeInViewport({ratio:.99});
    expect(await next.boundingBox()).toEqual(before);
  }
  await items.last().tap();
  await expect(items.last()).toContainText("已购入");
  await page.locator(".shop-footer [data-act=undoShop]").tap();
  await expect(items.last()).toBeEnabled();
});

test("补给扩容五张，整排付费刷新，编组返回和续局不重发", async ({page,isMobile}) => {
  await page.evaluate(() => window.__NS.skipToShop());
  const read = () => page.evaluate(() => {
    const r = window.__NS.game.run!;
    // 同型号允许不同品质和词条，完整牌面才是可比较的商品。
    const hand=r.shopOffers.map(c=>c.kind==="weapon" ? [c.kind,c.id,c.grade,c.stat].join("/") : c.kind+"/"+c.id);
    return {gold:r.gold,n:r.shopRerollN,hand,seed:r.shopModSeed};
  });
  const press = (selector:string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  const first = await read();
  expect(new Set(first.hand).size).toBe(5);
  await expect(page.locator(".supply-card")).toHaveCount(5);
  await press('[data-act="rerollShop"]');
  const next = await read();
  expect(next).toMatchObject({gold:195,n:1});
  expect(next.hand).toHaveLength(5);
  expect(next.hand).not.toEqual(first.hand);
  expect(next.hand.filter(c=>!c.startsWith("weapon/")).some(c=>first.hand.includes(c))).toBe(false);
  await press('[data-act="openBench"]');
  await page.keyboard.press("KeyR");
  await press('[data-act="closeBench"]');
  expect(await read()).toEqual(next);
  await page.keyboard.down("KeyR");
  await page.keyboard.down("KeyR");
  await page.keyboard.up("KeyR");
  const last = await read();
  expect(last).toMatchObject({gold:187,n:2});
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.startRun(g.save.resume());
  });
  expect(await read()).toEqual(last);
  await expect(page.locator(".supply-card")).toHaveCount(5);
});

test("已研发多把尾武时，货架只升级出击装备，买后保留原位，撤销还原等级与金币", async ({page,isMobile}) => {
  await page.evaluate(() => {
    window.__NS.skipToShop();
    const g=window.__NS.game;
    g.run!.shopOffers=[{kind:"mod",id:"speed"},{kind:"mod",id:"power"}];
    g.renderShop();
    g.dispatchAct("fitTail","saber");
    g.dispatchAct("modTail","lance");
  });
  const read = () => page.evaluate(() => {
    const r=window.__NS.game.run!;
    return [r.gold,r.tail!.id,r.tail!.speed,r.tail!.power,...r.shopOffers.map(c=>!!c.sold)];
  });
  const press = (selector:string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  expect(await read()).toEqual([200,"blade",0,0,false,false]);
  await expect(page.locator(".tail-offer .offer-notes")).toHaveText(["双月尾刃","双月尾刃"]);
  await expect(page.locator('[data-act="fitTail"]')).toHaveCount(0);
  await press('[data-act="modTail"][data-arg="speed"]');
  expect(await read()).toEqual([186,"blade",1,0,true,false]);
  const summary=page.locator(".tail-summary");
  await expect(summary).not.toContainText("次/秒");
  if (isMobile) await summary.tap();
  else await summary.hover();
  await expect(page.locator("#inspectLayer .inspect-card")).toContainText("2.7 次/秒");
  if (isMobile) await press(".inspect-close");
  await press('[data-act="modTail"][data-arg="power"]');
  expect(await read()).toEqual([172,"blade",1,1,true,true]);
  await expect(page.locator(".supply-card .buy-btn:disabled")).toHaveCount(2);
  await press('[data-act="undoShop"]');
  expect(await read()).toEqual([186,"blade",1,0,true,false]);
});

test("右键或 E 仅按下时出招，长按与冷却期输入不会连发，移速和瞄准不受影响", async ({page,isMobile}) => {
  test.skip(isMobile);
  const {width,height}=page.viewportSize()!;
  await page.mouse.move(width*.7,height*.5);
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.run!.tail!.id="disc";
    g.terrain.barrels=[];
    g.hazards=[];
    g.updateEnemies=()=>{};
    g.renderHud();
  });
  const tick = (steps:number) => page.evaluate(n=>{
    const g=window.__NS.game, h=g.run!.segs[0];
    let speed=0;
    for(let i=0;i<n;i++){
      const {x,y}=h;
      g.updatePlay(1/60);
      speed=Math.hypot(h.x-x,h.y-y);
    }
    g.renderHud();
    return {speed,shots:g.bullets.filter(b=>b.src==="tail_blade").length,aim:g.manualAim(),coil:g.input.coiling};
  },steps);
  const normal=await tick(2);
  const button=page.locator("#tailBtn");
  expect(normal.shots).toBe(0);
  await expect(button).toBeEnabled();
  await page.mouse.down({button:"right"});
  await expect(button).toBeDisabled();
  await expect(button).toHaveAccessibleName(/折返飞轮.*出招中/);
  await page.keyboard.press("KeyE");
  await page.mouse.move(width*.65,height*.8);
  const active=await tick(21);
  expect(active.coil).toBe(false);
  expect(active.aim).not.toEqual(normal.aim);
  expect(active.shots).toBeGreaterThanOrEqual(1);
  expect(active.speed / normal.speed).toBeCloseTo(1);
  await tick(50);
  await expect(button).toHaveAccessibleName(/折返飞轮.*秒/);
  await tick(165);
  await expect(button).toBeEnabled();
  await page.mouse.up({button:"right"});
  await page.keyboard.press("KeyE");
  await expect(button).toHaveAccessibleName(/折返飞轮.*出招中/);
});

test("右杆瞄准不触发尾技，独立触屏按钮单次投轮", async ({page,isMobile,browserName}) => {
  test.skip(!isMobile || browserName!=="chromium");
  const {width,height}=page.viewportSize()!;
  const cdp=await page.context().newCDPSession(page);
  const right={id:2,x:Math.round(width*.73),y:Math.round(height*.5)};
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.tail!.id="disc";
    g.hazards=[];
    g.terrain.barrels=[];
  });
  const tick = (steps:number) => page.evaluate(n=>{
    const g=window.__NS.game,h=g.run!.segs[0];
    let speed=0;
    for(let i=0;i<n;i++){
      const {x,y}=h;
      g.updatePlay(1/60);
      speed=Math.hypot(h.x-x,h.y-y);
    }
    g.renderHud();
    g.syncTouchChrome();
    return {speed,aim:g.input.touchAim,held:g.input.touchAiming,shots:g.bullets.filter(b=>b.src==="tail_blade").length};
  },steps);
  const initial=await tick(2);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[right]});
  const held=await tick(20);
  expect(held.speed/initial.speed).toBeCloseTo(1);
  expect(held.held).toBe(true);
  expect(held.shots).toBe(0);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...right,y:right.y+55}]});
  expect(await tick(1)).toMatchObject({held:true,aim:Math.PI/2});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  expect(await tick(10)).toMatchObject({held:false,aim:Math.PI/2,shots:0});
  const button=page.locator("#tailBtn");
  await expect(button).toBeInViewport();
  await button.tap();
  await expect(button).toBeDisabled();
  const cast=await tick(16);
  expect(cast.held).toBe(false);
  expect(cast.shots).toBeGreaterThan(0);
});
