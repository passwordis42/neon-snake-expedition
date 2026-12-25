import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test("首两波仅在清场后结算一次，首波零拾取可购修复无人机，黑市限购一把且撤销能还原名额", async ({ page }) => {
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
    g.dispatchAct("waveReward", "0");
    Object.assign(run.segs[0], g.station);
    g.updateWave(0.01);
    g.updateWave(12);
    g.chooseRoute("black_market_zone");
    g.flight.skip();
    g.dispatchAct("shopShelf", "support");
    g.dispatchAct("installUnit", "medic");
    const bought = [run.gold, run.segs.some(s => s.support === "medic")];
    g.undoShop();
    g.dispatchAct("shopShelf", "home");
    const [first, other] = run.shopOffers.filter(id => !run.segs.some(s => s.weaponId === id));
    g.dispatchAct("buyW", first);
    const paid = run.gold;
    run.gold += 200;
    g.dispatchAct("buyW", other);
    window.__NS.skipToShop();
    g.dispatchAct("buyW", other);
    const cap = [run.gold, run.segs.some(s => s.weaponId === other), !!document.querySelector(".empty-rack")];
    g.undoShop();
    const rollback = [run.gold, run.purchaseWave];
    g.dispatchAct("buyW", other);
    const index = run.segs.findIndex(s => s.weaponId === other);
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
    return { beforeClear, coins, cleared, bought, cap, rollback, paid, sold, undone, second: [run.gold, run.goldEarned, run.wavesCleared] };
  });
  expect(result).toEqual({
    beforeClear: 2, coins: 4, cleared: [26, 24, 24], bought: [0, true], cap: [201, false, true], rollback: [26,-1],
    paid: 1, sold: 10, undone: 1, second: [27, 50, 2],
  });
});
