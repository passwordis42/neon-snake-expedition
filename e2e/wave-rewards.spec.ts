import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies = [];
  });
});

test("从第一波连过四章和无尽首领，每波只给一次三选一，通关和超维核心顺序正确", async ({page})=>{
  const log = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const log = [];
    for (let w=0;w<25;w++) {
      const boss = w%5===4;
      g.phase = "cleanup";
      g.state = "play";
      r.wave = w;
      r.endless = w >= 20;
      g.pendingHyper = w === 24;
      g.endWave(boss);
      const cardCount = document.querySelectorAll(".wave-reward .lv-card").length;
      const gold = r.gold;
      g.endWave(boss);
      g.updateWave(60);
      const title = document.querySelector(".wave-reward h2")?.textContent;
      g.dispatchAct("waveReward","0");
      g.dispatchAct("waveReward","0");
      log.push([r.wave,r.wavesCleared,cardCount,title,r.gold===gold,r.segs[1].weaponLv,g.save.resume()?.stage]);
      g.flight.skip();
    }
    return log;
  });
  for(let i=1; i<=25; i++) {
    expect(log[i-1]).toEqual([i,i,3,`第 ${i} 波 · 清场奖励`,true,i+1,i===25?"hyper":i===20?"victory":"shop"]);
  }
});

test("同场两把终极分别三选一，半途读档保留选择，下个首领不再发同款特性", async ({ page, isMobile }) => {
  await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    Object.assign(r.segs[1],{kind:"ultimate",weaponId:"stormgun"});
    Object.assign(r.segs[2],{kind:"ultimate",weaponId:"dragon"});
    r.wave=4;
    g.phase="cleanup";
    g.endWave(true);
  });
  const wave = page.locator(".wave-reward");
  await expect(wave.locator('[data-key^="global:"]')).toHaveCount(2);
  await expect(wave.locator('[data-key^="weapon:"]')).toHaveCount(0);
  const press = async (n: number)=>{
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 60);
    if(isMobile) await page.locator(".lv-card").nth(n-1).tap();
    else await page.keyboard.press(String(n));
  };
  await press(1);
  const cards=page.locator(".trait-panel .lv-card");
  await expect(page.locator(".trait-panel h2")).toContainText("风暴加特林");
  await expect(cards).toHaveCount(3);
  const chosen=await cards.nth(1).getAttribute("data-key");
  await press(2);
  await expect(page.locator(".trait-panel h2")).toContainText("龙息炮");
  const offered=await cards.allInnerTexts();
  const old=await page.evaluate(()=>{
    const g=window.__NS.game, point=g.save.resume()!;
    g.startRun(point);
    return [point.stage,g.run!.segs[1].superTrait, g.run!.segs[1].weaponLv, g.run!.segs[2].weaponLv];
  });
  expect(old).toEqual(["trait",chosen,1,1]);
  expect(await cards.allInnerTexts()).toEqual(offered);
  await press(3);
  await expect(page.locator(".shop-panel")).toBeVisible();
  const after=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.flight.skip();
    const save=g.save.resume()!;
    g.startRun(save);
    const r=g.run!;
    const traits=r.segs.filter(s=>s.superTrait).map(s=>s.superTrait);
    r.wave=9;
    g.phase="cleanup";g.state="play";
    g.endWave(true);
    g.dispatchAct("waveReward","1");
    return [traits, g.flight.active, g.save.resume()?.stage];
  });
  expect(after).toEqual([[chosen,expect.stringMatching(/^dragon_/)],false,"shop"]);
  await expect(cards).toHaveCount(0);
});

test("全体增益实际强化终极火力、射程和射速，护甲减伤",async ({page})=>{
  const out=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, s=r.segs[1];
    Object.assign(s,{kind:"ultimate",weaponId:"stormgun"});
    const foe=g.spawnEnemy("grunt")!;
    Object.assign(foe,{x:s.x+130,y:s.y,armT:0,hp:50000,maxHp:50000});
    const measure=()=>{
      s.cd=0; g.bullets=[];g.updateWeapons(0.01);
      const b=g.bullets.find(b=>b.src==="stormgun")!;
      s.cd=1;g.updateWeapons(0.1);
      return [b.dmg,b.life,1-s.cd];
    };
    const prev=measure();
    Object.assign(r.perks,{allDamage:10,allRate:7,allRange:6,armor:3});
    const next=measure();
    const h=r.segs[0], before=h.shield!;
    h.invuln=0;g.hurtSeg(h,10);
    return {gain:prev.map((n,i)=>Math.round(100*(next[i]/n-1))), loss:before-h.shield!,lv:s.weaponLv};
  });
  expect(out).toEqual({gain:[10,6,7],loss:7,lv:1});
});

