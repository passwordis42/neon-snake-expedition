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
    g.startWave();
  });
});

test("超时停止刷怪，最后一只阵亡后完整拾取五秒，领奖后进入补给站", async ({ page, isMobile }) => {
  const size = page.viewportSize()!;
  const compact = isMobile && size.width > size.height;
  if (compact) await page.setViewportSize({ width: 667, height: 282 });
  const sweep = await page.evaluate(() => {
    const g = window.__NS.game;
    const h = g.run!.segs[0];
    const split = g.spawnEnemy("splitter")!;
    const summoner = g.spawnEnemy("summoner")!;
    g.portals.push({ type: "orchard", x: h.x, y: h.y, life: 5 });
    g.waveT = g.waveDur - 0.01;
    g.spawnAcc = 1;
    g.updatePlay(0.02);
    g.killEnemy(split);
    g.updateWave(11);
    g.renderHud();
    const alive = g.enemies.filter((e) => !e.dead);
    return [g.phase, g.run!.wave, g.run!.wavesCleared, alive.length, alive[0] === summoner,
      g.pocket, g.spawnEnemy("mini"), g.waveT === g.waveDur];
  });
  expect(sweep).toEqual(["cleanup", 0, 0, 1, true, null, null, true]);
  await expect(page.locator(".cleanup-count")).toContainText("剩余 1 只");
  await expect(page.locator(".route-panel")).toHaveCount(0);
  await page.evaluate(() => {
    const g = window.__NS.game;
    for (const e of g.enemies) g.killEnemy(e);
    g.updateWave(0.05);
    g.renderHud();
  });
  await expect(page.locator(".pickup-count")).toHaveText("清场完成 · 5秒");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(4.99);
    g.renderHud();
    return [g.run!.wave, g.run!.wavesCleared, g.save.resume()?.stage, g.spawnEnemy("grunt")];
  })).toEqual([0,0,"wave",null]);
  await expect(page.locator(".pickup-count")).toHaveText("清场完成 · 1秒");
  await expect(page.locator(".wave-reward")).toHaveCount(0);
  await page.evaluate(() => window.__NS.game.updateWave(.01));
  await expect(page.locator(".wave-reward .lv-card")).toHaveCount(3);
  await page.locator(".wave-reward .lv-card").first().click();
  await expect(page.locator(".shop-panel")).toBeVisible();
  await expect(page.locator(".route-panel, .route-timer, .map-flight")).toHaveCount(0);
  await expect(page.locator('[data-act="nextWave"]')).toBeInViewport();
});

test("清场后仍须领取强化，停留补给站不会自动开战", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(g.waveDur);
    g.updateWave(30);
    const pending = g.save.resume()?.stage;
    g.dispatchAct("waveReward", "0");
    const destination = g.run!.route;
    g.updateWave(30);
    return [pending, g.save.resume()?.stage, g.phase, g.state, g.run!.wave, !!destination, destination === g.run!.route, g.flight.active];
  });
  expect(result).toEqual(["waveReward","shop","rest","ui",1,true,true,false]);
  await expect(page.locator(".route-panel")).toHaveCount(0);
});

test("首领存活时不强制结束，清完小怪后留五秒拾取，再回收未捡芯片", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 4;
    g.startWave();
    g.skipBossCutin();
    g.waveT = g.waveDur;
    g.updateWave(0.01);
    const before = g.phase;
    g.spawnEnemy("grunt");
    g.killEnemy(g.enemies.find((e) => e.boss)!);
    g.updateWave(0.01);
    const clearing = [g.phase, g.state, g.run!.wavesCleared];
    for (const e of g.enemies) g.killEnemy(e);
    g.updateWave(0.01);
    g.renderHud();
    return [before, clearing, g.pickupT, g.run!.wavesCleared, g.run!.wave, g.pickups.some(p=>p.chip?.boss)];
  });
  expect(result).toEqual(["fight", ["cleanup", "play", 0], 5, 0, 4, true]);
  await expect(page.locator(".pickup-count")).toHaveText("首领击破 · 5秒");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(5);
    return [g.run!.wavesCleared, g.run!.wave, g.pickups.some(p=>p.chip?.boss)];
  })).toEqual([1,5,false]);
  await page.locator(".wave-reward .lv-card").first().click();
  await page.locator('[data-act="nextWave"]').click();
  await expect(page.locator(".map-flight")).toContainText("熔岩锻造厂");
  expect(await page.evaluate(() => Object.keys(window.__NS.game.run!.chipBag ?? {}).length)).toBeGreaterThan(0);
  await expect(page.locator(".route-panel, .chip-panel")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(page.locator(".map-flight")).toHaveCount(0);
  expect(await page.evaluate(() => window.__NS.game.input.dashing)).toBe(false);
});

