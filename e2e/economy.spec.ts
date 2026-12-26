import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test("首两波仅在清场后结算一次，有空节可购修复无人机，黑市可买不同卡位且不能重复购买已售卡", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.addNormal();g.addNormal();
    g.startWave();
    const run = g.run!;
    const bug = g.spawnEnemy("goldbug")!;
    g.updateWave(g.waveDur);
    const beforeClear = run.gold;
    const beforeKill=g.pickups.length;
    g.killEnemy(bug);
    const coins = g.pickups.slice(beforeKill).filter(p => p.kind === "coin" && p.v === 1).length;
    g.updateWave(0.01);
    g.updateWave(5);
    const cleared = [run.gold, run.goldEarned, g.clearBonus];
    // 混池的任何位置都可能抽到战地赏金，测试关卡经济时不领取额外金币。
    const reward = document.querySelector<HTMLElement>('.wave-reward .lv-card:not([data-key="utility:gold"])')!;
    g.dispatchAct("waveReward", reward.dataset.arg!);
    g.chooseRoute("black_market_zone");
    run.shopOffers=[{kind:"support",id:"medic"},{kind:"weapon",id:"shotgun"},{kind:"weapon",id:"tesla"}];
    g.renderShop();
    g.dispatchAct("installUnit", "medic");
    const bought = [run.gold, run.segs.some(s => s.support === "medic")];
    g.undoShop();
    const [first, other] = run.shopOffers.filter(c => c.kind==="weapon").map(c=>c.id);
    g.dispatchAct("buyW", first);
    const paid = run.gold;
    run.gold += 200;
    g.dispatchAct("buyW", other);
    window.__NS.skipToShop();
    g.dispatchAct("buyW", other);
    const cap = [run.gold, run.segs.some(s => s.weaponId === other), !!document.querySelector(".shop-offer .buy-btn:disabled")];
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
    g.updateWave(5);
    return { beforeClear, coins, cleared, bought, cap, rollback, paid, sold, undone, second: [run.gold, run.goldEarned, run.wavesCleared] };
  });
  expect(result).toEqual({
    beforeClear: 2, coins: 4, cleared: [26, 24, 24], bought: [0, true], cap: [176, true, true], rollback: [201,1],
    paid: 1, sold: 185, undone: 176, second: [202, 50, 2],
  });
});