test("首领清场卡令第三把武器达标，当场合体先选特性，手机抬手不会代选", async ({page, isMobile}) => {
  await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.giveWeapon("shotgun", 10);
    g.giveWeapon("tesla", 10);
    r.segs[1].weaponLv = 10;
    r.wave = 4;
    g.phase = "cleanup";
    // 固定抽牌种子，让被抽中的那把武器从 Lv9 升到 Lv10。
    r.openingDraft = 0;
    r.segs[1].weaponLv = 9;
    g.endWave(true);
  });
  const card = page.locator(".wave-reward .lv-card").first();
  await expect(card).toContainText("Lv9");
  if (isMobile) await card.tap();
  else await card.click();
  await expect(page.locator(".assembly [data-fuse=stormgun]")).toBeVisible();
  expect(await page.evaluate(() => window.__NS.game.armoryUsed())).toBe(3);
  await page.locator(".assembly [data-fuse=stormgun]").click();
  await page.locator(".assembly.assembling button").click();
  await expect(page.locator(".trait-panel h2")).toContainText("风暴加特林");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.armoryUsed(),g.run!.segs.length-1,g.save.resume()?.stage,g.flight.active];
  })).toEqual([1,2,"trait",false]);
  const choice = page.locator(".trait-panel .lv-card").first();
  if (isMobile) await choice.tap();
  else await choice.click();
  await page.locator('[data-act="nextWave"]').click();
  await expect(page.locator(".map-flight")).toBeVisible();
  if (isMobile) await page.locator(".map-flight button").tap();
  else await page.locator(".map-flight button").click();
  await expect(page.locator(".map-flight")).toHaveCount(0);
});

test("诅咒深渊击杀后发特性，回到原战斗或直接开战，增援结束不强制退出",async ({page})=>{
  const out = await page.evaluate(()=>{
    const g = window.__NS.game;
    function trip(source: "combat"|"wave", win: boolean) {
      g.startRun();
      g.startWave();
      const r = g.run!;
      r.wave = 2;
      g.waveT = 12;
      Object.assign(r.segs[1],{kind:"ultimate",weaponId:"zero"});
      g.enterPocket("cursed", source);
      g.flight.skip();
      g.skipBossCutin();
      if (!win) {
        g.updatePocket(45);
        g.updatePocket(30);
        g.exitPocket();
        return [g.phase, g.pocket?.type, g.enemies.some(e => e.boss && !e.dead), !!r.reward, g.flight.active];
      }
      g.killEnemy(g.enemies.find(e=>e.boss)!);
      g.updatePocket(0);
      g.updatePocket(5);
      g.flight.skip();
      g.dispatchAct("lvSkip","");
      const point = g.save.resume()!;
      const offered = document.querySelector<HTMLDivElement>(".trait-panel .lv-card")?.dataset.key;
      if (point.stage === "trait") g.startRun(point);
      if (offered) g.dispatchAct("pickTrait",offered);
      return [point.stage, !!offered, g.phase, g.state, g.run!.wave, g.run!.wavesCleared, g.run!.segs[1].superTrait === offered, g.save.resume()?.stage];
    }
    return [trip("combat",true), trip("wave",true), trip("combat",false)];
  });
  expect(out).toEqual([["wave",true,"fight","play",2,0,true,"wave"], ["trait",true,"fight","play",2,0,true,"wave"],["cleanup","cursed",true,false,false]]);
});

test("第四张升级卡可以键选，长按数字不会代选下一张", async ({page})=>{
  await page.evaluate(()=>{
    const g = window.__NS.game;
    g.save.data.meta.choice=1;
    g.run!.pendingLv=2;
    g.openLevelUp();
  });
  await expect(page.locator(".xp-reward .lv-card")).toHaveCount(4);
  await page.keyboard.down("4");
  await page.waitForFunction(()=>window.__NS.game.run!.pendingLv===1);
  await page.waitForFunction(()=>performance.now()-window.__NS.game.actionGate.lastAt>60);
  await page.keyboard.down("4");
  await page.keyboard.up("4");
  await expect(page.locator(".xp-reward")).toBeVisible();
  await page.keyboard.press("4");
  await expect(page.locator(".xp-reward")).toBeHidden();
});