test("拾取期可移动、捡金币与经验，清除弹幕并免伤，暂停与选卡不吞时间", async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, h=r.segs[0];
    const {x,y,hp,shield}=h;
    const gold=r.gold;
    g.terrain.walls=[];
    g.pickups=[{x,y,kind:"coin",v:1}];
    g.magFields.push({x,y,t:10,r:120});
    g.zones.push({x,y,r:90,dps:100,t:3,kind:"vent",color:"#ff5a22"});
    g.updateWave(g.waveDur);
    const safe=[g.pickupT,g.magFields.length,g.zones.length,g.hazards.length];
    g.hurtSeg(h,99999);
    g.updatePlay(.05);
    const moved=[Math.hypot(h.x-x,h.y-y)>0,h.hp===hp,h.shield===shield,r.gold-gold,g.pickupT];
    g.togglePause();
    g.updateWave(60);
    g.togglePause();
    g.pickups.push({x:h.x,y:h.y,kind:"gem",v:20});
    g.updatePlay(.05);
    g.updateWave(60);
    const frozen=[g.state,g.pickupT,r.pendingLv,r.wavesCleared];
    g.dispatchAct("lvSkip","");
    g.updateWave(4.95);
    g.updateWave(5);
    return {safe,moved,frozen,final:[r.wavesCleared,r.wave,g.save.resume()?.stage]};
  });
  expect(result).toEqual({safe:[5,0,0,0],moved:[true,true,true,1,4.95],frozen:["ui",4.95,1,0],final:[1,1,"waveReward"]});
});

test("最终战和无尽双首领也只在全部击破后计时，倒数不跨局", async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    return [19,29].map(w=>{
      g.startRun();
      g.run!.wave=w;
      g.startWave();
      g.skipBossCutin();
      const bosses=g.enemies.filter(e=>e.boss);
      if(bosses.length>1) g.killEnemy(bosses[0]);
      g.updateWave(.05);
      const pending=g.pickupT===undefined;
      for(const enemy of g.enemies) g.killEnemy(enemy);
      g.updateWave(.05);
      const {pickupT}=g;
      g.updateWave(4);
      const before=g.run!.wavesCleared;
      g.updateWave(1);
      const after=g.run!.wavesCleared;
      return [w,bosses.length,pending,pickupT,before,after,g.save.resume()?.stage];
    });
  });
  expect(result).toEqual([[19,1,true,5,0,1,"waveReward"],[29,2,true,5,0,1,"waveReward"]]);
});

test("最后一秒开箱触发合体会暂停拾取倒计时，完毕后继续捡物", async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, h=r.segs[0];
    r.segs.find(s=>s.weaponId)!.weaponLv=9;
    g.grantTestGun("shotgun",10);
    g.grantTestGun("tesla",10);
    g.lootRng=()=>0;
    g.pickups=[];
    g.updateWave(g.waveDur);
    g.updateWave(4);
    const gold=r.gold;
    g.pickups.push({x:h.x,y:h.y,kind:"coin",v:1});
    g.dropCrate(h.x,h.y);
    g.updatePlay(.01);
    g.updateWave(10);
    const prompt=[g.pickupT,g.assembly.active,g.pickups.length,r.wavesCleared];
    g.assembly.play(g,"stormgun");
    g.updateWave(10);
    const animation=[g.pickupT,g.assembly.active,r.wavesCleared];
    g.assembly.skip();
    g.updatePlay(.01);
    const after=[g.pickupT,r.gold-gold,g.pickups.length,r.segs.some(s=>s.weaponId==="stormgun")];
    g.updateWave(.99);
    return [prompt,animation,after,r.wavesCleared];
  });
  expect(result).toEqual([[1,true,1,0],[1,true,0],[.99,1,0,true],1]);
});
