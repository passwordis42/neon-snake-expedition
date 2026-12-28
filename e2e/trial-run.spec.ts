import { openGroup, closeGroup } from "./menu-helpers";
import { test, expect, type Page } from "@playwright/test";
import { CAMPAIGN, WAVES_PER_CH } from "../src/config/campaign";
import { CHIP_IDS } from "../src/config/chips";
import { META } from "../src/config/meta";
import { SNAKE_IDS } from "../src/config/snakes";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import type { Game } from "../src/engine/Game";
import { MAX_SUPPORT_LEVEL, SUPPORT_IDS } from "../src/gameplay/support";
import { TAIL_IDS } from "../src/gameplay/tail";
import { unlockFromMenu } from "./developer-session";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

const audit = "test.trial.writes";
const snapshot = (page:Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

async function ready(page:Page) {
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
}

async function enterTrial(page:Page) {
  await unlockFromMenu(page);
  await page.locator(".trial-entry").click();
  await page.waitForURL(url => url.searchParams.get("trial") === "1");
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("全解锁出击");
  await expect(page.locator(".trial-entry, [data-act=newGame]")).toHaveCount(0);
}

async function verifyIsolation(page:Page, original:string) {
  expect(await snapshot(page)).toBe(original);
  expect(await page.evaluate(key => sessionStorage.getItem(key),audit)).toBeNull();
}

test.beforeEach(async ({page}) => {
  // 不只对比最终快照。切页、刷新时即使先写入再还原，也会记下被改动的键名。
  await page.addInitScript(key => {
    if (new URL(location.href).searchParams.get("trial") !== "1") return;
    const proto = Storage.prototype;
    const {setItem,removeItem,clear} = proto;
    proto.setItem = function(k,v) {
      if (this === localStorage) setItem.call(sessionStorage,key,"set "+k);
      setItem.call(this,k,v);
    };
    proto.removeItem = function(k) {
      if (this === localStorage) setItem.call(sessionStorage,key,"remove "+k);
      removeItem.call(this,k);
    };
    proto.clear = function() {
      if (this === localStorage) setItem.call(sessionStorage,key,"clear");
      clear.call(this);
    };
  },audit);
  await page.goto("/");
  await ready(page);
});

test("空档试玩满天赋和全装备，断点只在同页保留，刷新清空，设置可退出", async ({page}) => {
  const original = await snapshot(page);
  await enterTrial(page);
  const profile = await page.evaluate(() => {
    const g = window.__NS.game;
    const {meta,stats,evos,chars,tailResearch,chipVault,supportLevels} = g.save.data;
    return {trial:g.trial, weapons:g.unlockedWeapons(), meta, stats, evos, chars, tailResearch, chipVault, supportLevels};
  });
  expect(profile.trial).toBe(true);
  expect(profile.stats.bestWave).toBe(CAMPAIGN);
  expect(profile.weapons.sort()).toEqual([...BASE_WEAPON_IDS].sort());
  for (const {id,max} of META) expect(profile.meta[id],id).toBe(max);
  for (const {to} of EVOS) expect(profile.evos[to],to).toBe(true);
  for (const id of SNAKE_IDS) expect(profile.chars[id],id).toBe(true);
  for (const id of CHIP_IDS) expect(profile.chipVault[id],id).toBe(3);
  for (const id of SUPPORT_IDS) expect(profile.supportLevels[id],id).toBe(MAX_SUPPORT_LEVEL);
  expect(profile.tailResearch).toEqual(TAIL_IDS.filter(id => id!=="blade"));
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toContainText("全解锁试玩");
  expect(await page.evaluate(() => {
    const g=window.__NS.game, r=g.run!;
    const available = r.tail!.unlocked;
    r.gold = 73;
    g.beginWaveIntro();
    g.showMenu();
    return [available, g.save.resume()?.run.gold];
  })).toEqual([["blade"],73]);
  await expect(page.locator(".start-btn")).toContainText("继续试玩");
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(() => window.__NS.game.run!.gold)).toBe(73);
  await verifyIsolation(page,original);
  await page.reload();
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("全解锁出击");
  expect(await page.evaluate(() => window.__NS.game.save.resume())).toBeNull();
  await page.locator(".menu-panel [data-act=settings]").click();
  await expect(page.locator("[data-act=setDeveloper]")).toHaveCount(0);
  await page.locator(".trial-row [data-act=exitTrial]").click();
  await page.waitForURL(url => !url.searchParams.has("trial"));
  await ready(page);
  await openGroup(page, "mode");
  await expect(page.locator(".trial-entry")).toBeVisible();
  await closeGroup(page);
  await expect(page.locator(".start-btn")).toContainText("新游戏");
  await verifyIsolation(page,original);
});

test("已有普通断点时，全解锁远征连续结算四章不改变正式进度",async ({page}) => {
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.startRun();
    g.run!.gold=137;
    g.run!.wave=1;
    g.save.data.souls=87;
    g.save.persist();
    g.beginWaveIntro();
    g.showMenu();
  });
  const original = await snapshot(page);
  await enterTrial(page);
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  // 测试已停掉渲染时钟，需要主动完成地形烘焙再点击开战。
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.terrainView.finish();
    g.syncAssetBar();
  });
  await page.locator(".wave-go").click();
  await expect(page.locator(".wave-intro")).toBeHidden();
  // 跳过战斗耗时，但使用实际的结算、选牌、章节过场、存档与胜利流程。
  const stages=await page.evaluate(({waves,chapter}) => {
    const g=window.__NS.game, r=g.run!;
    const results=[];
    for (let i=0;i<waves;i++) {
      g.enemies=[];
      g.phase="cleanup";
      g.state="play";
      if (r.wave!==i) throw Error("波次未按顺序推进");
      g.endWave((i+1)%chapter===0);
      if (!document.querySelector(".wave-reward .lv-card")) throw Error("缺少清场奖励");
      g.dispatchAct("waveReward","0");
      g.flight.skip();
      results.push(g.save.resume()?.stage);
    }
    return results;
  },{waves:CAMPAIGN,chapter:WAVES_PER_CH});
  expect(stages).toEqual([...Array(CAMPAIGN-1).fill("shop"),"victory"]);
  await page.locator("[data-act=settle]").click();
  await expect(page.locator(".settle-panel")).toContainText("远征胜利");
  expect(await page.evaluate(() => {
    const g=window.__NS.game;
    return [g.run?.settled,g.save.data.stats.wins,g.save.data.souls>0,g.save.resume()];
  })).toEqual([true,2,true,null]);
  await verifyIsolation(page,original);
  await page.locator(".settle-panel [data-act=menu]").first().click();
  await openGroup(page, "mode");
  await page.locator("[data-act=exitTrial]").click();
  await page.waitForURL(url => !url.searchParams.has("trial"));
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("第 2 波");
  await verifyIsolation(page,original);
  await page.locator(".start-btn").click();
  await expect(page.locator(".wave-intro")).toBeVisible();
  expect(await page.evaluate(() => {
    const g=window.__NS.game;
    return [g.trial,g.run?.wave,g.run?.gold,g.save.data.souls,g.unlockedWeapons().length];
  })).toEqual([false,1,137,87,3]);
});
