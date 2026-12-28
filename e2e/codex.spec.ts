import { openGroup } from "./menu-helpers";
import { expect, test, type Page } from "@playwright/test";
import { MILESTONES } from "../src/gameplay/arsenal";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

const selectTab = (page:Page, tab:string) => page.locator(`.codex-tabs [data-arg="${tab}"]`).click();

test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
});

test("配方与材料双向查阅，试用不计入合体，三件都升满后显示实装品质加成",async ({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    g.grantTestGun("tesla",10);
    g.grantTestGun("shotgun",9);
    const r=g.run!;
    for(const s of r.segs) {
      if(s.weaponId==="blaster") s.weaponLv=10;
      if(s.weaponId==="shotgun") s.grade=2;
      if(s.weaponId==="tesla") { s.grade=3; s.trial=true; }
    }
    r.trackedRecipe="stormgun";
    g.checkEvolve();
    g.togglePause();
  });
  await page.locator('.pause-panel [data-act="codex"]').click();
  await page.locator('.cx-detail:not([hidden]) [data-arg="triads:stormgun"]').click();
  const card=page.locator(".codex-card");
  await expect(card).toContainText("追踪中");
  await expect(card).toContainText("试用不计");
  await expect(card).toContainText("已装 2/3");
  await expect(card).not.toContainText("可合体");
  await card.locator('.triad-parts [data-arg="weapons:tesla"]').click();
  await expect(page.locator('[data-act="codexPick"][data-arg="tesla"]')).toHaveAttribute("aria-expanded","true");
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.segs.find(s=>s.weaponId==="tesla")!.trial=false;
    g.checkEvolve();
  });
  await selectTab(page,"triads");
  await expect(card).toContainText("同协生效");
  await expect(card).not.toContainText("可合体");
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.segs.find(s=>s.weaponId==="shotgun")!.weaponLv=10;
    g.checkEvolve();
  });
  await selectTab(page,"triads");
  await expect(card).toContainText("可合体");
  await expect(card.locator(".cx-grades summary")).toContainText("+55.6% · 5/9 点");
  await card.locator(".cx-grades summary").click();
  await expect(card.locator("tbody tr")).toHaveText([/普通.*0 点.*\+0%/s,/优秀.*1 点.*\+33.3%/s,/史诗.*2 点.*\+66.7%/s,/传奇.*3 点.*\+100%/s]);
  await page.locator(".codex-panel header button").click();
  await expect(page.locator(".pause-panel")).toBeVisible();
  expect(await page.evaluate(()=>window.__NS.game.run!.trackedRecipe)).toBe("stormgun");
});

test("机体与芯片档案区分已装配、已取得和未取得，隐藏未解锁的联动与配方",async ({page})=>{
  await page.evaluate(()=>{
    const d=window.__NS.game.save.data;
    d.chipVault={cryo_core:2,kinetic_core:0};
    d.meta.bag=1;
    d.chipLoadout=["cryo_core"];
  });
  await openGroup(page, "record");
  await page.locator('.menu-panel [data-act="codex"]').click();
  await selectTab(page,"chips");
  await expect(page.locator(".cx-strip")).toContainText("已取得 2/25");
  await expect(page.locator('.cx-item[data-arg="cryo_core"]')).toContainText("已装配");
  await expect(page.locator('.cx-item[data-arg="kinetic_core"]')).toContainText("已取得");
  await expect(page.locator('.cx-item[data-arg="last_stand"]')).toContainText("未取得");
  await expect(page.locator("#cx-cryo_core")).toContainText("史诗");
  await page.locator('.cx-item[data-arg="auto_attack"]').click();
  await expect(page.locator("#cx-auto_attack")).toContainText("传奇");
  await expect(page.locator("#cx-auto_attack")).toContainText("自动锁定");
  await expect(page.locator("#cx-auto_attack")).not.toContainText("全局伤害");
  await expect(page.locator("#cx-auto_attack")).toContainText("无法通过三合一合成");
  await expect(page.locator(".codex-panel")).not.toContainText(/绝对零度|冰霜射线/);
  await selectTab(page,"snakes");
  await expect(page.locator('.cx-item[data-arg="frost"]')).toContainText("未解锁");
  await expect(page.locator(".codex-panel")).not.toContainText(/绝对零度|冰霜射线/);
  await expect(page.locator(".codex-panel [data-arg='triads:zero']")).toHaveCount(0);
});

test("六个分类能查到末项，窄屏可收起详情，翻页后返回键始终可用",async ({page,isMobile})=>{
  if(isMobile) await page.setViewportSize({width:320,height:568});
  await page.evaluate(ids=>{
    const d=window.__NS.game.save.data;
    Object.assign(d.stats,{bestWave:20,wins:1,kills:1200});
    d.unlockedWeapons=ids;
    d.achievements.flawless_wave.unlocked=true;
    d.achievements.armor_break.unlocked=true;
  },MILESTONES.map(m=>m.id));
  await openGroup(page, "record");
  await page.locator('.menu-panel [data-act="codex"]').click();
  for(const [tab,n] of Object.entries({weapons:20,triads:12,chips:25,snakes:5,enemies:24,bosses:5})){
    await selectTab(page,tab);
    const items=page.locator(".cx-item");
    await expect(items).toHaveCount(n);
    await items.last().click();
    await expect(items.last()).toHaveAttribute("aria-expanded","true");
    const detail=page.locator(".cx-detail:not([hidden])");
    await expect(detail).toBeInViewport();
    await expect(page.locator(".codex-panel header button")).toBeInViewport();
    expect(await page.locator(".codex-panel, .cx-list, .cx-detail:not([hidden])").evaluateAll(rows=>
      rows.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
    await page.locator(".codex-panel img").evaluateAll(nodes=>Promise.all(nodes.map(n=>(n as HTMLImageElement).decode())));
    if(isMobile){
      await items.last().click();
      await expect(items.last()).toHaveAttribute("aria-expanded","false");
    }
  }
  await expect(page.locator(".cx-item").last()).toContainText("无尽模式");
  await page.locator(".codex-panel header button").click();
  await expect(page.locator(".menu-panel")).toBeVisible();
});
