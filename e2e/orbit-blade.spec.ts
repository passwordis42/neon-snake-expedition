import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test("回旋刃低画质下四档同款，飞刃贴合内外环判定，减弱动态停自转", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.quality.set("low");
    g.applyQuality();
    const s = g.run!.segs[1];
    Object.assign(s, { ...g.cam, weaponId: "blade", weaponLv: 6, bladeClockT: 0.2,
      mods: { damage: 0, rate: 0, range: 0, variant: 3 } });
    g.tickBlades(s, 1, 1);
    g.renderHud();
    const icon = document.querySelector('.segchip [data-weapon-icon="blade"]')!;
    const iconSize = parseFloat(getComputedStyle(icon).width);
    const poses = s.bladePose!.map(({ x, y }) => ({ x, y }));
    const sample = () => {
      g.renderWorld();
      g.app.render();
      const skin = g.registry.turret("blade", s.grade);
      const texture = g.registry.get(skin.key);
      return g.actorLayer.children.filter(c => "texture" in c && c.visible && c.texture === texture)
        .map(c => ({ x: c.x, y: c.y, size: c.width / skin.size, rot: c.rotation }));
    };
    g.settings.reduceMotion = false;
    const samples = ([0, 1, 2, 3] as const).map(grade => {
      s.grade = grade;
      return sample();
    });
    g.settings.reduceMotion = true;
    const reduced = sample();
    s.paralyzed = true;
    const disabled = sample();
    return { poses, samples, reduced, disabled, iconSize };
  });
  expect(result.iconSize).toBeGreaterThanOrEqual(22);
  expect(result.poses).toHaveLength(6);
  for (const group of result.samples) {
    expect(group).toHaveLength(7);
    expect(group.some(p => p.size >= 48)).toBe(true);
    result.poses.forEach(({ x, y }, i) => {
      const blade = group.find(p => p.x === x && p.y === y);
      expect(blade?.size).toBeGreaterThanOrEqual(30);
      expect(Math.sign(blade!.rot)).toEqual(i < 4 ? 1 : -1);
    });
  }
  expect(result.reduced).toHaveLength(7);
  expect(result.reduced.every(p => p.rot === 0)).toBe(true);
  expect(result.disabled).toHaveLength(0);
});

test("回旋刃原图和回旋镖弹图加载失败时，实体与飞刃仍能显示", async ({ page }) => {
  await page.route(/\/(?:turrets\/blade|projectiles\/proj_blade)\.webp/, route => route.abort());
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const state = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    const s = g.run!.segs[1];
    Object.assign(s, { ...g.cam, weaponId: "blade", weaponLv: 1, grade: 0 });
    g.tickBlades(s, 1, 1);
    g.renderWorld();
    g.app.render();
    const key = g.registry.turret("blade").key;
    const texture = g.registry.get(key);
    const visible = g.actorLayer.children.filter(c => c.visible && "texture" in c && c.texture === texture);
    return { fallback: !g.registry.hasFile(key), size: texture.width, count: visible.length };
  });
  expect(state.fallback).toBe(true);
  expect(state.size).toBeGreaterThanOrEqual(96);
  expect(state.count).toBe(2);
});

test("回旋刃外环扩径只移动外圈，画面和命中同步，测试场适配距离跟随外圈", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.save.data.unlockedWeapons=["blade"];
    g.save.persist();
  });
  await page.goto("/?range=1&previewWeapon=blade");
  await expect(page.locator("#rangeReach")).toHaveAttribute("aria-label","外圈直径加成");
  await expect(page.locator("#rangeSpec")).toContainText("外圈直径 156 · 刀刃宽度 20");
  await expect(page.locator("#rangeGradeStats")).toContainText("转速 0.68 圈/秒");
  for (const n of [15,25,35,50]) {
    await page.selectOption("#rangeReach",String(n));
    await expect(page.locator("#rangeSpec")).toContainText("外圈直径 "+Math.round(156*(1+n/100))+" · 刀刃宽度 20");
    await expect(page.locator("#rangeGradeStats")).toContainText("转速 0.68 圈/秒");
  }
  await page.selectOption("#rangeReach","100");
  await expect(page.locator("#rangeSpec")).toContainText("外圈直径 312 · 刀刃宽度 20");
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    const s=g.run!.segs[1];
    const distance=(p:{x:number,y:number})=>Math.hypot(p.x-s.x,p.y-s.y);
    const targetDistance=distance(g.enemies[0]);
    g.enemies=[];
    s.mods!.variant=3;
    s.bladeClockT=0;
    const targets=[78,156,42.9].map(radius=>{
      const e=g.spawnEnemy("grunt")!;
      Object.assign(e,{x:s.x+radius,y:s.y,r:4,hp:1000,maxHp:1000,armT:0});
      return e;
    });
    g.tickBlades(s,1,1);
    g.renderWorld();
    g.app.render();
    const texture=g.registry.get(g.registry.turret("blade",s.grade).key);
    const images=g.actorLayer.children.filter(c=>"texture" in c && c.visible && c.texture===texture);
    return {
      targetDistance, hits:targets.map(e=>e.hp<1000),
      radii:s.bladePose!.map(b=>Math.round(distance(b)*10)/10),
      visible:s.bladePose!.every(b=>images.some(c=>c.x===b.x && c.y===b.y)),
    };
  });
  expect(result.targetDistance).toBeCloseTo(156);
  expect(result.radii).toEqual([156,42.9,42.9]);
  expect(result.hits).toEqual([false,true,true]);
  expect(result.visible).toBe(true);
  await page.selectOption("#rangeWeapon","blaster");
  await expect(page.locator("#rangeReach")).toHaveAttribute("aria-label","射程加成");
  await expect(page.locator("#rangeReach")).toHaveValue("0");
});

