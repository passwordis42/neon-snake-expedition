import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    while (g.run!.segs.length<5 && g.addNormal()) {}
    g.startWave();
    g.lootRng = () => 0.99;
    g.enemies = [];
    g.pickups = [];
  });
});

test("满能量遇敌保持蓄能，按 Q 才消耗并伤害目标，护盾与超频键不再生效", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    r.ult = 100;
    r.segs[1].cd = 2;
    r.segs[0].shield = 0;
    g.renderHud();
  });
  for (const key of ["KeyE", "KeyR"]) await page.keyboard.press(key);
  await page.mouse.click(280, 210, { button: "right" });
  await expect(page.locator(".skill-key")).toHaveCount(2);
  await expect(page.locator("#skillQBtn,#skillEBtn")).toHaveCount(0);
  await expect(page.locator("#ultBtn")).toBeEnabled();
  await expect(page.locator(".hud-ult")).toContainText("大招");
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, h = r.segs[0];
    const keys = [r.ult, r.segs[1].cd, h.shield];
    g.updatePlay(1/60);
    const empty = r.ult;
    const target = g.spawnEnemy("grunt", false, { x: h.x + 620, y: h.y })!;
    target.armT = 0;
    target.hp = target.maxHp = 1000;
    g.updatePlay(1/60);
    const far = r.ult;
    target.x = h.x + 140;
    g.cam.x = h.x - g.viewW / (2 * g.zoom);
    g.updatePlay(1/60);
    const hidden = r.ult;
    g.cam.x = h.x;
    g.cam.y = h.y;
    target.armT = 0.5;
    g.updatePlay(1/60);
    const warning = r.ult;
    target.armT = -0.01;
    g.updatePlay(1/60);
    return { keys, empty, far, hidden, warning, ult: r.ult, hp: target.hp };
  });
  expect(result).toMatchObject({ keys: [100, 2, 0], empty: 100, far: 100, hidden: 100, warning: 100, ult: 100, hp: 1000 });
  await page.keyboard.press("KeyQ");
  const cast = await page.evaluate(() => {
    const g = window.__NS.game;
    return { energy:g.run!.ult, hp:g.enemies[0].hp, state:g.state };
  });
  expect(cast).toMatchObject({ energy:0, state:"cutin" });
  expect(cast.hp).toBeLessThan(result.hp);
  await expect(page.locator("#ultBtn")).toBeDisabled();
});

test("不足、长按、暂停、清场拾取期间都不会误放大招，战斗中可主动点按", async ({ page, isMobile }) => {
  const btn = page.locator("#ultBtn");
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.ult = 99;
    g.renderHud();
  });
  await expect(btn).toBeDisabled();
  await page.keyboard.down("KeyQ");
  const energy = () => page.evaluate(() => window.__NS.game.run!.ult);
  expect(await energy()).toBe(99);
  await page.evaluate(() => window.__NS.game.run!.ult = 100);
  await page.keyboard.down("KeyQ");
  await page.keyboard.up("KeyQ");
  expect(await energy()).toBe(100);
  await page.evaluate(() => window.__NS.game.togglePause());
  await page.keyboard.press("KeyQ");
  expect(await energy()).toBe(100);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.togglePause();
    g.phase = "cleanup";
    g.pickupT = 5;
    g.renderHud();
  });
  await expect(btn).toBeDisabled();
  await page.keyboard.press("KeyQ");
  expect(await energy()).toBe(100);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.pickupT = undefined;
    g.phase = "fight";
    g.renderHud();
  });
  await expect(btn).toBeEnabled();
  if (isMobile) await btn.tap();
  else await btn.click();
  expect(await energy()).toBe(0);
  await expect(page.locator("#cutinBanner")).toBeVisible();
});

test("首领场只设一座维修台，路过免费、启动扣费、离开暂停、耗尽撤场",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    r.wave=4; r.gold=24; r.repairZone=true;
    g.startWave();
    g.skipBossCutin();
    const pad=g.repairPad!;
    const h=r.segs[0], gun=r.segs[1];
    Object.assign(gun,{hp:0,paralyzed:true,maxHp:200});
    Object.assign(h,{x:pad.x,y:pad.y});
    g.pickups=[];
    g.updatePickups(1);
    const crossed=[r.gold,gun.hp];
    g.coil.s.phase="hold";
    for(let i=0;i<37;i++)g.updatePickups(1/60);
    const start=[r.gold,gun.hp,!!pad.bay?.paid];
    g.autoPauseForBackground();
    const kept=g.repairPad===pad;
    g.state="play";
    h.x+=200;
    g.updatePickups(4);
    const away=gun.hp;
    h.x-=200;
    for(let i=0;i<120;i++)g.updatePickups(1/60);
    g.renderWorld();
    const online=!gun.paralyzed;
    for(let i=0;i<190;i++)g.updatePickups(1/60);
    return {crossed,start,kept,away,online,end:[gun.hp,r.gold,g.repairPad]};
  });
  expect(result).toEqual({crossed:[24,0],start:[12,0.5,true],kept:true,away:0.5,online:true,end:[150,12,null]});
});

