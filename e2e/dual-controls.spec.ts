import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    const head = g.run!.segs[0];
    g.cam.x = head.x;
    g.cam.y = head.y;
    g.renderHud();
    g.syncTouchChrome();
  });
});

test("鼠标相对蛇头瞄准，转向只跟随键盘，暂停后不会留下按键", async ({ page, isMobile }) => {
  test.skip(isMobile);
  const { width, height } = page.viewportSize()!;
  const zoom = await page.evaluate(() => {
    const g = window.__NS.game;
    g.cam.x -= 38;
    return g.zoom;
  });
  await page.mouse.move(width / 2 + 140, height / 2);
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [g.manualAim(), g.manualAimDistance(), g.input.desiredHeading()];
  });
  const [angle, distance, movement] = await read();
  expect(angle).toBeCloseTo(0);
  expect(distance).toBeCloseTo(140 / zoom - 38);
  expect(movement).toBeNull();
  await page.keyboard.down("KeyW");
  expect((await read())[2]).toBeCloseTo(-Math.PI / 2);
  await page.mouse.move(width / 2 - 130, height / 2);
  expect((await read())[0]).toBeCloseTo(Math.PI);
  expect((await read())[2]).toBeCloseTo(-Math.PI / 2);
  await page.keyboard.up("KeyW");
  await page.keyboard.down("ArrowDown");
  expect((await read())[2]).toBeCloseTo(Math.PI / 2);
  await page.keyboard.press("Escape");
  expect(await read()).toEqual([null, null, null]);
});

test("左右半屏同时拖动可越过中线，左杆推满自动加速，大招特写不夺取摇杆", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium");
  const { width, height } = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  const left = { id: 1, x: Math.round(width * .23), y: Math.round(height * .5) };
  const right = { id: 2, x: Math.round(width * .77), y: Math.round(height * .5) };
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return {
      aim: g.manualAim(), distance: g.manualAimDistance(), move: g.input.desiredHeading(),
      boost: g.input.dashing, live: document.querySelectorAll(".combat-stick.live").length,
    };
  });
  expect(await read()).toEqual({ aim: null, distance: null, move: null, boost: false, live: 0 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [left, right] });
  const up = { ...left, y: left.y - 28 }, across = { ...right, x: width * .4 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [up, across] });
  const after = await read();
  expect(after.aim).toBeCloseTo(Math.PI);
  expect(after.move).toBeCloseTo(-Math.PI / 2);
  expect(after).toMatchObject({ live: 2, distance: null, boost: false });
  await expect(page.locator("#boostBtn, #coilBtn, #skillArc")).toHaveCount(0);
  const boost = { ...up, y: left.y - 66 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [boost, across] });
  expect(await read()).toEqual({ ...after, boost: true });
  await page.evaluate(() => {
    const g = window.__NS.game, h = g.run!.segs[0];
    g.run!.ult = 100;
    const target = g.spawnEnemy("grunt", false, { x: h.x + 140, y: h.y })!;
    target.hp = target.maxHp = 1000;
    target.armT = 0;
    g.updatePlay(1 / 60);
    g.syncTouchChrome();
  });
  await expect(page.locator("#cutinBanner")).toBeHidden();
  await page.keyboard.press("KeyQ");
  await expect(page.locator("#cutinBanner")).toBeVisible();
  expect(await read()).toEqual({ ...after, boost: true });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect(await read()).toEqual({ ...after, boost: false, move: null, live: 0 });
});

test("移动中用第二触点放大招，划过大招键不会误触", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium");
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.ult = 100;
    g.renderHud();
  });
  const btn = page.locator("#ultBtn");
  await expect(btn).toBeEnabled();
  const box = (await btn.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  const button = { id:2, x:box.x + box.width/2, y:box.y + box.height/2 };
  const left = { id:1, x:width*.22, y:height*.55 };
  const right = { id:2, x:width*.77, y:height*.5 };
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[right] });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[button] });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  await expect(page.locator("#cutinBanner")).toBeHidden();
  const aim = () => page.evaluate(() => window.__NS.game.manualAim());
  const before = await aim();
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[left] });
  const moved = { ...left, y:left.y-40 };
  await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[moved] });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[moved,button] });
  await expect(page.locator("#stick.live")).toBeVisible();
  await expect(page.locator("#aimStick.live")).toHaveCount(0);
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  await expect(page.locator("#cutinBanner")).toBeVisible();
  expect(await aim()).toBe(before);
  expect(await page.evaluate(() => window.__NS.game.run!.ult)).toBe(0);
});

