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

test("编组以整蛇为操作面，可点选和拖动换位，武器词条随蛇节移动", async ({ page, isMobile }) => {
  if (isMobile && page.viewportSize()!.width < 500) await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    r.wave = 3;
    g.save.data.stats.bestWave = 3;
    g.save.data.meta.slots = 6;
    while (r.segs.length < 11 && g.addNormal()) {}
    Object.assign(r.segs[1], { weaponId:"blaster", kind:"weapon", mods: { damage:22, range:0, rate:0 } });
    Object.assign(r.segs[2], { weaponId:null, kind:"normal" });
    Object.assign(r.segs[3], { weaponId:null, kind:"support", support:"relay" });
    window.__NS.skipToShop();
    g.dispatchAct("openBench","");
  });
  await expect(page.locator(".bench-hint")).toContainText("点击蛇身");
  await expect(page.locator("canvas.bench-spine")).toBeVisible();
  await expect(page.locator(".bench-sprite[data-kind=head]")).toBeVisible();
  await expect(page.locator(".bench-sprite[data-unit=relay]")).toBeVisible();
  const parts = page.locator(".station-slot");
  await expect(parts).toHaveCount(11);
  const fits = await parts.evaluateAll(items => {
    const box = document.getElementById("shopSegs")!.getBoundingClientRect();
    return items.every(item => {
      const b = item.getBoundingClientRect();
      const name = item.querySelector(".bench-caption")!.getBoundingClientRect();
      const index = item.querySelector(".bench-index")!.getBoundingClientRect();
      return b.width >= 44 && b.left >= box.left && b.right <= box.right &&
        index.top >= box.top && name.bottom <= box.bottom && getComputedStyle(item).backgroundImage === "none";
    });
  });
  expect(fits).toBe(true);
  const select = (i:number) => isMobile ? parts.nth(i).tap() : parts.nth(i).click();
  await select(1);
  await expect(parts.nth(1)).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".bench-info")).toContainText("伤害 +22%");
  await expect(page.locator(".bench-info")).toContainText("需保留一把主武器");
  await expect(page.locator("[data-act=sell]")).toHaveCount(0);
  await select(2);
  await expect(parts.nth(2)).toContainText("脉冲枪");
  await expect(parts.nth(2)).toHaveClass(/boosted/);
  if (isMobile) {
    await select(2);
    await select(1);
  } else {
    await parts.nth(2).dragTo(parts.nth(1));
  }
  expect(await page.evaluate(() => window.__NS.game.run!.segs[1].mods?.damage)).toBe(22);
});

test("普通战区也跃迁，往返异界不偷走战斗时间，支持跳过与减弱动态", async ({ page, isMobile }) => {
  const flight = page.locator(".map-flight");
  const start = await page.evaluate(() => {
    const g = window.__NS.game;
    g.updateWave(g.waveDur);
    g.updateWave(5);
    g.dispatchAct("waveReward", "0");
    g.chooseRoute("repair_zone");
    g.dispatchAct("nextWave","");
    const same = g.flight.active && document.querySelector(".map-flight")?.textContent?.includes("维修空投区");
    g.flight.skip();
    g.waveT = 7;
    g.enterPocket("orchard");
    const before = g.pocket!.t;
    g.updatePocket(2);
    g.flight.step(0.3);
    return [same, g.pocket!.t === before];
  });
  expect(start).toEqual([true,true]);
  await expect(flight).toContainText("生命果园");
  await expect(flight.locator("canvas")).toBeInViewport();
  const skip = flight.getByRole("button");
  if (isMobile) await skip.tap();
  else await page.keyboard.press("Escape");
  await expect(flight).toHaveCount(0);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.settings.reduceMotion = true;
    g.updatePocket(20);
    g.updatePocket(5);
    g.flight.step(0.12);
    g.updateWave(7);
  });
  await expect(flight).toContainText("返回主世界");
  const end = await page.evaluate(() => {
    const g = window.__NS.game;
    g.flight.step(0.4);
    return [g.flight.active, g.phase, g.state, g.waveT];
  });
  expect(end).toEqual([false,"fight","play",7]);
});

test("诅咒深渊的强化选择在回程后保留，跳过转场不会顺手选卡", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.enterPocket("cursed");
    g.flight.skip();
    g.skipBossCutin();
    g.killEnemy(g.enemies.find(e => e.boss)!);
    g.updatePocket(0);
    g.updatePocket(5);
    return [g.flight.active, g.run!.pendingLv, g.state];
  });
  expect(result).toEqual([true,1,"ui"]);
  await page.keyboard.press("Digit1");
  await expect(page.locator(".map-flight")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page.locator(".map-flight")).toHaveCount(0);
  await expect(page.locator(".forge-panel")).toBeVisible();
  await page.locator('[data-act="lv"]').first().click();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.flight.active, g.run!.pendingLv, g.state];
  })).toEqual([false,0,"play"]);
});

