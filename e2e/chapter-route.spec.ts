import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
  });
});

test("甲虫二阶段撞护墙立即暴露核心，维修台预览先报重启数和费用", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    r.wave = 4;
    g.buildArena(0);
    g.startWave();
    g.skipBossCutin();
    const boss = g.enemies.find(e => e.boss)!;
    g.enterBossP2(boss);
    const wall = g.terrain.walls.find(w => Math.abs(w.x+w.w/2-(g.station.x-162))<1)!;
    Object.assign(boss,{x:wall.x+wall.w+boss.r-3,y:wall.y+wall.h/2,charge:.8,cx:-1,cy:0});
    g.collideEnemyWalls(boss,.01,boss.spd,-1,0);
    r.gold = 12;
    const gun = r.segs.find(s => s.weaponId)!;
    Object.assign(gun,{hp:0,paralyzed:true});
    const head = r.segs[0];
    g.repairPad = {x:head.x,y:head.y,bay:{paid:false,wait:0,left:150}};
    g.renderHud();
    return [boss.charge,boss.stunT,g.bossParts.filter(p=>p.part==="core").length,r.gold];
  });
  expect(result).toEqual([0,2.5,1,12]);
  await expect(page.locator(".hud-tc")).toContainText("可重启 1 把");
  await expect(page.locator(".hud-tc")).toContainText("扣 12 金");
});

test("锻造厂重甲占用原有首个名额，连爆区只引爆邻罐", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 7;
    g.buildArena(1);
    g.startWave();
    g.spawnAcc = 1;
    g.updateWave(.01);
    const [a,b] = g.terrain.barrels;
    const gap = Math.hypot(a.x-b.x,a.y-b.y);
    g.hitBarrel(a,200,true);
    g.updateTerrain(.15);
    g.updateTerrain(.15);
    return { gap, first:g.enemies[0]?.type, dead:[a.dead,b.dead] };
  });
  expect(result).toEqual({gap:78,first:"tank",dead:[true,true]});
});

test("巨蟒战光束可打碎电磁塔，显示清弹窗口且新波不继承", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 19;
    g.buildArena(3);
    g.startWave();
    g.skipBossCutin();
    const tower = g.hazards.find(h=>h.kind==="tower")!;
    const x=tower.x+tower.w/2, y=tower.y+tower.h/2;
    g.beam(x-50,y,0,100,5,100,0,{src:"laser"});
    g.renderHud();
    const remaining=g.empT;
    const signal=document.body.textContent?.includes("电磁清弹");
    g.run!.wave = 0;
    g.startWave();
    return [tower.hp,remaining,signal,g.empT];
  });
  expect(result).toEqual([0,2,true,0]);
});

test("观测站折跃先避弹，再同步蛇身与双方冷却", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    r.wave=10;
    g.buildArena(2);
    g.startWave();
    const [a,b]=g.hazards.filter(h=>h.kind==="gate");
    // 固定出口周边的掩体，隔离随机地形和敌弹两种阻塞条件。
    g.terrain.walls=[];
    g.terrain.caves=[];
    const [head,gun]=r.segs;
    Object.assign(head,{x:a.x+20,y:a.y+20});
    g.resetTrail();
    const diff = () => Math.round(Math.hypot(head.x-gun.x,head.y-gun.y));
    const before=diff();
    g.bullets=[{x:b.x+20,y:b.y+20,vx:0,vy:0,r:6,enemy:true}] as Game["bullets"];
    g.updateHazards(.01);
    return [a.cd,b.cd,Math.round(Math.hypot(head.x-b.x-20,head.y-b.y-20)),diff()===before];
  });
  expect(result).toEqual([8,8,92,true]);
});
