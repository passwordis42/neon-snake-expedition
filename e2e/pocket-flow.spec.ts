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
  await expect(page.locator(".hud-tc .objective")).toHaveText("撤离倒计时 60 秒");
  await expect(page.locator(".hud-tc")).not.toContainText("增援剩余");
  await expect(page.locator(".hud-tc")).toContainText("返回原波");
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
  await expect(page.locator(".hud-tc")).toContainText("增援停止，清掉剩余敌人");
  await expect(page.locator(".hud-tc .objective")).toHaveText("撤离倒计时 28 秒");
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
    g.updatePocket(59);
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

test("四种异界共用 60 秒实战上限，撤退不算击杀，保留完整 3 秒拾取期", async ({ page }) => {
  const out = await page.evaluate(() => {
    const g = window.__NS.game;
    const results = [];
    for (const room of ["trial", "orchard", "treasure", "cursed"] as const) {
      const r = g.run!;
      g.waveT = 17;
      g.enterPocket(room);
      g.updatePocket(10);
      g.flight.skip();
      g.skipBossCutin();
      const p = g.pocket!;
      g.spawnEnemy("goldbug");
      const items = g.pickups.length, kills = r.kills, bosses = r.bosses;
      g.togglePause();
      g.updatePocket(10);
      g.togglePause();
      r.pendingLv = 1;
      g.openLevelUp();
      g.updatePocket(10);
      g.dispatchAct("lvSkip", "");
      const frozen = p.timeLeft;
      g.updatePocket(45);
      g.showInspect("weapon", "blaster", true);
      g.updatePocket(14);
      g.renderHud();
      const before = [p.timeLeft, g.phase, g.enemies.some(e => !e.dead),
        document.querySelector(".hud-tc")!.textContent!.includes("即将撤退")];
      g.updatePocket(1);
      g.renderHud();
      g.renderWorld();
      g.app.render();
      if (g.inspectHtml) throw Error("撤军时仍然遮挡倒计时");
      const tag = document.querySelector(".objective")!.textContent;
      const after = [g.enemies.length, g.bossParts.length, g.strikes.length, g.zones.length,
        g.spirals.length, g.bullets.length, g.pickups.length - items, r.kills - kills, r.bosses - bosses, !!r.reward];
      g.updatePocket(2);
      const last = p.returnT;
      g.updatePocket(1);
      results.push({room, frozen, before, tag, after, last, back:[g.flight.active, g.phase, g.waveT, !!g.pocket, !!r.reward]});
      g.flight.skip();
    }
    return results;
  });
  for (const r of out) {
    expect(r, r.room).toMatchObject({
      frozen:60, before:[1, "cleanup", true, true], after:[0,0,0,0,0,0,0,0,0,false],
      tag:r.room === "cursed" ? "首领撤退 · 3秒" : "敌军撤退 · 3秒",
      last:1, back:[true, "fight", 17, false, false],
    });
  }
});

test("从补给站进入深渊，未击杀首领超时直接打下一波", async ({page}) => {
  const back = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    g.enterPocket("cursed","wave");
    g.flight.skip();
    g.skipBossCutin();
    g.updatePocket(60);
    g.renderHud();
    const hint = document.querySelector(".objective-hint")!.textContent;
    g.updatePocket(3);
    g.flight.skip();
    return [hint, g.phase, r.wave, g.waveT, !!g.pocket, r.bosses, r.pendingLv, !!r.reward];
  });
  expect(back).toEqual(["拾取掉落后开始下一波", "fight", 2, 0, false, 0, 0, false]);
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

test("深渊的最后一帧只推进剩余时间，拾取打开升级时已经撤军，清场仍有五秒", async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.enterPocket("cursed");
    g.flight.skip();
    g.skipBossCutin();
    const r=g.run!, start=r.runT, pk=g.pocket!;
    pk.timeLeft=.005;
    g.updatePickups=()=>{
      r.pendingLv=1;
      g.openLevelUp();
    };
    g.updatePlay(.05);
    const atTimeout=[g.state,pk.retreat,pk.returnT,g.enemies.length,r.bosses];
    g.dispatchAct("lvSkip","");
    g.updatePocket(3);
    g.flight.skip();
    g.enterPocket("trial");
    g.flight.skip();
    g.pocket!.timeLeft=.005;
    g.enemies=[];
    g.updatePocket(.005);
    return {elapsed:r.runT-start,atTimeout,clear:g.pocket!.returnT};
  });
  expect(result.elapsed).toBeCloseTo(.005,5);
  expect(result.atTimeout).toEqual(["ui","boss",3,0,0]);
  expect(result.clear).toBe(5);
});