test("轨道空投立刻装配辅助，全部装满后送重甲，不赠送未开放主武器",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.save.data.stats.bestWave=1;
    const h=r.segs[0], gold=r.gold;
    for (let i=0;i<2;i++) {
      g.startLiveEvent("orbital_drop");
      Object.assign(h,{x:g.liveEvent!.x,y:g.liveEvent!.y});
      g.updateR4(4);
      g.updateR4(4);
    }
    g.renderWorld();
    return [r.gold-gold,g.pickups.filter(p=>p.kind==="crate").length,r.segs.filter(s=>s.support==="medic").length,
      r.segs.filter(s=>s.kind==="heavy").length,g.armoryUsed()];
  });
  expect(result).toEqual([12,2,1,1,1]);
});

test("蛇节满载时空投折为金币，保留原有武器和辅助装备", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.save.data.stats.bestWave = 7;
    r.wave = 3;
    r.gold = 100;
    window.__NS.skipToShop();
    r.shopOffers = [{kind:"support",id:"medic"}, {kind:"support",id:"field"}, {kind:"support",id:"relay"}];
    g.renderShop();
    for (const id of ["medic","field","relay"]) g.installUnit(id);
    g.startWave();
    const gold = r.gold;
    const modules = () => r.segs.map(s => s.weaponId ?? s.support ?? s.kind);
    const before = modules();
    g.startLiveEvent("orbital_drop");
    Object.assign(r.segs[0],{x:g.liveEvent!.x,y:g.liveEvent!.y});
    g.updateR4(4);
    const gun = r.segs.find(s => s.weaponId)!;
    g.updatePickups(0);
    return [r.gold-gold, r.segs.length, before, modules(), gun.weaponLv, r.xp];
  });
  const expected = ["head","blaster","medic","field","relay"];
  expect(result).toEqual([18,5,expected,expected,2,0]);
});

test("熔核霸王的尾迹按时间结算，离开熔岩不再加伤，重新出发无残留",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    r.char="ember";
    for(let i=0;i<65;i++)g.updatePlay(1/60);
    const count=g.lava.length;
    const p=g.lava[Math.floor(count/3)];
    const e=g.spawnEnemy("grunt")!;
    Object.assign(e,{x:p.x,y:p.y,hp:1000,maxHp:1000});
    g.lava.push({...p});
    g.updatePassives(0.25);
    const dot=1000-e.hp;
    g.hurtEnemy(e,100,{src:"blaster"});
    const boosted=1000-dot-e.hp;
    g.renderWorld();
    g.lava=[];
    e.fireTouchT=0;
    g.hurtEnemy(e,100,{src:"blaster"});
    const normal=1000-dot-boosted-e.hp;
    r.ult=100;
    g.tryUlt();
    const ult=g.ultFx?.type;
    g.startRun();
    return {count,dot,boosted,normal,ult,reset:[g.lava.length,g.ultFx]};
  });
  expect(result.count).toBeGreaterThan(8);
  expect(result.dot).toBeCloseTo(9);
  expect(result.boosted).toBeCloseTo(112);
  expect(result.normal).toBeCloseTo(100);
  expect(result.ult).toBe("meteor");
  expect(result.reset).toEqual([0,null]);
});

test("其他四名角色的被动和大招在战场生效",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!,h=r.segs[0];
    const e=g.spawnEnemy("grunt")!;
    Object.assign(e,{x:h.x+100,y:h.y,hp:10000,maxHp:10000});
    g.input.dashing=true;
    g.updatePlay(1/60);
    g.input.dashing=false;
    const neon=r.neonDashT>2 && !!g.ghosts.length;
    let hp=e.hp;
    r.ult=100;
    g.tryUlt();
    const nova=e.hp<hp;
    g.state="play"; // 跳过前一名角色的大招特写。
    g.cutin=null;
    r.char="volt";
    g.grantTestGun("shotgun",1);
    r.segs[1].cd=3;
    const gun=r.segs[2];
    g.updateWeapons(0.1);
    const linked=3-r.segs[1].cd;
    gun.paralyzed=true;
    r.segs[1].cd=3;
    g.updateWeapons(0.1);
    const isolated=3-r.segs[1].cd;
    r.ult=100;
    g.tryUlt();
    const storm=g.ultFx?.type;
    g.state="play";
    g.cutin=null;
    g.ultFx=null;
    r.char="frost";
    g.ramHit(e,10);
    const firstRam=[e.chill,e.freezeT];
    g.ramHit(e,10);
    hp=e.hp;
    g.hurtEnemy(e,100,{src:"blaster"});
    const frost=[...firstRam,e.freezeT,hp-e.hp];
    g.updateEnemies(1.6);
    r.ult=100;
    g.tryUlt();
    const ice=[e.chill,e.freezeT,e.vulnT];
    g.updateEnemies(.6);
    ice.push(e.freezeT);
    g.state="play";
    g.cutin=null;
    r.char="midas";
    r.gold=0;
    r.coinCarry=0;
    for(let i=0;i<10;i++)g.collect({kind:"coin",v:1,x:0,y:0});
    const coins=r.gold;
    const before=g.dmgMul();
    r.gold=500;
    const bonus=g.dmgMul()/before;
    r.ult=100;
    g.tryUlt();
    return {neon,nova,linked,isolated,storm,frost,ice,coins,bonus,dead:e.dead};
  });
  expect(result.linked).toBeGreaterThan(result.isolated);
  expect(result).toMatchObject({neon:true,nova:true,storm:"storm",frost:[2,0,1.5,125],ice:[1,0,5,5],coins:13,bonus:1.4,dead:true});
});
