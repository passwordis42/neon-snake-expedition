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
    g.run!.wave = 2;
    g.startWave();
  });
});

test("掠过裂隙和短按不进入，持续盘踞后才冻结原波并转场", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const h = g.run!.segs[0];
    g.waveT = 8;
    g.portals = [{ x: h.x, y: h.y, life: 15, type: "orchard" }];
    g.updatePickups(1);
    const passed = !g.pocket && !g.flight.active;
    g.coil.s.phase = "hold";
    g.input.coiling = true;
    g.updatePickups(.5);
    g.input.coiling = false;
    g.updatePickups(.2);
    g.input.coiling = true;
    g.updatePickups(.4);
    const cancelled = !g.pocket && !g.flight.active && g.portals[0]?.hold === .4;
    g.updatePickups(.25);
    const entered = [g.pocket?.type, g.pocket?.source, g.pocket?.waveT, g.flight.active];
    g.flight.skip();
    g.renderHud();
    return { passed, cancelled, entered };
  });
  expect(result).toEqual({ passed: true, cancelled: true, entered: ["orchard", "combat", 8, true] });
  await expect(page.locator(".hud-tc")).toContainText("增援剩余 20 秒");
  await expect(page.locator(".hud-tc")).toContainText("采集苹果回血");
});

test("异界停止增援后召回落单敌人，清场才倒数，选卡和暂停不吞拾取时间", async ({ page }) => {
  const cleanup = await page.evaluate(() => {
    const g = window.__NS.game;
    g.waveT = 12;
    g.enterPocket("trial");
    g.flight.skip();
    const h = g.run!.segs[0];
    const foe = g.spawnEnemy("goldbug")!;
    Object.assign(foe, { x: h.x + 1000, y: h.y });
    g.updatePocket(22);
    g.updatePocket(10);
    g.exitPocket();
    g.renderHud();
    return [g.phase, g.pocket?.t, g.pocket?.returnT, !g.flight.active,
      Math.hypot(foe.x - h.x, foe.y - h.y) <= 260, g.spawnEnemy("mini")];
  });
  expect(cleanup).toEqual(["cleanup", 0, undefined, true, true, null]);
  await expect(page.locator(".cleanup-count")).toContainText("剩余 1 只");
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.killEnemy(g.enemies[0]);
    g.updatePocket(.1);
    g.renderHud();
  });
  await expect(page.locator(".hud-tc")).toContainText("清场完成 · 5秒");
  const back = await page.evaluate(() => {
    const g = window.__NS.game;
    g.togglePause();
    g.updatePocket(30);
    g.togglePause();
    g.run!.pendingLv = 1;
    g.openLevelUp();
    g.updatePocket(30);
    const frozen = g.pocket?.returnT;
    g.dispatchAct("lvSkip", "");
    g.updatePocket(4);
    const last = g.pocket?.returnT;
    g.updatePocket(1);
    g.updatePocket(1);
    g.exitPocket();
    return [frozen, last, g.flight.active, g.pocket, g.phase, g.waveT, g.run!.wavesCleared, !!g.run!.reward];
  });
  expect(back).toEqual([5, 1, true, null, "fight", 12, 0, false]);
  await expect(page.locator(".map-flight")).toContainText("返回主世界");
});

test("深渊提前击杀首领后仍要击败守卫，强化只发一次", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.enterPocket("cursed");
    g.flight.skip();
    g.skipBossCutin();
    const guard = g.spawnEnemy("grunt")!;
    g.killEnemy(g.enemies.find(e => e.boss)!);
    g.updatePocket(60);
    const alive = [g.phase, !!g.pocket?.won, !guard.dead, !!g.run!.reward, g.flight.active];
    g.killEnemy(guard);
    g.updatePocket(0);
    g.updatePocket(5);
    g.exitPocket();
    g.updatePocket(5);
    return [alive, g.flight.active, g.run!.pendingLv, g.run!.wavesCleared, g.run!.reward?.pocketReturn];
  });
  expect(result).toEqual([["cleanup", true, true, false, false], true, 1, 0, "fight"]);
});

test("补给站预告裂隙目的地，返回地图时途经中心不会误入", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.chooseRoute("rift_zone");
    g.run!.pendingRift = "trial";
    g.renderShop();
  });
  await expect(page.locator(".next-zone")).toContainText("试炼之间 · 击退精英敌潮");
  await expect(page.locator('[data-act="nextWave"]')).toContainText("进入试炼之间");
  await page.locator('[data-act="leaveShop"]').click();
  await page.evaluate(() => {
    const g = window.__NS.game;
    const h = g.run!.segs[0];
    h.x = g.station.x + 200;
    g.updatePickups(.01);
    Object.assign(h, g.station);
    g.updatePickups(1);
    g.renderHud();
  });
  await expect(page.locator(".map-flight")).toHaveCount(0);
  await expect(page.locator("#nextBtn")).toContainText("进入试炼之间");
  await page.locator("#nextBtn").click();
  await expect(page.locator(".map-flight")).toContainText("试炼之间");
});
