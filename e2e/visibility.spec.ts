import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(learnedControls);
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
});

test("战场设置可独立保存，暂停时也能修改，返回战斗保留原远征", async ({page, isMobile}) => {
  const press = (selector: string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  const outline = '[data-act="setEnemyOutline"]', weapons = '[data-act="setWeaponOpacity"]';
  const check = async (a:boolean,b:boolean) => {
    await expect(page.locator(outline)).toHaveAttribute("aria-pressed", String(a));
    await expect(page.locator(weapons)).toHaveAttribute("aria-pressed", String(b));
  };
  await press('.menu-panel [data-act="settings"]');
  await check(true,true);
  await press(outline);
  await check(false,true);
  await press(weapons);
  await check(false,false);
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.run!.gold = 63;
    g.togglePause();
  });
  await press('.pause-panel [data-act="settings"]');
  await check(false,false);
  await press(outline);
  await check(true,false);
  await press('[data-act="settingsBack"]');
  await press('[data-act="resume"]');
  expect(await page.evaluate(() => [window.__NS.game.state, window.__NS.game.run?.gold])).toEqual(["play",63]);
});

test("低画质与减弱动态下保留红色轮廓，半透明只影响离架攻击，关闭还原原图", async ({ page }) => {
  const frames = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.settings.quality = "low";
    g.settings.reduceMotion = true;
    g.applySettings();
    g.startRun();
    g.startWave();
    const r=g.run!, [head, mount]=r.segs;
    head.invuln=0;
    g.enemies=[];
    const foe=g.spawnEnemy("runner")!;
    Object.assign(foe, { x:head.x+86, y:head.y, armT:0 });
    g.spawnBoss(0);
    g.skipBossCutin();
    const boss=g.enemies.find(e => e.boss)!;
    Object.assign(mount,{weaponId:"blade", mods:{variant:4}, cd:0});
    r.segs.push({...mount, weaponId:"carrier", kind:"ultimate", mods:undefined, id:r.uid++, x:head.x-78});
    r.segs.push({...mount,weaponId:"blaster",id:r.uid++,x:head.x-116});
    r.segs.push({...mount,weaponId:"harrier",id:r.uid++,x:head.x-155,cd:9});
    g.tickWeaponTraits(1/60);
    g.updateWeapons(1/60);
    g.spawnBullet(head.x+20,head.y,0,{spd:200,r:6,dmg:30,life:2,src:"missile",color:"#fff",homing:true,alpha:1});
    g.spawnBullet(head.x+80,head.y-40,0,{spd:200,r:6,dmg:30,life:2,enemy:true,color:"#fff",alpha:1});
    r.segs.push({...mount,weaponId:"stormgun",kind:"ultimate",superTrait:"storm_triple",id:r.uid++,x:head.x-188});
    r.segs.push({...mount,weaponId:"dragon",kind:"ultimate",superTrait:"dragon_fan",id:r.uid++,x:head.x-220});
    const draw=g.fxs.draw.bind(g.fxs), fixtures:boolean[]=[];
    g.fxs.draw=(...args)=>{
      if (args[0]==="coilBarrel" || args[0]==="drakeWing") fixtures.push(g.fxs.weaponPass);
      draw(...args);
    };
    const before = JSON.stringify([g.bullets,foe.hp,r.segs.map(s=>s.hp)]);
    function frame(outline:boolean, fade:boolean) {
      fixtures.length=0;
      g.settings.enemyOutline=outline;
      g.settings.translucentWeapons=fade;
      g.renderWorld();
      g.app.render();
      const alpha = (key: string) => g.actorLayer.children
        .filter(s=>s.visible && "texture" in s && s.texture===g.registry.get(key)).map(s=>s.alpha);
      const colors = [foe,boss].map(e=>{
        const key=g.foeSkin(e,g.enemyTexKey(e)).key;
        const source=g.registry.get(key).source.resource as HTMLCanvasElement;
        const pixels=source.getContext("2d")!.getImageData(0,0,source.width,source.height).data;
        let red=0;
        for (let i=0;i<pixels.length;i+=4) {
          if(pixels[i]===255 && pixels[i+1]===25 && pixels[i+2]===61 && pixels[i+3]>200) red++;
        }
        return {key,red,alpha:alpha(key)};
      });
      const headKey=[...g.registry.textures.keys()].find(k=>k.startsWith("skin/heads/"+r.char+"|"))!;
      return {colors, fixtures:[...fixtures], head:alpha(headKey), blade:alpha(g.registry.turret("blade",mount.grade).key),
        blaster:alpha(g.registry.turret("blaster",mount.grade).key),
        docked:alpha(g.registry.turret("harrier",mount.grade).key),
        carrier:alpha(g.registry.turret("carrier").key), missile:alpha("projectiles/proj_missile"),
        tail:alpha("melee/"+r.tail!.id+"0"), pass:g.fxs.weaponPass,
        unchanged:before===JSON.stringify([g.bullets,foe.hp,r.segs.map(s=>s.hp)])};
    }
    return [frame(false,false),frame(true,false),frame(true,true),frame(false,true),frame(false,false)];
  });
  const [original, red, both, faded, restored] = frames;
  expect(restored).toEqual(original);
  expect(red.colors).toEqual(both.colors);
  expect(original.colors).toEqual(faded.colors);
  for (const [i, enemy] of red.colors.entries()) {
    expect(enemy.red).toBeGreaterThan(original.colors[i].red + 20);
    expect(enemy.alpha).toEqual([.98]);
  }
  for (const result of frames) {
    expect(result).toMatchObject({head:[1], pass:false, unchanged:true});
    expect(result.blade.length).toBeGreaterThan(2);
    const opacity = result===both || result===faded ? .5 : 1;
    expect(result.fixtures).toEqual([false,false,false,false]);
    expect(result.tail).toEqual([1]);
    expect(result.blaster).toEqual([1]);
    expect(result.docked).toEqual([1]);
    // 环刃固定底座与外放刀刃共用贴图，外放时仅底座保持不透明。
    expect(result.blade.filter(v=>v===opacity)).toHaveLength(result.blade.length-(opacity===1 ? 0 : 1));
    expect(result.blade).toContain(1);
    for (const sprites of [result.carrier,result.missile]) {
      expect(sprites.length).toBeGreaterThan(0);
      expect(sprites.every(a=>a===opacity)).toBe(true);
    }
  }
});
