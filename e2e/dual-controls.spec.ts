import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

async function battle(page: Page) {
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
}

test.beforeEach(async ({ page }) => battle(page));

test("鼠标准星贴合指针，震屏与边缘不偏移，离开战场恢复光标", async ({ page, isMobile }) => {
  test.skip(isMobile);
  const sight = page.locator("#mouseSight");
  const field = page.locator("#stage canvas");
  const { width, height } = page.viewportSize()!;
  const render = () => page.evaluate(() => window.__NS.game.renderWorld());
  const check = async (x: number, y: number) => {
    await page.mouse.move(x, y);
    await render();
    await expect(field).toHaveCSS("cursor", "none");
    await expect(sight).toBeVisible();
    const box = (await sight.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(56);
    expect(box.x + box.width / 2).toBeCloseTo(x, 1);
    expect(box.y + box.height / 2).toBeCloseTo(y, 1);
  };
  await check(width / 2 + 180, height / 2);
  await page.locator("#pauseBtn").hover();
  await expect(sight).toBeHidden();
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.camKick.x = 12;
    g.camKick.y = -8;
    g.zoom = 1.45;
  });
  await check(width - 5, height / 2);
  await page.mouse.down();
  await page.evaluate(() => window.__NS.game.updatePlay(1 / 60));
  await render();
  await expect(sight).toBeHidden();
  await expect(field).not.toHaveCSS("cursor", "none");
  await page.mouse.up();
  await page.evaluate(() => {
    const g = window.__NS.game;
    for (let i = 0; i < 60; i++) g.updatePlay(1 / 60);
  });
  await check(width / 2 - 180, height / 2);
  await page.keyboard.press("Escape");
  await expect(sight).toBeHidden();
  await expect(field).not.toHaveCSS("cursor", "none");
});

test("鼠标相对蛇头瞄准，转向只跟随键盘，暂停后不会留下按键", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await expect(page.locator("#coilBtn")).toBeHidden();
  await expect(page.locator("#autoAttackBtn")).toBeHidden();
  expect(await page.evaluate(() => window.__NS.game.touchAutoAttack())).toBe(false);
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
  await page.evaluate(() => window.__NS.game.renderWorld());
  await expect(page.locator("#mouseSight")).toBeHidden();
  expect(after.move).toBeCloseTo(-Math.PI / 2);
  expect(after).toMatchObject({ live: 2, distance: null, boost: false });
  await expect(page.locator("#boostBtn, #skillArc")).toHaveCount(0);
  await expect(page.locator("#coilBtn")).toBeVisible();
  const boost = { ...up, y: left.y - 76 };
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
  await page.locator("#autoAttackBtn").tap();
  await expect(page.locator("#autoAttackBtn")).toHaveAttribute("aria-pressed","false");
  await page.touchscreen.tap(width / 2 + 76, height / 2 - 44);
  const read = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [g.manualAim(), g.manualAimDistance(), g.input.stickActive];
  });
  const tapped = await read();
  expect(tapped[0]).toBeCloseTo(Math.atan2(-44, 76));
  expect(tapped.slice(1)).toEqual([null, false]);
  // 同一帧内按下再抬起可以点射，但之后不再自行开火。
  const volley = () => page.evaluate(() => {
    const g = window.__NS.game;
    g.bullets = [];
    for (const s of g.run!.segs) s.cd = 0;
    g.updateWeapons(1 / 60);
    return g.bullets.map(b => b.src);
  });
  expect(await volley()).toContain("blaster");
  expect(await volley()).toEqual([]);
  await page.locator("#stick").tap();
  expect(await read()).toEqual(tapped);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [
    { id: 1, x: width * .25, y: height * .48 }, { id: 2, x: width * .75, y: height * .47 },
  ] });
  await expect(page.locator(".combat-stick.live")).toHaveCount(2);
  expect(await volley()).toContain("blaster");
  expect(await volley()).toContain("blaster");
  await page.evaluate(() => window.__NS.game.togglePause());
  await expect(page.locator(".combat-stick.live")).toHaveCount(0);
  expect(await read()).toEqual([null, null, false]);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
});