test("右半屏点按朝该点开火，松手保持方向，UI 点按不改瞄准，暂停清除双杆", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium");
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width / 2 + 76, height / 2 - 44);
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [g.manualAim(), g.manualAimDistance(), g.input.stickActive];
  });
  const tapped = await read();
  expect(tapped[0]).toBeCloseTo(Math.atan2(-44, 76));
  expect(tapped.slice(1)).toEqual([null, false]);
  await page.locator("#stick").tap();
  expect(await read()).toEqual(tapped);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [
    { id: 1, x: width * .25, y: height * .48 }, { id: 2, x: width * .75, y: height * .47 },
  ] });
  await expect(page.locator(".combat-stick.live")).toHaveCount(2);
  await page.evaluate(() => window.__NS.game.togglePause());
  await expect(page.locator(".combat-stick.live")).toHaveCount(0);
  expect(await read()).toEqual([null, null, false]);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
});

test("两指持续操作，外圈加速，回中蓄力，朝新方向推出冲刺，右手不中断", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const cdp = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize()!;
  const left = { id: 1, x: Math.round(width * .25), y: Math.round(height * .6) };
  const right = { id: 2, x: Math.round(width * .75), y: Math.round(height * .6) };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [left, right] });
  const move = async (dx: number, dy: number) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
      { ...left, x: left.x + dx, y: left.y + dy }, { ...right, x: right.x + 48 },
    ] });
  };
  const step = (frames: number) => page.evaluate(n => {
    const g = window.__NS.game;
    for (let i = 0; i < n; i++) g.updatePlay(1/60);
    g.renderHud();
    return {
      boost: g.dashHeld, phase: g.coil.s.phase, angle: g.coil.aim, aim: g.manualAim(),
      x: g.run!.segs[0].x, y: g.run!.segs[0].y, mode: g.input.stickMode,
    };
  }, frames);
  await move(65,0);
  expect(await step(2)).toMatchObject({ boost:true, phase:"idle", aim:0 });
  await move(30,0);
  expect(await step(2)).toMatchObject({ boost:false, phase:"idle", aim:0 });
  await move(0,0);
  await step(4);
  await move(-30,0);
  expect(await step(12)).toMatchObject({ boost:false, phase:"idle" });
  await move(0,0);
  expect(await step(15)).toMatchObject({ boost:false, phase:"gather", aim:0 });
  await expect(page.locator("#stickStatus")).toHaveText("盘踞蓄力");
  expect(await step(24)).toMatchObject({ phase:"hold", mode:"coil" });
  await expect(page.locator("#stickStatus")).toHaveText("推满冲刺");
  await move(-30,0);
  const ready = await step(2);
  expect(Math.abs(ready.angle)).toBeCloseTo(Math.PI);
  await move(0,-68);
  const strike = await step(2);
  expect(strike).toMatchObject({ phase:"strike", boost:false, aim:0 });
  expect(strike.angle).toBeCloseTo(-Math.PI/2);
  expect(strike.y).toBeLessThan(ready.y);
  expect(strike.x).toBeCloseTo(ready.x);
  await expect(page.locator(".combat-stick.live")).toHaveCount(2);
  expect((await step(55)).boost).toBe(false);
  await move(25,0);
  await move(65,0);
  expect((await step(2)).boost).toBe(true);
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  expect(await step(1)).toMatchObject({ boost:false, mode:"idle", aim:0 });
});

test("盘踞蓄满直接抬手，身体自然展开，不会误冲刺", async ({page, isMobile}) => {
  test.skip(!isMobile);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{id:1,x:150,y:176}]});
  const step = (frames: number) => page.evaluate(n=>{
    const g = window.__NS.game;
    for (let i=0; i<n; i++) g.updatePlay(1/60);
    return [g.coil.s.phase,!!g.coil.unwind,g.dashHeld];
  },frames);
  expect(await step(38)).toEqual(["hold",false,false]);
  await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
  expect(await step(1)).toEqual(["idle",true,false]);
});
