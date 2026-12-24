import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test("首两波仅在清场后结算一次，首波零拾取可购修复无人机，黑市试装不可套利", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    const run = g.run!;
    const bug = g.spawnEnemy("goldbug")!;
    g.updateWave(g.waveDur);
    const beforeClear = run.gold;
    g.killEnemy(bug);
    const coins = g.pickups.filter(p => p.kind === "coin" && p.v === 1).length;
    g.updateWave(0.01);
    const cleared = [run.gold, run.goldEarned, g.clearBonus];
    Object.assign(run.segs[0], g.station);
    g.updateWave(0.01);
    g.updateWave(12);
    g.chooseRoute("black_market_zone");
    g.dispatchAct("openBench", "");
    g.dispatchAct("installUnit", "medic");
    const bought = [run.gold, run.segs.some(s => s.support === "medic")];
    g.undoShop();
    g.dispatchAct("closeBench", "");
    g.dispatchAct("trialStart", g.trialOptions()[0]);
    const index = run.segs.findIndex(s => s.trial);
    g.shopSel = index;
    g.dispatchAct("sell", "");
    const trial = [run.gold, run.segs[index]?.trial];
    g.keepTrialWeapon();
    const paid = run.gold;
    g.shopSel = index;
    g.dispatchAct("sell", "");
    g.dispatchAct("sell", "");
    const sold = run.gold;
    g.undoShop();
    const undone = run.gold;
    g.startWave();
    // 过期的赏金猎手仍须清除，但不再发钱或弹出芯片。
    g.startLiveEvent("bounty_hunter");
    g.updateR4(60);
    g.updateWave(g.waveDur);
    for (const enemy of g.enemies) g.killEnemy(enemy);
    g.updateWave(0.01);
    return { beforeClear, coins, cleared, bought, trial, paid, sold, undone, second: [run.gold, run.goldEarned, run.wavesCleared] };
  });
  expect(result).toEqual({
    beforeClear: 2, coins: 4, cleared: [26, 24, 24], bought: [0, true], trial: [26, true],
    paid: 8, sold: 17, undone: 8, second: [34, 50, 2],
  });
});
