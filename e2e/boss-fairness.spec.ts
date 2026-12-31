import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: {game: Game; skipToShop(): void} }
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.lootRng = () => .999;
    g.terrain.walls = [];
    g.terrain.pools = [];
    g.terrain.barrels = [];
  });
});

test("眩晕本体与核心只受一次命中，核心按累计伤害给苹果", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 4;
    g.startWave();
    g.skipBossCutin();
    const boss = g.enemies.find(e => e.boss)!;
    g.enterBossP2(boss);
    boss.stunT = 2.5;
    boss.ang = Math.PI/2;
    g.updateBossParts(.01);
    g.pickups = [];
    const core = g.bossParts.find(p => p.part === "core")!;
    const loss = (hit: () => void) => {
      const before = boss.hp;
      hit();
      return before - boss.hp;
    };
    const shot = (side: number, pierce = 0) => loss(() => {
      g.spawnBullet(boss.x, boss.y + side*85, -side*Math.PI/2, {
        spd:600, dmg:100, r:4, life:1, src:"blaster", color:"#fff", alpha:1, pierce
      });
      for (let i=0; i<20; i++) g.updateBullets(1/60);
    });
    const hits = [
      shot(1), shot(-1), shot(-1, 3), shot(1, 3),
      loss(() => g.explode(core.x,core.y,30,100,"missile")),
      loss(() => g.beam(core.x,core.y - 60,Math.PI/2,150,6,100,0,{src:"laser"})),
    ];
    g.hurtBossPart(core,199,"blaster");
    const before = [core.partHp, g.pickups.length];
    g.hurtBossPart(core,2,"blaster");
    return {hits, before, after:[core.partHp, g.pickups.map(p => p.kind)], broken:g.run!.partsBroken};
  });
  expect(result).toEqual({hits:[150,180,180,150,180,180], before:[599,0], after:[1,["apple"]], broken:0});
});

test("双首领的部件、弱点、残骸和死亡清理互不干扰", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 29;
    g.startWave();
    g.skipBossCutin();
    const [a,b] = g.enemies.filter(e => e.boss);
    const mounts = () => [a,b].map(e => g.bossParts.filter(p => p.parentId===e.id).map(p => [p.part,p.x-e.x,p.y-e.y]));
    g.updateBossParts(.01);
    const initial = mounts();
    g.enterBossP2(a);
    g.enterBossP2(b);
    g.hurtBossPart(g.bossParts[0],1e7,"blaster");
    a.stunT = b.stunT = 1;
    a.x += 100;
    b.y += 100;
    g.updateBossParts(.01);
    const both = mounts();
    const core = g.bossParts.find(p => p.parentId === b.id && p.part === "core")!;
    a.stunT = 0;
    g.updateBossParts(.01);
    const remaining = mounts();
    g.hurtBossPart(core,100,"blaster");
    const loss = [a.maxHp-a.hp,b.maxHp-b.hp];
    g.killEnemy(a,"blaster");
    return {initial,both,remaining,after:mounts(),loss};
  });
  const plates = [["carapace",-70,0],["carapace",70,0]];
  const second = [...plates, ["core",-40,0]];
  expect(result.initial).toEqual([plates,plates]);
  expect(result.both).toEqual([[["wreck",-70,0],plates[1],["core",-40,0]],second]);
  expect(result.remaining[0]).toHaveLength(2);
  expect(result.remaining[1]).toEqual(second);
  expect(result.loss).toEqual([0,180]);
  expect(result.after).toEqual([[],second]);
});

