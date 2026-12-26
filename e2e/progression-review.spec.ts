import { expect, test } from "@playwright/test";

test.beforeEach(async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
});

test("角色只提示里程碑，主武器位超过长度时可定位扩容且仍允许购买",async({page})=>{
  await page.locator('.snake-card[data-arg="ember"]').click();
  const note=page.locator("#snakeSummary .unlock-note");
  await expect(note).toContainText("材料 1/3");
  await expect(note).toContainText("累计击杀 250");
  await expect(note).not.toContainText("火焰喷射器");
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.meta.armory=3;
    g.save.data.souls=200;
    g.showMeta();
  });
  const slot=page.locator('[data-meta="armory"]');
  await expect(slot).toContainText("需长到 7 节");
  await page.locator('[data-act="locateCapacity"]').click();
  await expect(page.locator('[data-meta="slots"]')).toBeFocused();
  await slot.locator('[data-act="buyMeta"]').click();
  await expect(slot).toContainText("7/13");
  await page.evaluate(()=>window.__NS.game.showAchievements());
  await expect(page.locator('.ach-panel')).toContainText("勋章积分 0 / 25");
});

test("已装芯片升品需在维修站确认，背包先更新，确认结果跨刷新保留",async({page})=>{
  const take=await page.evaluate(()=>{
    const g=window.__NS.game;
    Object.assign(g.save.data,{chipVault:{blast_core:0},chipLoadout:["blast_core"]});
    g.save.data.meta.bag=1;g.startRun();g.startWave();
    const h=g.run!.segs[0];
    g.collect({kind:"relic",v:1,x:h.x,y:h.y,chip:{id:"blast_core",boss:true,grade:1}});
    g.collect({kind:"relic",v:1,x:h.x,y:h.y,chip:{id:"blast_core",boss:true,grade:2}});
    window.__NS.skipToShop();
    return [g.run!.chipInUse?.blast_core,g.run!.chipBag?.blast_core,g.save.data.chipVault.blast_core];
  });
  expect(take).toEqual([0,2,2]);
  const resume=async()=>{
    await page.reload();
    await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
    await page.locator(".start-btn").click();
    await page.locator('[data-act="openService"]').click();
  };
  await resume();
  const apply=page.locator('[data-act="applyChipGrades"]');
  await expect(apply).toContainText("普通 → 史诗");
  await apply.click();
  await expect(apply).toHaveCount(0);
  await resume();
  await expect(apply).toHaveCount(0);
  await expect(page.locator('.chip-port[data-arg="blast_core"]')).toContainText("史诗");
});

test("一击溢出和破甲的有效伤害在结算页与复制战报中一致",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();g.startWave();g.lootRng=()=>.99;
    const e=g.spawnEnemy("grunt")!;
    e.hp=1;
    g.hurtEnemy(e,100,{src:"blaster"});
    g.spawnBoss(0);g.skipBossCutin();
    const part=g.bossParts.find(p=>p.part==="carapace")!;
    part.hp=50;
    g.hurtBossPart(part,50,"blaster");
    return [g.run!.dmgByWeapon.blaster,g.settleAnalyticsHtml(),g.buildBattleReport()];
  });
  expect(result[0]).toBe(51);
  for(const text of result.slice(1))expect(text).toContain("有效伤害 51（本体 1 + 部件 50） · 溢出 99");
});
