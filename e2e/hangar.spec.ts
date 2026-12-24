import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

async function ready(page: Page) {
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await ready(page);
});

test("拾取即保存，解锁背包后跨局携带，扩容只在机库生效", async ({page}) => {
  const profile = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    g.startWave();
    const r = g.run!;
    const {x,y} = r.segs[0];
    r.level = 99;
    g.pickups = [
      {x,y,kind:"relic",v:1,chip:{id:"blast_core",grade:3,boss:true}},
      {x,y,kind:"relic",v:1,chip:{id:"cryo_core",grade:2,boss:false}},
    ];
    g.updatePickups(0.01);
    const saved = JSON.parse(localStorage.getItem("neonSnakeArmed_v3")!);
    r.wavesCleared = 5;
    r.bosses = 1;
    g.runEnd(false);
    g.runEnd(false); // 同一局不能重复结算
    return [saved.chipVault, r.chips, r.bagUnlocked, g.save.data.scrap, g.armorySlots()];
  });
  expect(profile).toEqual([{blast_core:3,cryo_core:2},[],false,7,3]);
  await page.reload();
  await ready(page);
  await page.locator('.menu-panel [data-arg="chips"]').click();
  const gun = page.locator('[data-act="equipChip"][data-arg="blast_core"]');
  await expect(gun).toBeDisabled();
  await expect(page.locator(".chip-port.locked")).toHaveCount(6);
  await page.locator('[data-act="buyMeta"][data-arg="bag"]').click();
  await expect(page.locator(".chip-port.locked")).toHaveCount(5);
  await gun.click();
  await expect(page.locator(".chip-port[data-arg=blast_core]")).toContainText("传奇");
  // 增加测试资源后通过实际菜单扩容。
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.souls = 1000;
    g.showMeta("chips");
  });
  const expand = page.locator('[data-act="buyMeta"][data-arg="sockets"]');
  for (let i=0; i<5; i++) await expand.click();
  await expect(expand).toBeDisabled();
  await expect(page.locator(".chip-port.locked")).toHaveCount(0);
  await page.locator('[data-act="equipChip"][data-arg="cryo_core"]').click();
  await page.reload();
  await ready(page);
  await page.locator('.menu-panel [data-act="start"]').click();
  const next = await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.run?.chips, g.run?.chipBag, g.run?.socketUpgrades, g.save.data.souls];
  });
  expect(next).toEqual([["blast_core","cryo_core"],{blast_core:3,cryo_core:2},5,250]);
});

test("进化树与工坊独立结算，角色须先合成专属超级武器", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    Object.assign(g.save.data,{souls:1000,scrap:3});
    g.save.data.stats.bestWave = 1;
    g.showMenu();
  });
  const ember = page.locator('.snake-card[data-arg="ember"]');
  await expect(ember).toContainText("先合成龙息炮");
  await ember.click();
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(1000);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.evos.dragon = true;
    g.showMenu();
  });
  await ember.click();
  await expect(ember).toContainText("已选择");
  await page.locator('.menu-panel [data-act="meta"]').click();
  for (const id of ["armory","luck"]) await page.locator(`[data-act="buyMeta"][data-arg="${id}"]`).click();
  await page.locator('[data-act="labTab"][data-arg="support"]').click();
  await expect(page.locator('[data-act="upgradeSupport"][data-arg="relay"]')).toBeDisabled();
  await page.locator('[data-act="upgradeSupport"][data-arg="medic"]').click();
  await expect(page.locator(".lab-unit").first()).toContainText("每 2 秒修复 4 点生命");
  await page.reload();
  await ready(page);
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const d = g.save.data;
    return [d.char, d.souls, d.scrap, d.supportLevels.medic, g.armorySlots(), g.save.meta("luck")];
  });
  expect(result).toEqual(["ember",770,0,2,4,1]);
});

test("旧远征断点的高品芯片迁到本地，继续游戏沿用机库新装配", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    const r = g.run!;
    delete r.bagUnlocked;
    delete r.socketUpgrades;
    r.chipBag = {cryo_core:3, blast_core:2};
    r.chips = ["blast_core"];
    g.save.data.souls = 12;
    g.save.data.chipsOwned = {cryo_core:true, blast_core:true, edge_core:true};
    g.save.persist();
    g.save.checkpoint({stage:"wave",run:r});
  });
  await page.reload();
  await ready(page);
  await page.locator('.menu-panel [data-arg="chips"]').click();
  await expect(page.locator(".chip-grid")).toContainText("传奇 · 深冷凝晶");
  await page.locator('[data-act="buyMeta"][data-arg="bag"]').click();
  await page.locator('[data-act="equipChip"][data-arg="cryo_core"]').click();
  await page.locator(".lab-panel .evo-back").click();
  await page.locator('.menu-panel [data-act="start"]').click();
  const restored = await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.run?.chipBag, g.run?.chips, g.save.data.stats.runs];
  });
  expect(restored).toEqual([{cryo_core:3, blast_core:2, edge_core:0},["cryo_core"],1]);
});
