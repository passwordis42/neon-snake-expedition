import { expect, test } from "@playwright/test";
import { learnedControls } from "./learned-controls";

test.beforeEach(learnedControls);

test("进化树满级幸运重载后，升级、清场、补给和武器箱都使用新的品质概率", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.save.data.souls=394;
    g.showMeta();
  });
  await page.locator('[data-branch="growth"]').click();
  const card=page.locator('[data-meta="luck"]');
  await expect(card).toContainText("满级 +30 个百分点");
  for (const [level,cost] of [26,53,79,105,131].entries()) {
    await expect(card.locator(".talent-value")).toHaveText(`+${6*level}% → +${6*(level+1)}%`);
    await card.getByRole("button",{name:`幸运值 消耗 ${cost} 蛇魂`}).click();
  }
  await expect(card.locator(".talent-value")).toHaveText("+30%");
  await expect(card.getByRole("button")).toBeDisabled();
  await page.reload();
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();g.startWave();
    const r=g.run!;
    // 0.7 原来会出优秀，现在是史诗。保证有空位，绕开自动补同型同品质的首张保底。
    g.addNormal();
    g.shopRng=()=>.7;
    g.ensureShopOffers();
    const offer=r.shopOffers.find(c=>c.kind==="weapon");
    g.lootRng=()=>.7;
    g.collect({kind:"crate",v:1,x:0,y:0});
    g.runRng=()=>.7;
    r.pendingLv=1;
    g.openLevelUp();
    return [g.save.meta("luck"),g.save.data.souls,offer?.grade,r.segs.at(-1)?.grade,g.lvOpts[0].tier];
  });
  expect(result).toEqual([5,0,2,2,2]);
  await expect(page.locator(".xp-reward .sub")).toContainText("幸运 +30% · 单卡史诗及以上 34%");
  await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.finishLevelPick();
    r.wave=15;r.perks.luck=5;
    g.phase="cleanup";g.pickupT=0;
    g.enemies=[];
    g.endWave(false);
  });
  await expect(page.locator(".wave-reward .sub")).toContainText("单卡史诗及以上 72%");
});
