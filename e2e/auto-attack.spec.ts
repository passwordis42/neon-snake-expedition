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
    g.startRun(); g.startWave();
    g.terrain.walls = []; g.terrain.barrels = [];
    g.enemies = []; g.hazards = [];
    const r = g.run!, h = r.segs[0];
    r.heading = 0;
    for (const s of r.segs) Object.assign(s, { x:h.x, y:h.y, cd:0 });
    g.input.touchAim = Math.PI / 2;
    g.settings.touchAutoAttack = true;
  });
});

test("自动攻击锁定身后目标，右杆接管火力，松手恢复索敌，桌面不受手机偏好影响", async ({page,isMobile}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, h = r.segs[0];
    const enemy = Object.assign(g.spawnEnemy("grunt")!, { x:h.x-110, y:h.y, armT:0 });
    const shoot = (aiming: boolean, melee: boolean) => {
      g.input.touchAiming = aiming;
      g.input.melee = melee;
      g.bullets = [];
      for (const s of r.segs) s.cd = 0;
      g.updateWeapons(1/60);
      return { lock:g.autoFocus === enemy, shots:g.bullets.map(b => [b.src,Math.round(Math.cos(Math.atan2(b.vy,b.vx))),Math.round(Math.sin(Math.atan2(b.vy,b.vx)))]) };
    };
    const idle=shoot(false,false), aim=shoot(true,false), resumed=shoot(false,false), melee=shoot(true,true);
    g.settings.touchAutoAttack = false;
    const off=shoot(false,false), held=shoot(true,false), up=shoot(false,false);
    g.input.touchFireTap = true;
    const tap=shoot(false,false), afterTap=shoot(false,false);
    return {idle,aim,resumed,melee,off,held,up,tap,afterTap,heading:r.heading};
  });
  const aimed = { lock:false, shots:expect.arrayContaining([["blaster",0,1],["subgun",0,1]]) };
  const auto = { lock:true, shots:expect.arrayContaining([["blaster",-1,0],["subgun",-1,0]]) };
  expect(result.idle).toEqual(isMobile ? auto : aimed);
  expect(result.aim).toEqual(aimed);
  expect(result.resumed).toEqual(isMobile ? auto : aimed);
  expect(result.melee).toEqual(isMobile ? auto : aimed);
  const quiet = {lock:false,shots:[]};
  expect(result.off).toEqual(isMobile ? quiet : aimed);
  expect(result.held).toEqual(aimed);
  expect(result.up).toEqual(isMobile ? quiet : aimed);
  expect(result.tap).toEqual(aimed);
  expect(result.afterTap).toEqual(isMobile ? quiet : aimed);
  expect(result.heading).toBe(0);
});

test("自动火控遵守各炮台射程和护墙，跳过预警和阵亡目标，无锁定时停止直射", async ({page,isMobile}) => {
  test.skip(!isMobile);
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, [h,gun] = r.segs;
    const base = g.spawnEnemy("grunt")!;
    const enemy = (id:number,dx:number,dy:number) => ({ ...base,id,x:h.x+dx,y:h.y+dy,armT:0 });
    const west=enemy(31,-80,0), north=enemy(32,0,-150), east=enemy(33,400,0);
    g.terrain.walls = [{id:1,x:h.x-50,y:h.y-24,w:10,h:48,hp:100,maxHp:100,shakeT:0}];
    const fire = () => {
      g.bullets = [];
      for (const s of r.segs) s.cd = 0;
      g.updateWeapons(1/60);
      return {lock:g.autoFocus?.id ?? null, shots:g.bullets.map(b => b.src),
        guidance:g.bullets.filter(b=>b.homing).map(b=>b.guidedId)};
    };
    g.enemies = [west, {...enemy(34,18,0),armT:.5}, {...enemy(35,22,0),dead:true}, east];
    const empty=fire();
    g.enemies.push(north);
    gun.twin = true;
    const twin=fire();
    gun.twin = false;
    gun.weaponId = "missile";
    const missile=fire();
    gun.weaponId="cluster";
    gun.superTrait="cluster_twin";
    const cluster=fire();
    g.enemies=[east];
    gun.weaponId="sniper"; gun.superTrait=undefined;
    const far=fire();
    g.enemies=[];
    gun.weaponId="mine";
    fire();
    return {empty,twin,missile,cluster,far,mines:g.zones.filter(z => z.kind.startsWith("mine:")).length};
  });
  expect(result.empty).toEqual({lock:null,shots:[],guidance:[]});
  expect(result.twin.lock).toBe(32);
  expect(result.twin.shots.filter(s=>s==="blaster")).toHaveLength(2);
  expect(result.twin.shots).toContain("subgun");
  expect(result.missile.guidance).toEqual([32]);
  expect(result.cluster.guidance).toEqual([32,32]);
  expect(result.far).toEqual({lock:33,shots:["sniper"],guidance:[]});
  expect(result.mines).toBe(1);
});
