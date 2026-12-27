import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.lootRng = () => 0.99;
    g.hazards = [];
    g.enemies = [];
    g.bullets = [];
    g.zones = [];
    g.terrain.walls = [];
    g.terrain.pools = [];
    g.terrain.barrels = [];
  });
});

test("多节敌人只结算一次爆炸，爆炸芯片扩大的边缘也点燃、显示烙印", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, { x, y } = r.segs[0];
    r.chipBag = { blast_core: 3 };
    r.chips = ["blast_core"];
    g.runRng = () => 0.99;
    const e = g.spawnEnemy("grunt")!;
    // 普通半径 48，芯片后 63.36，另加敌人碰撞半径 10。
    const targets = [300,69,80].map((offset,i) => ({
      ...e, id: 220+i, x: x+offset, y, r: 10, hp: 10000, maxHp: 10000, dead: false, armT: 0,
      segs: i === 0 ? [0,7,14].map(dx => ({ x:x+dx,y,hp:1,maxHp:1 })) : undefined,
    }));
    g.enemies = targets;
    g.spawnBullet(x,y,0,{dmg:80,r:7,spd:0,life:1,color:"#ffcc55",alpha:1,aoe:48,flame:true,burn:3,src:"dragon",superTrait:"dragon_burn"});
    g.updateBullets(1/60);
    return targets.map(t => ({ dmg: t.maxHp-t.hp, burn:t.poisonT, mark:t.brandT ?? 0 }));
  });
  expect(result[0].dmg).toBeGreaterThan(0);
  expect(result[0]).toEqual(result[1]);
  expect(result[1]).toMatchObject({ burn:3, mark:3 });
  expect(result[2]).toEqual({ dmg:0, burn:0, mark:0 });
});

test("盘踞保留护身刃阵，进出异界不带入旧的延时伤害和首领部件", async ({ page }) => {
  const state = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, s = r.segs.find(v=>v.weaponId)!;
    Object.assign(s,{kind:"ultimate",weaponId:"thousand",superTrait:"blade_extra"});
    g.tickBlades(s,r.segs.indexOf(s),1,1);
    const starting = s.bladePose?.length;
    g.input.coil("key");
    g.updatePlay(1/60);
    const gathered = s.bladePose?.length;
    g.input.coiling = false;
    const seed = () => {
      const enemy = g.spawnEnemy("grunt")!;
      g.bossParts = [enemy];
      g.zones.push({x:s.x,y:s.y,r:128,t:0.1,dps:0,color:"#cc55ff",kind:"starbreaker",blast:100});
    };
    seed();
    g.enterPocket("orchard");
    const enter = [g.bossParts.length,g.zones.length];
    g.flight.skip();
    seed();
    g.updatePocket(20);
    for (const e of g.enemies) g.killEnemy(e);
    g.updatePocket(0);
    g.updatePocket(5);
    return { starting, gathered, enter, exit:[g.bossParts.length,g.zones.length] };
  });
  expect(state).toEqual({ starting:8, gathered:8, enter:[0,0], exit:[0,0] });
});
