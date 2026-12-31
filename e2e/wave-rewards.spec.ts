import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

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
      // 固定种子，未满级时抽出三张武器卡，满级后抽出三张全体卡。
      r.openingDraft = w < 9 ? 795 : 4048;
      g.pendingHyper = w === 24;
      g.endWave(boss);
      const cards = Array.from(document.querySelectorAll<HTMLElement>(".wave-reward .lv-card"));
      const keys = cards.map(c => c.dataset.key!);
      const key = w < 9 ? `weapon:${r.segs[1].id}:damage` : "global:allDamage";
      const index = cards.find(c => c.dataset.key === key)?.dataset.arg;
      if (!index) throw new Error(`第 ${w+1} 波没有 ${key}，实际抽到 ${keys.join(", ")}`);
      const gold = r.gold;
      g.endWave(boss);
      g.updateWave(60);
      const title = document.querySelector(".wave-reward h2")?.textContent;
      g.dispatchAct("waveReward",index);
      g.dispatchAct("waveReward",index);
      log.push({
        wave:r.wave, cleared:r.wavesCleared, title, kinds:keys.map(k=>k.split(":")[0]), unique:new Set(keys).size,
        goldUnchanged:r.gold===gold, level:r.segs[1].weaponLv, allDamage:r.perks.allDamage || 0,
        points:r.traitPoints, stage:g.save.resume()?.stage,
      });
      g.flight.skip();
    }
    return log;
  });
  for(let i=1; i<=25; i++) {
    expect(log[i-1]).toEqual({
      wave:i, cleared:i, title:`第 ${i} 波 · 清场奖励`, kinds:Array(3).fill(i<=9?"weapon":"global"), unique:3,
      goldUnchanged:true, level:Math.min(i+1,10), allDamage:Math.max(0,i-9)*6,
      points:Math.min(3,Math.floor(i/5)), stage:i===25?"hyper":i===20?"victory":"shop",
    });
  }
});

test("没有额外特性点时首章没有特性站，先攒点后合体，紫钻和引导仅在可用地图显示", async ({ page }) => {
  const out = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const early = [g.traitPad, r.traitPoints];
    // 即使有可升级的武器，首领清场也能给三张补给。
    r.openingDraft = 6; // 当前强化池中包含磁力回收的三张补给。
    r.wave = 4;
    g.phase = "cleanup";
    g.endWave(true);
    const credit = document.querySelector(".trait-credit")?.textContent;
    const point = g.save.resume()!;
    g.startRun(point);
    const utilities = document.querySelectorAll('.wave-reward .lv-card[data-key^="utility:"]').length;
    const magnet = document.querySelector<HTMLElement>('.wave-reward .lv-card[data-key="utility:magnet"]')!;
    g.dispatchAct("waveReward",magnet.dataset.arg!);
    const shop = g.save.resume()!;
    g.startRun(shop);
    g.dispatchAct("nextWave","");
    g.flight.skip();
    const head = g.run!.segs[0], pad = g.traitPad!;
    g.minimapOpen = true;
    g.renderHud();
    const hud = document.querySelector(".trait-signal")?.textContent;
    const map = document.querySelector<HTMLCanvasElement>("#minimap")!;
    const data = map.getContext("2d")!.getImageData(Math.round(pad.x / 20)-5, Math.round(pad.y / 20)-5, 10, 10).data;
    const violet = Array.from(data).some((n,i) => i%4 === 0 && n === 213 && data[i+1] === 153 && data[i+2] === 255);
    g.cam.x=pad.x;
    g.cam.y=pad.y+125;
    g.renderWorld();
    const marked = g.fieldMarkers.root.children.some(s => s.visible && s.label==="trait");
    Object.assign(head,pad);
    g.updatePickups(0);
    const waiting = [g.state, g.run!.traitPoints];
    g.enterPocket("trial","combat");
    return {early,credit,utilities,magnet:shop.run.perks.magnet,banks:[point.run.traitPoints,shop.run.traitPoints],
      hud,violet,marked,waiting,hidden:g.traitPad===null};
  });
  expect(out).toMatchObject({early:[null,0], credit:expect.stringContaining("特性点 +1"), utilities:3, magnet:1, banks:[1,1],
    hud:expect.stringContaining("特性点 ×1"),violet:true,marked:true,waiting:["play",1],hidden:true});
});