test("30、60 和 120 步下持续伤害不改变敌弹保护窗口", async ({page}) => {
  for (const fps of [30,60,120]) {
    const state = await page.evaluate(fps => {
      const g = window.__NS.game;
      g.startWave();
      // 盾量需覆盖完整伤害序列，避免破盾后读数被截断。
      const h = Object.assign(g.run!.segs[0], {x:50,y:50,invuln:0,shieldMax:100});
      h.shield = h.shieldMax;
      g.liveEvent = {id:"emp_storm",x:0,y:0,t:10,max:18,done:false,failed:false,hold:0,safeW:0,safeH:0,spawned:0};
      for (let i=0; i<fps*9; i++) g.updateR4(1/fps);
      const emp = h.shieldMax!-h.shield!;
      h.shield = h.shieldMax;
      g.gizmos = [{kind:"heatvent",id:61,x:h.x,y:h.y,t:8.51,cd:0,charge:0,phase:"idle",activeT:0}];
      for (let i=0;i<fps*3;i++) g.updateGizmos(1/fps);
      const vent = h.shieldMax!-h.shield!;
      g.hurtSeg(h,35,"敌弹");
      g.hurtSeg(h,35,"敌弹");
      const hit = h.shieldMax!-h.shield!-vent;
      const timer = h.invuln;
      for (let i=0;i<fps/2;i++) g.updateR4(1/fps);
      return {emp,vent,hit,protected:h.invuln===timer && timer>0,extra:h.shieldMax!-h.shield!-hit-vent};
    },fps);
    expect(state).toMatchObject({emp:18,vent:6,protected:true});
    // 35 点敌弹对 10 护甲蛇头触发轻击折算，保护窗口内第二发仍不扣盾。
    expect(state.hit).toBeCloseTo(26.25 ** 2 / 27.5, 8);
    expect(state.extra).toBeCloseTo(1, 8);
  }
});

test("巨蟒炮位不随击破重排，尾焰不叠加也不算作玩家伤害", async ({page}) => {
  for (const fps of [30,60,120]) {
    const state = await page.evaluate(fps => {
      const g = window.__NS.game;
      g.startRun();
      g.run!.wave=19;
      g.startWave();
      g.skipBossCutin();
      const boss=g.enemies.find(e=>e.boss)!;
      const shoot=()=>{
        g.bullets=[];
        g.fireBossSkill(boss,1,0);
        return g.bullets.map(b=>boss.segs!.findIndex(s=>s.x===b.x && s.y===b.y));
      };
      const before=shoot();
      g.hurtBossPart(g.bossParts[0],1e5,"blaster");
      g.updateBossParts(.01);
      const after=shoot();
      g.bullets=[];
      g.enterBossP2(boss);
      const tail=boss.segs!.at(-1)!;
      const h=Object.assign(g.run!.segs[0],{x:tail.x,y:tail.y,invuln:0});
      const foe=Object.assign(g.spawnEnemy("grunt")!,{x:h.x,y:h.y,hp:50000,maxHp:50000,armT:0});
      g.enemies=[boss,foe];
      for (let i=0;i<fps;i++) { g.updateBossParts(1/fps); g.updateBullets(1/fps); }
      return {before,after,loss:h.shieldMax!-h.shield!,enemy:foe.hp,fire:g.run!.dmgByWeapon.fire??0,zones:g.zones.length};
    },fps);
    expect(state).toEqual({before:[2,4,6,8],after:[4,6,8],loss:2,enemy:50000,fire:0,zones:10});
  }
});

test("撞墙核心从场内可瞄准，双子深渊之眼只清理自己的分身", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 4;
    g.startWave();
    g.skipBossCutin();
    const boss = g.enemies.find(e => e.boss)!;
    g.enterBossP2(boss);
    Object.assign(boss,{x:25, y:450, charge:.3, cx:-1, cy:0, ang:0});
    g.updateBossParts(.01);
    const weakPoint = g.bossParts.find(p => p.part === "core")!;
    g.startRun();
    g.run!.wave = 49;
    g.startWave();
    g.skipBossCutin();
    const [a,b] = g.enemies.filter(e => e.boss);
    g.enterBossP2(a);
    g.enterBossP2(b);
    const clones = () => [a,b].map(e => g.enemies.filter(t => !t.dead && t.clone && t.parentId === e.id).length);
    const before = clones();
    g.killEnemy(a);
    return {exposed:weakPoint.x>boss.x, before, after:clones()};
  });
  expect(result).toEqual({exposed:true,before:[2,2],after:[0,2]});
});