async function finger(page: Page, selector: string, id: number) {
  const b = (await page.locator(selector).boundingBox())!;
  return { id, x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
}

async function advance(page: Page, frames: number) {
  return page.evaluate(n => {
    const g = window.__NS.game;
    for (let i = 0; i < n; i++) g.updatePlay(1 / 60);
    g.renderHud();
    return {
      boost: g.dashHeld, phase: g.coil.s.phase, angle: g.coil.aim, aim: g.manualAim(),
      x: g.run!.segs[0].x, y: g.run!.segs[0].y, move: g.input.stickActive,
      coiling: g.input.coiling, unwind: !!g.coil.unwind,
    };
  }, frames);
}

test("移动时第二触点可放尾技，瞄准滑过尾技键不误触", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium");
  const cdp = await page.context().newCDPSession(page);
  const fire = await finger(page, "#tailBtn", 2), aim = await finger(page, "#aimStick", 2);
  const button = page.locator("#tailBtn");
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[aim]});
  await cdp.send("Input.dispatchTouchEvent", {type:"touchMove", touchPoints:[fire]});
  await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd", touchPoints:[]});
  await expect(button).toBeEnabled();

  const left = await finger(page, "#stick", 1), moved = {...left, y:left.y-32};
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[left]});
  await cdp.send("Input.dispatchTouchEvent", {type:"touchMove", touchPoints:[moved]});
  await cdp.send("Input.dispatchTouchEvent", {type:"touchStart", touchPoints:[moved,fire]});
  expect(await advance(page, 1)).toMatchObject({move:true, coiling:false});
  await expect(page.locator("#aimStick.live")).toHaveCount(0);
  await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd", touchPoints:[]});
  await expect(button).toHaveAccessibleName(/尾技.*出招中/);
});

test("左杆轻点、停住和回中只控制移动，靠近外圈仍能巡航，推到边缘才加速", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const cdp = await page.context().newCDPSession(page);
  const base = await finger(page, "#stick", 1);
  const baseRadius = (await page.locator("#stick").boundingBox())!.width / 2;
  const radius = (await page.locator("#stick .stick-ring").boundingBox())!.width / 2;
  expect(radius).toBeCloseTo(baseRadius + 3, 1);
  const move = async (fraction: number) => {
    await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[
      { ...base, x:base.x + Math.round(radius * fraction) },
    ] });
    return advance(page, fraction === 0 ? 36 : 2);
  };
  await page.locator("#stick").tap();
  expect(await advance(page, 1)).toMatchObject({ phase:"idle", coiling:false });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[base] });
  expect(await advance(page, 30)).toMatchObject({ phase:"idle", boost:false, coiling:false });
  expect(await move(.92)).toMatchObject({ boost:false, phase:"idle" });
  // 实际输入取整。在新阈值两侧各留 1 像素，验证缩小外圈后的触发距离。
  expect(await move(.96 - 1 / radius)).toMatchObject({ boost:false, phase:"idle" });
  expect(await move(.96 + 1 / radius)).toMatchObject({ boost:true, phase:"idle" });
  expect(await move(1)).toMatchObject({ boost:true, phase:"idle" });
  expect(await move(.85)).toMatchObject({ boost:true });
  expect(await move(.75)).toMatchObject({ boost:false });
  expect(await move(0)).toMatchObject({ boost:false, phase:"idle", coiling:false });
  expect(await move(-1)).toMatchObject({ boost:true, phase:"idle" });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  expect(await advance(page, 1)).toMatchObject({ boost:false, phase:"idle", move:false });
});