test("三种常规战区、四个异界、跨章与无尽的目的地齐全，维修台随地图切换", async ({page}) => {
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    const title=()=>document.querySelector(".map-flight")?.getAttribute("aria-label") ?? "";
    const routes=[],worlds=[],pockets=[];
    const travel=()=>{
      const destination=title();
      g.flight.skip();
      return destination;
    };
    r.wave=1;
    for (const route of ["repair_zone","black_market_zone","elite_zone"] as const) {
      g.state="ui";
      g.chooseRoute(route);
      g.dispatchAct("nextWave","");
      routes.push(travel());
    }
    g.state="play";
    const fieldPad: NonNullable<typeof g.repairPad>={x:200,y:200};
    g.repairPad=fieldPad;
    for(const id of ["treasure","orchard","trial","cursed"] as const) {
      g.enterPocket(id);
      pockets.push([travel(),!!g.repairPad?.bay]);
      // 这里只验场景和维修台还原，单独的奖励测试会实际击杀首领。
      g.enemies = [];
      g.updatePocket(45);
      g.updatePocket(5);
      pockets.push([travel(),g.repairPad===fieldPad]);
    }
    for (const wave of [5,10,15,20,25]) {
      r.wave=wave;
      g.finishChapter();
      g.dispatchAct("nextWave","");
      worlds.push(travel());
    }
    g.startEndlessHome();
    return {routes,worlds,pockets,home:travel()};
  });
  expect(result.routes.map(x=>x.split(" · ").pop())).toEqual(["维修空投区","武装黑市区","高危精英区"]);
  expect(result.worlds.map(x=>x.split(" · ").pop())).toEqual(["熔岩锻造厂","虚空观测站","机械废土核","霓虹高架城","熔岩锻造厂"]);
  expect(result.home).toContain("无尽远征");
  result.pockets.forEach(([title,pad],i)=>{
    expect(title).toContain(i%2?"返回主世界":"异界跃迁");
    expect(pad).toBe(i%2===1||i===6);
  });
});

test("七种特殊战场有独立布局，裂隙回程还原主世界碰撞体、掉落和首领，落地不误触", async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    const info=()=>[g.terrain.district,g.terrain.walls.length,g.terrain.tufts.length,g.terrain.pools.length,g.terrain.barrels.length];
    const maps=[],roundtrips=[];
    r.wave=4;
    for (const route of ["repair_zone","black_market_zone","elite_zone"] as const) {
      g.chooseRoute(route);
      g.dispatchAct("nextWave","");
      g.dispatchAct("nextWave","");
      g.flight.skip();
      g.skipBossCutin();
      maps.push(info());
      const h=r.segs[0];
      g.updatePickups(0);
      if (h.x!==g.station.x || h.y!==g.station.y || g.phase!=="fight" ||
        g.flight.active || g.enemies.filter(e=>e.boss).length!==1) throw new Error("首领落点/状态异常");
    }
    const {terrain,pickups,enemies}=g;
    const boss = enemies.find(e => e.boss)!;
    const plate = g.bossParts.find(p => p.parentId === boss.id)!;
    plate.hp = 17;
    const orphan = g.makePart({ ...boss, id: -1 }, "carapace", 30, 30, 15, 100);
    g.bossParts.push(orphan);
    const h=r.segs[0];
    h.x-=90;
    const x=h.x,y=h.y;
    for(const id of ["treasure","orchard","trial","cursed"] as const) {
      g.enterPocket(id);
      g.flight.skip();
      maps.push(info());
      if (g.terrain===terrain || g.pickups===pickups || g.hazards.length || g.gizmos.length) throw new Error("沿用了主世界物件");
      g.enemies = [];
      g.updatePocket(45);
      g.updatePocket(5);
      g.flight.skip();
      g.updatePickups(0);
      roundtrips.push(g.terrain===terrain && g.pickups===pickups && g.enemies===enemies &&
        g.bossParts.includes(plate) && plate.hp === 17 && !g.bossParts.includes(orphan) &&
        h.x===x && h.y===y && g.phase==="fight" && !g.flight.active);
    }
    return {maps,roundtrips};
  });
  expect(result.maps.map(s=>s[0])).toEqual(["repair_zone","black_market_zone","elite_zone","treasure","orchard","trial","cursed"]);
  expect(new Set(result.maps.slice(3).map(s=>s.slice(1).join(","))).size).toBe(4);
  expect(result.roundtrips).toEqual([true,true,true,true]);
});
