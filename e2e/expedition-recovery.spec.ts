import { openGroup, closeGroup } from "./menu-helpers";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

async function ready(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
}
test.beforeEach(async ({ page }) => ready(page));

test("无尽有独立断点，取消、每日挑战、重试和结算不覆盖普通远征", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.wins = 1;
    g.startRun();
    g.run!.wave = 13;
    g.startWave();
  });
  await ready(page);
  await openGroup(page, "record");
  await expect(page.locator('[data-act="newGame"]')).toHaveText("重置存档");
  await openGroup(page, "mode");
  await page.locator('[data-act="endlessHome"]').click();
  await expect(page.locator(".switch-panel")).toContainText("霓虹零号机 · 第 14 波");
  await expect(page.getByRole("button", {name:"继续原远征"})).toBeFocused();
  await page.getByRole("button",{name:"取消"}).click();
  await expect(page.locator(".start-btn")).toContainText("第 14 波");
  await openGroup(page, "mode");
  await page.locator('[data-act="endlessHome"]').click();
  await page.locator('[data-act="playSlot"][data-arg="endless"]').click();
  await ready(page);
  await expect(page.locator(".start-btn")).toContainText("第 14 波");
  await openGroup(page, "mode");
  await expect(page.locator('[data-act="endlessHome"]')).toContainText("继续无尽");
  await closeGroup(page);
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    g.startDailyRun();
    g.startWave();
    g.runEnd(false);
    return [g.save.resume(false)?.run.wave,g.save.resume(true)?.run.wave];
  })).toEqual([13,20]);
  await ready(page);
  await openGroup(page, "mode");
  await page.locator('[data-act="endlessHome"]').click();
  await page.locator('[data-act="playSlot"][data-arg="endless"]').click();
  expect(await page.evaluate(() => {
    const g=window.__NS.game;
    const resumed = [g.run!.wave,g.run!.endless];
    g.runEnd(false);
    const removed=g.save.resume(true);
    g.retrySameSnake();
    return [...resumed,g.save.resume(false)?.run.wave,removed,g.save.resume(true)?.run.wave];
  })).toEqual([20,true,13,null,20]);
});

test("双子各给 1 武器点，波初重载只补未拾取的原芯片", async ({page}) => {
  const {key, points} = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    g.run!.wave = 29;
    g.startWave();
    g.skipBossCutin();
    const [a,b] = g.enemies.filter(e => e.boss);
    const points = [g.save.data.weaponPoints];
    g.killEnemy(a);
    points.push(g.save.data.weaponPoints);
    g.collect(g.pickups.find(p=>p.chip)!);
    g.killEnemy(b);
    points.push(g.save.data.weaponPoints);
    return {key:g.pickups.filter(p=>p.chip).at(-1)!.chip,points};
  });
  expect(points).toEqual([0,1,2]);
  expect(key?.boss).toBe(true);
  await ready(page);
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const restored = g.save.data.weaponPoints;
    g.startRun(g.save.resume(true));
    g.startWave();
    g.skipBossCutin();
    const bosses = g.enemies.filter(e => e.boss);
    for (const enemy of bosses.reverse()) g.killEnemy(enemy);
    const chips = g.pickups.filter(p=>p.chip);
    const stats = g.save.data.stats;
    return [stats.bosses,stats.kills,g.run!.bosses,chips.map(p=>p.chip),restored,g.save.data.weaponPoints];
  });
  expect(result).toEqual([2,2,2,[key],2,2]);
});

test("第 5 波击破并拾取后重载，首领、芯片和武器点不重复入账", async ({page}) => {
  for (const retry of [false,true]) {
    if (retry) await ready(page);
    const result=await page.evaluate(retry=>{
      const g=window.__NS.game;
      g.startRun(retry ? g.save.resume(false) : null);
      g.run!.wave=4;
      g.startWave();
      g.skipBossCutin();
      g.killEnemy(g.enemies.find(e=>e.boss)!);
      const chip=g.pickups.find(p=>p.chip);
      if(chip) g.collect(chip);
      return [g.save.data.stats.bosses,g.save.data.stats.kills,g.run!.bosses,Object.keys(g.save.data.chipVault).length,!!chip,g.save.data.weaponPoints];
    },retry);
    expect(result).toEqual([1,1,1,1,!retry,1]);
  }
});

