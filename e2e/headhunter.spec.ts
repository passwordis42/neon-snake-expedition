import { expect, test } from "@playwright/test";
import { canSpawnFoe, encounter } from "../src/config/encounters";

test("猎首蜂仅在第二章普通波出现，突进穿过蛇身，只有命中蛇头才扣盾", async ({page}) => {
  for (let w = 0; w < 26; w++) {
    expect(!!encounter(w).foes.headhunter).toBe(w >= 5 && w < 9);
    expect(canSpawnFoe(w, "headhunter", [])).toBe(w >= 5 && w < 9);
  }
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    const r = g.run!;
    r.wave = 5;
    g.startWave();
    g.enemies = [];
    g.hazards = [];
    Object.assign(g.terrain, {walls:[], pools:[], barrels:[], caves:[]});
    const [head, body] = r.segs;
    r.segs = [head,body];
    const x = head.x, y = head.y;
    const reset = (s:typeof head, dx:number) => Object.assign(s,{x:x+dx,y,shield:50,shieldMax:50,invuln:0});
    reset(body,-110);
    reset(head,0);
    const e = g.spawnEnemy("headhunter", true)!;
    Object.assign(e, {x:x-220, y, armT:0, mind:{phase:"chase",cd:0,a:0,n:0,t:0}});
    function frames(count:number) {
      for(let i=0;i<count;i++) {
        g.time+=1/60;
        g.tactics.update(g,1/60);
        g.updateEnemies(1/60);
      }
    }
    frames(1);
    const aimed = e.mind!.phase;
    frames(18);
    const angle=e.mind!.a;
    head.y+=100;
    frames(8);
    const locked=e.mind!.a===angle;
    g.renderWorld();
    frames(40);
    const dodged=[head.shield,body.shield];
    reset(head,0);
    Object.assign(e, {x:x-220, y, mind:{phase:"chase",cd:0,a:0,n:0,t:0}});
    frames(60);
    return { aimed, locked, dodged, hit:head.shield! < 50, body:body.shield, elite:e.elite, texture:g.registry.hasFile("enemies/headhunter") };
  });
  expect(result).toEqual({aimed:"aim",locked:true,dodged:[50,50],hit:true,body:50,elite:false,texture:true});
});