test("到站自主切换终极武器，每点三选一，保留和续玩都不会重抽或重扣", async ({ page, isMobile }) => {
  await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    if (r.segs.length < 3) g.addNormal();
    Object.assign(r.segs[1],{kind:"ultimate",weaponId:"stormgun"});
    Object.assign(r.segs[2],{kind:"ultimate",weaponId:"dragon"});
    r.wave = 10;
    r.traitPoints = 2;
    r.traitSeed = 121;
    g.startWave();
  });
  const visit = () => page.evaluate(() => {
    const g=window.__NS.game, head=g.run!.segs[0];
    Object.assign(head,g.station);
    g.updatePickups(0);
    Object.assign(head,g.traitPad);
    g.updatePickups(0);
  });
  await visit();
  const cards = page.locator(".trait-panel .lv-card");
  const press = async (n:number) => {
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 60);
    if(isMobile) await cards.nth(n-1).tap();
    else await page.keyboard.press(String(n));
  };
  await expect(cards).toHaveCount(3);
  await expect(page.locator(".trait-panel h2")).toContainText("风暴加特林");
  await page.locator('[data-act="switchTrait"][data-arg="dragon"]').click();
  await expect(page.locator(".trait-panel h2")).toContainText("龙息炮");
  const offered = await cards.allInnerTexts();
  await page.locator('[data-act="leaveTrait"]').click();
  await page.evaluate(() => window.__NS.game.updatePickups(0));
  await expect(cards).toHaveCount(0);
  expect(await page.evaluate(()=>window.__NS.game.run!.traitPoints)).toBe(2);
  await visit();
  await page.locator('[data-act="switchTrait"][data-arg="dragon"]').click();
  expect(await cards.allInnerTexts()).toEqual(offered);
  const selected=await cards.nth(1).getAttribute("data-key");
  await press(2);
  await expect(page.locator(".trait-panel h2")).toContainText("风暴加特林");
  const next = await cards.allInnerTexts();
  const old = await page.evaluate(() => {
    const g=window.__NS.game, saved=g.save.resume()!;
    g.startRun(saved);
    g.startWave();
    return [saved.stage, g.run!.segs[2].superTrait, g.run!.traitPoints, g.run!.segs[2].weaponLv];
  });
  expect(old).toEqual(["wave",selected,1,1]);
  await visit();
  expect(await cards.allInnerTexts()).toEqual(next);
  const finalKey = await cards.first().getAttribute("data-key");
  await press(1);
  await expect(cards).toHaveCount(0);
  const after = await page.evaluate(key => {
    const g=window.__NS.game;
    g.dispatchAct("pickTrait", key!);
    return [g.state, g.run!.traitPoints, g.traitPad, g.save.resume()?.run.traits];
  }, finalKey);
  expect(after).toEqual(["play",0,null,{dragon:selected,stormgun:finalKey}]);
});

test("旧特性弹窗断点补发点数，波内新合体和消耗随波初断点一起回退", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 4;
    g.phase = "cleanup";
    g.endWave(true);
    const legacy = g.save.resume()!;
    delete legacy.run.traitPoints;
    delete legacy.run.traitSeed;
    legacy.stage = "trait";
    g.save.checkpoint(legacy);
    g.startRun(g.save.resume());
    const migrated = [g.run!.traitPoints, !!document.querySelector(".shop-panel"), !!document.querySelector(".trait-panel")];
    g.dispatchAct("nextWave","");
    g.flight.skip();
    const r = g.run!;
    const before = r.segs[1].weaponId;
    Object.assign(r.segs[1],{kind:"ultimate",weaponId:"stormgun"});
    Object.assign(r.segs[0],g.traitPad);
    g.updatePickups(0);
    const key = document.querySelector<HTMLElement>(".trait-panel .lv-card")!.dataset.key!;
    g.dispatchAct("pickTrait",key);
    const after = [r.traitPoints, r.segs[1].superTrait === key];
    const saved = g.save.resume()!;
    return { migrated, after, rolledBack:[saved.stage, saved.run.traitPoints, saved.run.segs[1].weaponId === before, !saved.run.traits] };
  });
  expect(result).toEqual({ migrated:[1,true,false], after:[0,true], rolledBack:["wave",1,true,true] });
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
    Object.assign(r.perks,{allDamage:10,allRate:2.8,allRange:6,armor:3});
    const next=measure();
    const h=r.segs[0], before=h.shield!;
    h.invuln=0;g.hurtSeg(h,20);
    return {gain:prev.map((n,i)=>Math.round(1000*(next[i]/n-1))/10), loss:before-h.shield!,lv:s.weaponLv};
  });
  expect(out).toMatchObject({gain:[10,6,2.8],lv:1});
  // 增加 3 点护甲后，20 点轻击先扣 5，余下 8 点护甲仍降低伤害。
  expect(out.loss).toBeCloseTo(15 ** 2 / 23, 8);
});

