import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { MOVE } from "../src/config/movement";
import { STRIKE } from "../src/config/coil";
import { DASH_GHOST } from "../src/config/r11";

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
    g.run!.heading = g.aimSmooth = 0;
    g.pickups = [];
    g.hazards = [];
    g.gizmos = [];
    g.enemies = [];
    g.terrain = { chapter: 0, walls: [], pools: [], tufts: [], caves: [], rocks: [], barrels: [], grid: new Map() };
    const head = g.run!.segs[0];
    g.cam.x = head.x = 1300;
    g.cam.y = head.y = 1200;
    g.resetTrail();
    g.renderHud();
    g.syncTouchChrome();
  });
});

test("空格与触屏冲刺均提速，真实残影位于两侧，耗尽能量、松手或减弱动态会收起", async ({page, isMobile}) => {
  const cdp = isMobile ? await page.context().newCDPSession(page) : null;
  if (cdp) {
    const b = (await page.locator("#boostBtn").boundingBox())!;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
  } else await page.keyboard.down("Space");
  const dash = await page.evaluate(() => {
    const g = window.__NS.game;
    const head = g.run!.segs[0];
    const from = head.x;
    for (let i = 0; i < 30; i++) g.updatePlay(1 / 60);
    g.renderHud();
    g.renderWorld();
    g.app.render();
    return {
      distance: head.x - from,
      ghosts: g.dashWake.layer.children.map(s => ({ behind: head.x - s.x, side: s.y - head.y, alpha: s.alpha })),
    };
  });
  expect(dash.distance).toBeCloseTo(MOVE.dashSpeed / 2);
  const jets = dash.ghosts.filter(p => Math.abs(p.side) > 1);
  expect(jets).toHaveLength(DASH_GHOST.layers * 2);
  expect(dash.ghosts.length).toBeGreaterThan(jets.length);
  expect(jets.every(p => p.behind > 28 && Math.abs(p.side) > 22 && p.alpha > 0.2)).toBe(true);
  await expect(page.locator(".hud-dash.running")).toContainText("冲刺中");
  if (isMobile) await expect(page.locator("#boostBtn.running")).toHaveText("冲刺中");
  const faded = await page.evaluate(() => {
    const g = window.__NS.game;
    g.settings.reduceMotion = true;
    g.updatePlay(0.02);
    g.renderWorld();
    const reduced = [g.dashHeld, g.dashWake.layer.children.length];
    g.settings.reduceMotion = false;
    g.run!.energy = 0;
    g.updatePlay(0.02);
    g.renderWorld();
    g.renderHud();
    const passive = g.dashWake.layer.children;
    const ended = [g.dashHeld, passive.length > 0 && passive.every(s => s.y === g.run!.segs[0].y)];
    g.ghosts.forEach(p => p.t = 0.01);
    g.updatePlay(0.02);
    g.renderWorld();
    return [reduced, ended, g.dashWake.layer.children.length];
  });
  expect(faded).toEqual([[true, 0], [false, true], 0]);
  await expect(page.locator(".hud-dash.locked")).toContainText("冲刺恢复");
  if (cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  else await page.keyboard.up("Space");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.energy = 100;
    g.updatePlay(0.02);
    return g.dashHeld;
  })).toBe(false);
});

test("28 节长蛇收拢后立即松开，整条蛇越过起点，冲到末尾平滑减速", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const R = g.run!;
    while (R.segs.length < 29) g.addNormal();
    R.segs[10].kind = "ultimate";
    const head = R.segs[0], tail = R.segs.at(-1)!;
    g.input.coil("key");
    for (let i = 0; i < 24 && g.coil.s.phase !== "hold"; i++) g.updatePlay(1 / 60);
    const from = head.x;
    const charge = g.coil.s.charge;
    g.input.coiling = false;
    let before = from;
    for (let i = 0; i < 120; i++) {
      before = head.x;
      g.updatePlay(1 / 60);
      if (g.coil.s.phase === "idle") break;
    }
    return {
      charge, phase: g.coil.s.phase, span: head.x - tail.x,
      tailClearance: tail.x - tail.radius - from - head.radius,
      speed: (head.x - before) * 60,
    };
  });
  expect(result.phase).toBe("idle");
  expect(result.charge).toBe(0);
  expect(result.span).toBeCloseTo(34 + 26 * 28 + 36);
  expect(result.tailClearance).toBeGreaterThanOrEqual(STRIKE.clearance - 0.01);
  expect(result.speed).toBeCloseTo(MOVE.baseSpeed, -1);
});

test("满蓄力高速出击会命中沿途敌人并在坚固岩体前停住", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const head = g.run!.segs[0];
    g.input.coil("key");
    for (let i = 0; i < 24 && g.coil.s.phase !== "hold"; i++) g.updatePlay(1 / 60);
    const wall = { id: 1, x: head.x + 315, y: head.y - 120, w: 15, h: 240, hp: 100, maxHp: 100, shakeT: 0, indestructible: true };
    g.terrain.walls.push(wall);
    const e = g.spawnEnemy("grunt", false, { x: head.x + 152, y: head.y })!;
    e.armT = 0;
    e.hp = e.maxHp = 1000;
    g.coil.s.charge = 1;
    g.input.coiling = false;
    // 低帧率下一次位移可越过一个完整敌人和薄墙。
    for (let i = 0; i < 8; i++) {
      g.updatePlay(1 / 15);
      if (g.coil.s.phase === "idle") break;
    }
    return { hit: g.coil.hits.has(e.id), phase: g.coil.s.phase, wall: wall.hp, gap: wall.x - head.radius - head.x };
  });
  expect(result).toMatchObject({ hit: true, phase: "idle", wall: 100 });
  expect(result.gap).toBeCloseTo(0, 1);
});