test("左手持续移动，右手盘踞可反复改向，松开时沿最后一个方向冲刺", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const cdp = await page.context().newCDPSession(page);
  const left = await finger(page, "#stick", 1), right = await finger(page, "#coilBtn", 2);
  const moved = { ...left, x:left.x+31 };
  const up = { ...right, y:right.y-56 };
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[left] });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[moved] });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[moved, right] });
  expect(await advance(page, 1)).toMatchObject({ phase:"gather", coiling:true, move:true, aim:null });
  await expect(page.locator("#coilStatus")).toHaveText("按住蓄力");
  await expect(page.locator("#aimStick.live")).toHaveCount(0);
  await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[moved, { ...right, x:right.x-49 }] });
  const ready = await advance(page, 30);
  expect(ready.phase).toBe("hold");
  expect(Math.abs(ready.angle)).toBeCloseTo(Math.PI);
  await expect(page.locator("#coilStatus")).toHaveText("松手冲刺");
  await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[moved, up] });
  const aimed = await advance(page, 3);
  expect(aimed).toMatchObject({ phase:"hold", boost:false, coiling:true });
  expect(aimed.angle).toBeCloseTo(-Math.PI / 2);
  // 仅抬右手，左手保持在摇杆上。
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[up] });
  const strike = await advance(page, 2);
  expect(strike).toMatchObject({ phase:"strike", boost:false, coiling:false, move:true, aim:null });
  expect(strike.angle).toBeCloseTo(-Math.PI / 2);
  expect(strike.y).toBeLessThan(aimed.y);
  expect(strike.x).toBeCloseTo(aimed.x);
  await expect(page.locator("#coilStatus")).toBeEmpty();
  await expect(page.locator("#stick.live")).toBeVisible();
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
});

test("盘踞无方向、拖回按钮或手势中断时安全展开，不会误冲刺", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const cdp = await page.context().newCDPSession(page);
  const press = await finger(page, "#coilBtn", 2);
  const pull = { ...press, y:press.y-49 };
  for (const mode of ["stay","center","cancel","pause","blur"]) {
    await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[press] });
    expect((await advance(page, 30)).phase, mode).toBe("hold");
    if (mode !== "stay") await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[pull] });
    if (mode === "center") await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{ ...press, x:press.x+6 }] });
    await advance(page, 1);
    if (mode === "stay" || mode === "center") await expect(page.locator("#coilStatus")).toHaveText(mode === "center" ? "松手取消" : "拖动选向");
    if (mode === "pause") await page.evaluate(() => window.__NS.game.togglePause());
    if (mode === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await cdp.send("Input.dispatchTouchEvent", { type:mode === "cancel" ? "touchCancel" : "touchEnd", touchPoints:[] });
    if (mode === "pause" || mode === "blur") {
      await expect(page.locator(".pause-panel")).toBeVisible();
      await page.evaluate(() => window.__NS.game.togglePause());
    }
    expect(await advance(page, 1), mode).toMatchObject({ phase:"idle", unwind:true, coiling:false });
    await advance(page, 24);
  }
});

test("自动攻击默认开启，左手移动时能切换，松手与刷新不会丢失选择", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const cdp = await page.context().newCDPSession(page);
  const toggle = page.locator("#autoAttackBtn");
  await expect(toggle).toHaveAttribute("aria-pressed","true");
  const left = await finger(page,"#stick",1), tap = await finger(page,"#autoAttackBtn",2);
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[left] });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[left,tap] });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[tap] });
  await expect(toggle).toHaveAttribute("aria-pressed","false");
  expect(await advance(page, 1)).toMatchObject({ move:true, coiling:false, aim:null });
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  await battle(page);
  await expect(toggle).toHaveAttribute("aria-pressed","false");
  expect(await page.evaluate(() => window.__NS.game.touchAutoAttack())).toBe(false);
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-pressed","true");
  expect(await page.evaluate(() => window.__NS.game.touchAutoAttack())).toBe(true);
});