test("首领清场卡达标后合体，进补给站不强制选择，下一波到特性站才能升级", async ({page, isMobile}) => {
  await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.grantTestGun("shotgun", 10);
    g.grantTestGun("tesla", 10);
    r.wave = 4;
    g.phase = "cleanup";
    // 固定抽牌种子，让被抽中的那把武器从 Lv9 升到 Lv10。
    r.openingDraft = 795;
    r.segs[1].weaponLv = 9;
    g.endWave(true);
  });
  const card = page.locator('.wave-reward .lv-card[data-key^="weapon:"][data-key$=":damage"]');
  await expect(card).toContainText("Lv9");
  if (isMobile) await card.tap();
  else await card.click();
  await expect(page.locator(".assembly [data-fuse=stormgun]")).toBeVisible();
  expect(await page.evaluate(() => window.__NS.game.armoryUsed())).toBe(3);
  await page.locator(".assembly [data-fuse=stormgun]").click();
  await page.locator(".assembly.assembling button").click();
  await expect(page.locator(".shop-panel")).toBeVisible();
  await expect(page.locator(".trait-panel")).toHaveCount(0);
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.armoryUsed(),g.run!.segs.length-1,g.save.resume()?.stage,g.run!.traitPoints];
  })).toEqual([1,1,"shop",1]);
  await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 60);
  const nextWave = page.locator('[data-act="nextWave"]');
  if (isMobile) await nextWave.tap();
  else await nextWave.click();
  await expect(page.locator(".map-flight")).toBeVisible();
  if (isMobile) await page.locator(".map-flight button").tap();
  else await page.locator(".map-flight button").click();
  await expect(page.locator(".map-flight")).toHaveCount(0);
  await page.evaluate(() => {
    const g=window.__NS.game;
    Object.assign(g.run!.segs[0],g.traitPad);
    g.updatePickups(0);
  });
  await expect(page.locator(".trait-panel h2")).toContainText("风暴加特林");
  await expect(page.locator(".trait-panel .lv-card")).toHaveCount(3);
});

test("诅咒深渊只给经验，不发特性点，不弹特性卡，回程逻辑保持原样",async ({page})=>{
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
        g.updatePocket(14);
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

      return [point.stage, !!offered, g.phase, g.state, g.run!.wave, g.run!.wavesCleared, g.run!.traitPoints, g.run!.segs[1].superTrait];
    }
    return [trip("combat",true), trip("wave",true), trip("combat",false)];
  });
  expect(out).toEqual([["wave",false,"fight","play",2,0,0,undefined], ["wave",false,"fight","play",2,0,0,undefined],["cleanup","cursed",true,false,false]]);
});

test("第四张升级卡可以键选，长按数字不会代选下一张", async ({page})=>{
  await page.evaluate(()=>{
    const g = window.__NS.game;
    g.save.data.meta.choice=1;
    g.run!.pendingLv=2;
    g.runRng=()=>0.999;
    g.openLevelUp();
  });
  await expect(page.locator(".xp-reward .lv-card")).toHaveCount(4);
  await expect(page.locator('.xp-reward .lv-card[data-key^="utility:"]')).toHaveCount(4);
  await page.keyboard.down("4");
  await page.waitForFunction(()=>window.__NS.game.run!.pendingLv===1);
  await page.waitForFunction(()=>performance.now()-window.__NS.game.actionGate.lastAt>60);
  await page.keyboard.down("4");
  await page.keyboard.up("4");
  await expect(page.locator(".xp-reward")).toBeVisible();
  await page.keyboard.press("4");
  await expect(page.locator(".xp-reward")).toBeHidden();
});

test("额外特性点开局发放，传奇芯片支持同一把武器连选三次，续玩不再扣点", async ({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game,d=g.save.data;
    d.souls=1000;
    d.meta.bag=1;
    d.chipVault={trait_core:3};
    d.chipLoadout=["trait_core"];
    g.showMenu();
    g.showMeta("tree");
  });
  const buy=page.locator('[data-act="buyMeta"][data-arg="traitReserve"]');
  for(let i=0;i<3;i++) await buy.click();
  await expect(buy).toBeDisabled();
  const start=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    const r=g.run!;
    Object.assign(r.segs[1],{kind:"ultimate",weaponId:"stormgun",weaponLv:1});
    g.startWave();
    Object.assign(r.segs[0],g.traitPad);
    g.updatePickups(0);
    return [r.traitPoints,r.traitBonus,g.save.data.souls];
  });
  expect(start).toEqual([3,3,640]);
  const picks:string[]=[];
  for(let i=0;i<3;i++){
    await expect(page.locator(".trait-panel .sub")).toContainText(i+"/3");
    const cards=page.locator('[data-act="pickTrait"]');
    await expect(cards).toHaveCount(3);
    const offered=await cards.evaluateAll(els=>els.map(el=>el.getAttribute("data-key")!));
    expect(new Set([...picks,...offered]).size).toBe(3+i);
    picks.push(offered[0]);
    await page.waitForFunction(()=>performance.now()-window.__NS.game.actionGate.lastAt>80);
    await cards.first().click();
    const saved=await page.evaluate(key=>{
      const g=window.__NS.game;
      g.dispatchAct("pickTrait",key);
      const point=g.save.resume()!;
      return [point.run.traitPoints,point.run.traits?.stormgun,g.run!.segs[1].superTrait];
    },offered[0]);
    const learned=i===0?picks[0]:picks;
    expect(saved).toEqual([2-i,learned,learned]);
  }
  await expect(page.locator(".trait-panel")).toHaveCount(0);
  const states=await page.evaluate(()=>{
    const g=window.__NS.game;
    return [2,0,3].map(grade=>{
      g.save.data.chipLoadout=grade?["trait_core"]:[];
      g.save.data.chipVault.trait_core=grade===2?2:3;
      g.startRun(g.save.resume()!);
      return [g.run!.traitPoints,g.run!.segs[1].superTrait];
    });
  });
  expect(states).toEqual([[0,picks.slice(0,2)],[0,picks[0]],[0,picks]]);
});
