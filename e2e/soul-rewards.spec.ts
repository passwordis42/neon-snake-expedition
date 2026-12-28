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
    Object.assign(g.run!, {wavesCleared:20, bosses:4, kills:400, heat:0, campaignCleared:true, endless:true, endlessCleared:2});
    const endless = settle(true);
    const daily = [1, 2].map(() => {
      g.startDailyRun();
      g.run!.wavesCleared = 1;
      return settle();
    });
    return {contract, normal, endless, daily, balance:d.souls};
  }, createBounty(1, () => 0));
  // 5 × 1.2 × 1.4 = 8.4，按原规则取整为 8 后再乘 2。
  expect(result.contract).toEqual([47,30,6]);
  expect(result.normal).toEqual([16, "+16 蛇魂"]);
  expect(result.endless).toEqual([700, "+700 蛇魂"]);
  expect(result.daily).toEqual([[408, "+408 蛇魂"], [8, "+8 蛇魂"]]);
  expect(result.balance).toBe(1179);
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(result.balance);
});