test("二阶逆转刃环实装三圈，扩径只外移第三圈，扫击与图形逐圈对齐",async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.unlockedWeapons=["blade"];
    g.save.persist();
  });
  await page.goto("/?range=1&previewWeapon=blade");
  await expect(page.locator("#rangePicks button")).toHaveText(["基础","一阶","二阶"]);
  await expect(page.locator("#rangeTrait option")).toHaveText(["基础","一阶 · 逆转刃环","二阶 · 逆转刃环"]);
  await expect(page.locator("#rangeGrades button")).toHaveText(["普通","优秀","史诗","传奇"]);
  await page.selectOption("#rangeTrait","4");
  await expect(page.locator("#rangeSpec")).toContainText("外圈直径 226");
  await page.selectOption("#rangeReach","100");
  await expect(page.locator("#rangeSpec")).toContainText("外圈直径 452");
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,s=g.run!.segs[1];
    g.app.ticker.stop();
    const distance=(p:{x:number;y:number})=>Math.hypot(s.x-p.x,s.y-p.y);
    const targetDistance=distance(g.enemies[0]);
    const trials=[0,100].map(orbit=>{
      s.mods!.orbit=orbit;
      s.bladeClockT=0;
      g.enemies=[];
      g.bladeClock.clear();
      const targets=[42.9,78,113.1,226.2].map(radius=>Object.assign(g.spawnEnemy("grunt")!,{
        x:s.x+radius,y:s.y,r:3,hp:1000,maxHp:1000,armT:0,
      }));
      g.tickBlades(s,1,1);
      g.renderWorld();
      g.app.render();
      const texture=g.registry.get(g.registry.turret("blade",s.grade).key);
      const images=g.actorLayer.children.filter(c=>"texture" in c && c.visible && c.texture===texture);
      return {
        hits:targets.map(e=>e.hp<1000),
        radii:s.bladePose!.map(p=>Math.round(distance(p)*10)/10).sort((a,b)=>a-b),
        shown:s.bladePose!.every(p=>images.some(c=>p.x===c.x && p.y===c.y)),
      };
    });
    return {targetDistance,trials};
  });
  expect(result.targetDistance).toBeCloseTo(226.2);
  expect(result.trials).toEqual([
    {hits:[true,true,true,false],radii:[42.9,42.9,78,113.1,113.1],shown:true},
    {hits:[true,true,false,true],radii:[42.9,42.9,78,226.2,226.2],shown:true},
  ]);
});

test("回旋镖使用独立折刃贴图，去程为金色、回程为青色，减弱动态下跟随弹道",async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.settings.reduceMotion=true;
    g.terrain.walls=[];g.terrain.barrels=[];g.enemies=[];
    const s=g.run!.segs[1];
    s.weaponId="boomerang";
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    g.fireWeapon(s,1,syn,{angle:0,manual:true});
    const shot=g.bullets[0];
    const seen:number[][]=[];
    const draw=g.fxs.draw.bind(g.fxs);
    g.fxs.draw=(...args)=>{
      if (args[0]==="wbBoomerang" && args[2]===shot.x && args[3]===shot.y)
        seen.push([args[5],args[7],Math.round(Math.cos(args[4]))]);
      draw(...args);
    };
    for(let frame=1;frame<=55;frame++){
      g.updateBullets(1/60);
      if (frame===15 || frame===55) g.renderWorld();
    }
    return seen;
  });
  expect(result).toEqual([[44,0xffc057,1],[44,0x75ffec,-1]]);
});
