import { openGroup } from "./menu-helpers";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
});

test("机库手选同品质材料，可取消和改选，确认后升品且不能重复扣除", async ({page}, info) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    Object.assign(g.save.data.meta,{bag:1,sockets:1});
    Object.assign(g.save.data,{chipVault:{blast_core:0,cryo_core:0,heat_core:0,arc_core:0,ram_breaker:0,ram_volley:1},
      chipLoadout:["blast_core","ram_breaker"],chipUnread:["cryo_core","heat_core","arc_core"]});
    g.save.persist();
  });
  if (info.project.name === "mobile-portrait") await page.setViewportSize({width:320,height:568});
  const click = async (selector: string) => info.project.use.hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
  await openGroup(page, "lab");
  await click('.menu-panel [data-arg="chips"]');
  const main = '.chip-port[data-arg="blast_core"]', open = '[data-act="chipFuseOpen"]';
  const confirm = '[data-act="chipFuseConfirm"]', first = '[data-arg="cryo_core.0"]';
  await click(main);
  await click(open);
  await expect(page.locator(".chip-materials button")).toHaveCount(3);
  await expect(page.locator(".chip-materials")).not.toContainText("破障");
  await expect(page.locator(".chip-materials")).not.toContainText("冲撞齐射");
  await expect(page.locator("#inspectLayer")).toContainText("伤害 +24%");
  await click(first);
  await expect(page.locator(confirm)).toBeDisabled();
  await click('[data-act="inspectClose"]');
  await click(main);
  await click(open);
  await expect(page.locator(".chip-fuse-status")).toHaveText("已选材料 0 / 2");
  await click(first);
  await click('[data-arg="arc_core.0"]');
  await click('[data-arg="arc_core.0"]');
  await click('[data-arg="heat_core.0"]');
  await expect(page.locator(".chip-fuse-status")).toContainText("深冷凝晶");
  await expect(page.locator(confirm)).toBeInViewport({ratio:.99});
  expect(await page.locator("#inspectLayer .inspect-card").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  await click(confirm);
  await expect(page.locator("#inspectLayer")).toContainText("合成成功 · 已升至优秀");
  await expect(page.locator(main)).toContainText("优秀");
  const after = await page.evaluate(() => {
    const g = window.__NS.game;
    g.dispatchAct("chipFuseConfirm","blast_core");
    return [g.save.data.chipLoadout,g.save.data.chipVault,g.save.data.chipUnread];
  });
  expect(after).toEqual([["blast_core","ram_breaker"],{blast_core:1,arc_core:0,ram_breaker:0,ram_volley:1},["arc_core"]]);
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await openGroup(page, "lab");
  await click('.menu-panel [data-arg="chips"]');
  await expect(page.locator(main)).toContainText("优秀");
  await expect(page.locator(".chip-item")).toHaveCount(2);
});

test("补给站升品特性扩展芯片只提高上限，卸下后保留已选特性", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.meta.bag = 1;
    g.startRun();
    g.startWave();
    const r = g.run!;
    const {x,y} = r.segs[0];
    r.wave = 10;
    r.traitPoints = 0;
    r.traits = {stormgun:["storm_triple","storm_burst"]};
    Object.assign(r.segs.find(s=>s.weaponId)!,{kind:"ultimate",weaponId:"stormgun",superTrait:"storm_triple"});
    for (let i=0; i<3; i++) g.collect({kind:"relic",x,y,v:1,chip:{id:"trait_core",grade:2,boss:false}});
    window.__NS.skipToShop();
  });
  const status = () => page.evaluate(() => {
    const r = window.__NS.game.run!;
    return [r.chipBag?.trait_core, r.traitPoints, r.segs.find(s=>s.weaponId==="stormgun")?.superTrait, r.traits?.stormgun];
  });
  const selected = ["storm_triple","storm_burst"];
  await page.locator("[data-act=openService]").click();
  await page.locator('.chip-item[data-arg="trait_core"]').click();
  await expect(page.locator("#inspectLayer")).toContainText("上限 +1");
  await page.locator("[data-act=equipChip]").click();
  expect(await status()).toEqual([2,0,selected,selected]);
  await page.locator('.chip-port[data-arg="trait_core"]').click();
  await page.locator("[data-act=chipFuseOpen]").click();
  await page.locator('[data-arg="trait_core.0"]').click();
  await page.locator('[data-arg="trait_core.1"]').click();
  await page.locator("[data-act=chipFuseConfirm]").click();
  await expect(page.locator("#inspectLayer")).toContainText("上限 +2");
  expect(await status()).toEqual([3,0,selected,selected]);
  await page.locator("[data-act=equipChip]").click();
  expect(await status()).toEqual([3,0,selected[0],selected]);
});

test("拾得三枚同款，暂停只读，补给站三合一提升实战效果并保存至断点", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.meta.bag = 1;
    g.startRun();
    g.startWave();
    const {x,y} = g.run!.segs[0];
    for (let i=0;i<3;i++) g.collect({kind:"relic",x,y,v:1,chip:{id:"blast_core",grade:0,boss:false}});
    g.togglePause();
  });
  await page.locator('.chip-item[data-arg="blast_core"]').click();
  await expect(page.locator("#inspectLayer [data-act=chipFuseOpen]")).toHaveCount(0);
  await page.locator('[data-act="inspectClose"]').click();
  await page.evaluate(() => {
    window.__NS.game.togglePause();
    window.__NS.skipToShop();
  });
  await page.locator("[data-act=openService]").click();
  await page.locator('.chip-item[data-arg="blast_core"]').click();
  await expect(page.locator("#inspectLayer")).toContainText("普通 × 3");
  await page.locator("[data-act=equipChip]").click();
  await page.locator('.chip-port[data-arg="blast_core"]').click();
  await page.locator("[data-act=chipFuseOpen]").click();
  await page.locator('[data-arg="blast_core.0"]').click();
  await page.locator('[data-arg="blast_core.1"]').click();
  await page.locator("[data-act=chipFuseConfirm]").click();
  await expect(page.locator("#inspectLayer")).toContainText("合成成功");
  const profile = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const {x,y} = r.segs[0];
    g.enemies = [];
    const e = g.spawnEnemy("grunt",false,{x:x+40,y})!;
    Object.assign(e,{x:x+40,y,hp:1000,maxHp:1000,armT:0,r:8});
    g.explode(x,y,65,100,"mine");
    return [g.save.data.chipStacks.blast_core,r.chips,g.save.resume()?.run.chipBag,1000-e.hp];
  });
  expect(profile).toEqual([[0,1,0,0],["blast_core"],{blast_core:1},124]);
});
