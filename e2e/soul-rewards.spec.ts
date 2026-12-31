import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { createBounty } from "../src/gameplay/r11";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test("蛇魂按原结算取整后翻倍，悬赏、每日首波与重复结算不会多发", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(bounty => {
    const g = window.__NS.game, d = g.save.data;
    g.app.ticker.stop();
    d.souls = 17;
    d.meta.soul = 1;
    g.startRun();
    Object.assign(g.run!, {wavesCleared:1, kills:40, heat:2});
    g.bounty = bounty;
    g.noteBounty(bounty.id, bounty.goal);
    g.completeBounty();
    const contract = [d.souls, g.run!.bountySouls, g.run!.bountyGold];
    function settle(win = false) {
      const before = d.souls;
      g.runEnd(win);
      g.runEnd(win);
      return [d.souls - before, document.querySelector(".settle-panel .souls")?.textContent];
    }
    const normal = settle();
    d.meta.soul = 0;
    g.startRun();
    Object.assign(g.run!, {wavesCleared:22, bosses:4, kills:400, heat:0, campaignCleared:true, endless:true, endlessCleared:2});
    const endless = settle(true);
    const daily = [1, 2].map(() => {
      g.startDailyRun();
      g.run!.wavesCleared = 1;
      return settle();
    });
    return {contract, normal, endless, daily, balance:d.souls};
  }, createBounty(1, () => 0));
  // 7 × 1.2 × 1.4 = 11.76，按原规则取整为 12 后再乘 2。
  expect(result.contract).toEqual([47,30,6]);
  expect(result.normal).toEqual([24, "+24 蛇魂"]);
  expect(result.endless).toEqual([766, "+766 蛇魂"]);
  expect(result.daily).toEqual([[412, "+412 蛇魂"], [12, "+12 蛇魂"]]);
  expect(result.balance).toBe(1261);
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(result.balance);
});

test("直入无尽带临时编组，续档不重复发放，完成首波只结算一份无尽奖励", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.save.resetProgress();
    const d = g.save.data;
    d.stats.wins = 1;
    d.meta.traitReserve = 2;
    const snapshot = () => JSON.stringify([d.evos, d.unlockedWeapons, d.weaponPoints]);
    const original = snapshot();
    g.startEndlessHome();
    g.flight.skip();
    g.startWave();
    const loadout = () => g.run!.segs.filter(s=>s.weaponId).map(s=>[s.weaponId, s.weaponLv]);
    const start = {guns:loadout(), points:g.run!.traitPoints, ult:g.run!.ult, level:g.run!.level, wave:g.run!.wave};
    const point = g.save.resume(true)!;
    if (!point) throw Error("缺少无尽断点");
    point.run.traitPoints = 1;
    point.run.perks.allDamage = 112;
    g.startRun(point);
    g.startWave();
    const r = g.run!;
    const resume = {guns:loadout(), points:r.traitPoints, damage:r.perks.allDamage};
    g.enemies = [];
    g.phase = "cleanup";
    g.endWave(false);
    g.endWave(false);
    const before = d.souls;
    g.runEnd(false);
    g.runEnd(false);
    const delta = d.souls - before;
    const persisted = snapshot() === original;
    g.startRun();
    return {start,resume,delta,persisted,count:r.endlessCleared,cleared:r.wavesCleared,normal:loadout()};
  });
  expect(result.start).toEqual({guns:[["blaster",8],["stormgun",1],["shotgun",8]],points:5,ult:0,level:40,wave:20});
  expect(result.resume).toEqual({guns:result.start.guns,points:1,damage:112});
  expect([result.delta,result.count,result.cleared,result.persisted]).toEqual([28,1,1,true]);
  expect(result.normal).toEqual([["blaster",1]]);
});