test("深渊首领击败即给武器点，回程前重载同一场战斗不再发点", async ({page})=>{
  for (const retry of [false,true]) {
    if (retry) await ready(page);
    const points = await page.evaluate(retry=>{
      const g = window.__NS.game;
      g.startRun(retry ? g.save.resume(false) : null);
      if (!retry) g.run!.wave=2;
      g.startWave();
      g.enterPocket("cursed");
      g.flight.skip();
      g.skipBossCutin();
      const before = g.save.data.weaponPoints;
      g.killEnemy(g.enemies.find(e=>e.boss)!);
      return [g.run!.wave,before,g.save.data.weaponPoints,g.run!.traitPoints];
    },retry);
    expect(points).toEqual([2,retry ? 1 : 0,1,0]);
  }
});

test("每日挑战只为真实首领发点，部件、分身和无奖励目标均不计入", async ({page})=>{
  const points = await page.evaluate(()=>{
    const g = window.__NS.game;
    g.startDailyRun();
    g.run!.wave=4;
    g.startWave();
    g.skipBossCutin();
    const boss = g.enemies.find(e=>e.boss)!;
    g.hurtBossPart(g.bossParts.find(p=>p.parentId===boss.id && p.part==="carapace")!,99999);
    g.killEnemy(g.spawnBossClone(boss,1)!);
    g.killEnemy({...boss,id:g.run!.uid++,noLoot:true});
    const before = g.save.data.weaponPoints;
    g.killEnemy(boss);
    g.killEnemy(boss);
    const after = g.save.data.weaponPoints;
    g.runEnd(false);
    return [before,after,g.save.data.weaponPoints];
  });
  expect(points).toEqual([0,1,1]);
  await ready(page);
  expect(await page.evaluate(()=>window.__NS.game.save.data.weaponPoints)).toBe(1);
});

test("悬赏金币、蛇魂、已领取与完成数跨两次恢复一致", async ({page})=>{
  const expected=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    g.run!.wave=2;
    g.startWave();
    g.bounty={chapter:0,done:true,failed:false,gold:9,souls:25,progress:5,goal:5,t:1,max:3,name:"悬赏",id:"ram_kill_5"};
    g.completeBounty();
    const r=g.run!;
    return [g.save.data.souls,r.gold,r.bountyGold,r.bountySouls,r.bountyWins,r.bountyDone[0]];
  });
  expect(expected).toEqual([25,11,9,25,1,true]);
  for (let i=0;i<2;i++) {
    await ready(page);
    expect(await page.evaluate(()=>{
      const g=window.__NS.game;
      g.startRun(g.save.resume(false));
      g.startWave();
      g.eventDelay=0;
      g.updateR4Events(.1);
      g.tickR11(.1);
      const r=g.run!;
      return [g.save.data.souls,r.gold,r.bountyGold,r.bountySouls,r.bountyWins,r.bountyDone[0],!!g.bounty];
    })).toEqual([...expected,false]);
  }
});

test("携主线阵容进入无尽前明确确认，返回不重复计算胜利", async ({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startEndlessHome();
    g.flight.skip();
    g.run!.wave=26;
    g.startWave();
    g.startRun();
    g.run!.wave=20;
    g.run!.campaignCleared=true;
    g.showVictory();
  });
  await page.locator('[data-act="endless"]').click();
  await expect(page.locator(".transfer-panel")).toContainText("替换现有无尽进度");
  await page.locator('[data-act="backVictory"]').click();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.save.data.stats.wins,g.save.resume(false)?.stage,g.save.resume(true)?.run.wave];
  })).toEqual([1,"victory",26]);
  await page.locator('[data-act="endless"]').click();
  await page.locator('[data-act="heatGo"]').click();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.save.resume(false),g.save.resume(true)?.run.wave,g.save.resume(true)?.run.campaignCleared];
  })).toEqual([null,20,true]);
});

test("每日挑战说明养成计分，首波奖励按本日首次过波结算", async ({page})=>{
  await openGroup(page, "mode");
  await page.locator('[data-act="daily"]').click();
  await expect(page.locator(".daily-panel")).toContainText("每日首波奖励");
  await expect(page.locator(".daily-panel")).toContainText("智慧");
  const results=await page.evaluate(()=>{
    const g=window.__NS.game;
    return [0,1,1].map(waves=>{
      g.startDailyRun();
      g.startWave();
      if (waves) {
        g.phase="cleanup";
        g.enemies=[];
        g.endWave(false);
      }
      g.runEnd(false);
      return [g.dailyFirstClear,document.querySelector(".daily-settle")?.textContent?.includes("每日首波奖励")];
    });
  });
  expect(results).toEqual([[false,false],[true,true],[false,false]]);
});
