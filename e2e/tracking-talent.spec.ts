import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { MILESTONES } from "../src/gameplay/arsenal";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test("战地补给的缺件追踪满级后重载保留，免费刷新不消耗首次付费的五倍权重",async({page,isMobile})=>{
  const ready=async()=>{
    await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
    await page.evaluate(()=>window.__NS.game.app.ticker.stop());
  };
  const press=async(selector:string)=>{
    await page.waitForFunction(()=>performance.now()-window.__NS.game.actionGate.lastAt>50);
    const button=page.locator(selector);
    if (isMobile) await button.tap(); else await button.click();
  };
  await page.goto("/");
  await ready();
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.souls=180;
    g.showMeta();
  });
  await press('[data-branch="tactics"]');
  const card=page.locator('#talents-tactics [data-meta="tracking"]');
  const buy='[data-act="buyMeta"][data-arg="tracking"]';
  await expect(card.locator(".talent-title b")).toHaveText("缺件追踪");
  for(const [level,cost] of [30,60,90].entries()) {
    await expect(card.locator(".talent-value")).toHaveText(`${level+2} 倍 → ${level+3} 倍`);
    await expect(page.locator(buy)).toHaveAccessibleName(`缺件追踪 消耗 ${cost} 蛇魂`);
    await press(buy);
  }
  await expect(card.locator(".talent-value")).toHaveText("5 倍");
  await expect(page.locator(buy)).toBeDisabled();
  await page.reload();
  await ready();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.save.meta("tracking"),g.save.data.souls];
  })).toEqual([3,0]);

  await page.evaluate(ids=>{
    const g=window.__NS.game;
    Object.assign(g.save.data.stats,{bestWave:20,wins:1,kills:1200});
    g.save.data.unlockedWeapons=ids;
    g.save.data.achievements.flawless_wave.unlocked=true;
    g.save.data.achievements.armor_break.unlocked=true;
    g.startRun();
    g.addNormal();
    g.startWave();
    // 第五波后有一次章节免费刷新。前两排抽末尾型号，保留两件缺件的原始权重。
    Object.assign(g.run!,{wave:5,gold:100});
    g.shopRng=()=>.999;
    window.__NS.skipToShop();
  },MILESTONES.map(m=>m.id));
  await press("[data-act=openFusion]");
  await press('label[for="recipe-stormgun"]');
  await expect(page.locator("#plan-stormgun .track-rule")).toContainText("缺件权重 ×5");
  await press("#plan-stormgun [data-act=trackRecipe]");
  await expect(page.locator("#plan-stormgun [data-act=trackRecipe]")).toHaveAttribute("aria-pressed","true");
  await press("[data-act=closeBench]");

  const reroll="[data-act=rerollShop]";
  const state=()=>page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return [r.trackedRecipe,r.shopFreeRefresh,r.shopRerollN,r.gold];
  });
  await expect(page.locator(reroll)).toContainText("免费刷新");
  await expect(page.locator(reroll)).not.toContainText("追踪 ×");
  await press(reroll);
  expect(await state()).toEqual(["stormgun",0,0,100]);
  await expect(page.locator(reroll)).toContainText("追踪 ×5");
  // 20 种武器中，末尾 3 种已两次跳过。首抽分位 22.5% 在五倍权重下命中霰弹炮，四倍及以下不会。
  await page.evaluate(()=>{
    const draws=[.225];
    window.__NS.game.shopRng=()=>draws.shift()??.999;
  });
  await press(reroll);
  await expect(page.locator(".shop-offer[data-arg=shotgun] .tracked-part")).toBeVisible();
  expect(await state()).toEqual(["stormgun",0,1,95]);
  await expect(page.locator(reroll)).not.toContainText("追踪 ×");
});
