import { expect, test } from "@playwright/test";

test("暂停背包能查阅主炮、辅助、尾武、羁绊和背包，查看不更改装配", async ({page,isMobile})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady);
  const before=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    Object.assign(g.save.data.stats,{bestWave:20,wins:1,kills:1200});
    g.save.data.unlockedWeapons=["plasma"];
    g.save.data.meta.armory=3;
    g.startRun();g.startWave();
    const r=g.run!;
    g.grantTestGun("plasma",3);
    g.grantTestGun("tesla",2);
    g.grantTestGun("shotgun",1);
    g.addNormal();
    Object.assign(r.segs[5],{kind:"support",support:"relay",supportLevel:2});
    Object.assign(r,{bagUnlocked:true,wave:9,gold:125,socketUpgrades:2,chips:["bounty_magnet"],
      chipInUse:{bounty_magnet:2},chipBag:{bounty_magnet:3,ram_breaker:1,auto_nanobot:1,early_fuse:0,
        blast_core:0,cryo_core:0,heat_core:2,arc_core:1,kinetic_core:0,edge_core:1},
      perks:{allArea:6,armor:4,luck:1,magnet:1,thunder:1}});
    g.checkEvolve();
    g.togglePause();
    return JSON.stringify([r.chips,r.chipBag,r.chipInUse,r.perks,r.gold]);
  });
  const pause=page.locator(".pause-panel");
  await expect(pause.locator(".pause-header")).toContainText("波次 2-5");
  await expect(pause.locator(".pause-weapons .inspect-btn")).toHaveCount(6);
  await expect(pause.locator(".chip-grid button")).toHaveCount(9);
  await expect(pause.locator(".chip-port[data-arg=bounty_magnet]")).toContainText("↑");
  const card=page.locator("#inspectLayer .inspect-card");
  if(!isMobile){
    await pause.locator("[data-inspect-pause=magnet]").hover();
    await expect(card).toContainText("拾取半径 +36");
    await pause.locator("h2").hover();
    await expect(card).toHaveCount(0);
  }
  for (const [selector,copy] of [
    [".pause-weapons [data-inspect-seg='2']","等离子球"],
    ["[data-inspect-pause=support-5]","火控加速器"],
    ["[data-inspect-offer=tail]","双月横斩"],
    ["[data-inspect-pause=allArea]","全体攻击范围 +6%"],
    ["[data-inspect-pause=thunder]","雷神之怒"],
    ["[data-inspect-pause=kinetic]","本流派伤害"],
    ["[data-inspect-c=bounty_magnet]","实战仍为史诗"],
    ["[data-inspect-c=arc_core]","电弧接力芯片"]
  ]){
    await pause.locator(selector).click();
    await expect(card).toContainText(copy);
    await expect(card.locator(".inspect-equip")).toHaveCount(0);
    await page.locator(".inspect-close").click();
    await expect(card).toHaveCount(0);
  }
  if (isMobile) await page.setViewportSize({width:320,height:568});
  await expect(pause.locator('[data-act="resume"]')).toBeInViewport({ratio:0.99});
  await expect(pause.locator('[data-act="abandon"]')).toBeInViewport({ratio:0.99});
  expect(await pause.evaluate(el=>[el,...el.querySelectorAll(".pause-scroll,.pause-grid,.chip-grid,.chip-sockets,.pause-actions,.triad-parts")].every(e=>e.scrollWidth<=e.clientWidth+1))).toBe(true);
  await pause.locator('[data-act="resume"]').click();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    return [g.state,JSON.stringify([r.chips,r.chipBag,r.chipInUse,r.perks,r.gold])];
  })).toEqual(["play",before]);
});
