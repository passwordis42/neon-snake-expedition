import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isCombatReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.terrain.walls = [];
    g.terrain.barrels = [];
    g.enemies = [];
    g.hazards = [];
    g.lootRng = () => .99;
    g.settings.touchAutoAttack = false;
    g.input.touchAim = 0;
  });
});

test("截弹刃逐节冷却，清弹脉冲可单独响应来弹，两者均保留友军弹", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs.find(s => s.weaponId)!;
    const shot = (x: number, y: number, enemy = true) => g.spawnBullet(x, y, 0,
      { enemy, r: 3, color: "#fff", alpha: 1, dmg: 1, life: 1, spd: 10 });
    return [0, 1, 2].map(special => {
      g.bullets = [];
      g.bladeClock.clear();
      s.weaponId = "blade";
      s.mods = { special, damage: 0, rate: 0, range: 0, variant: 4 };
      g.time = 0;
      s.bladeClockT = 0;
      g.tickBlades(s, 1, 1);
      const blade = s.bladePose!.at(-1)!;
      shot(blade.x, blade.y);
      shot(blade.x, blade.y);
      shot(blade.x, blade.y, false);
      const left = [0, .29, .30, .60].map(t => {
        g.time = t;
        g.tickBlades(s, 1, 1);
        return g.bullets.filter(b => b.enemy).length;
      });
      const friend = g.bullets.filter(b => !b.enemy).length;
      g.bullets = [];
      s.weaponId = "shockwave";
      for (const x of [100, 150, 196]) shot(s.x + x, s.y);
      shot(s.x + 10, s.y, false);
      const fired = g.fireWeapon(s, 1, { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 });
      return {left, friend, fired, bullets: g.bullets.map(b => b.x - s.x)};
    });
  });
  expect(result).toEqual([
    { left: [2,2,2,2], friend: 1, fired: false, bullets: [100,150,196,10] },
    { left: [1,1,1,0], friend: 1, fired: true, bullets: [150,196,10] },
    { left: [1,1,0,0], friend: 1, fired: true, bullets: [196,10] },
  ]);
});

test("破片雷和黏性毒液按放置时的改装结算，不受换装影响", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs.find(s => s.weaponId)!;
    const syn = { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 };
    const e = g.spawnEnemy("grunt")!;
    Object.assign(e, { hp: 1e6, maxHp: 1e6, armT: 0, r: 8 });
    return [0, 1, 2].map(special => {
      g.zones = [];
      g.bullets = [];
      s.weaponId = "mine";
      s.mods = { special, damage: 0, rate: 0, range: 0 };
      g.fireWeapon(s, 1, syn);
      const mine = g.zones[0];
      e.x = mine.x;
      e.y = mine.y;
      const dmg = Number(mine.kind.slice(5));
      s.mods.special = 0;
      g.updateBullets(.01);
      const count = g.bullets.length;
      const scaled = g.bullets.every(b => b.src === "mine" && Math.abs(b.dmg - dmg * .35) < 1e-6);
      g.bullets = [];
      s.weaponId = "poison";
      s.mods.special = special;
      Object.assign(e, { x: s.x + 110, y: s.y, slowT: 0 });
      g.fireWeapon(s, 1, syn);
      s.mods.special = 0;
      g.updateBullets(g.bullets[0].life+.01);
      return { count, scaled, slow: e.slowT };
    });
  });
  expect(result).toEqual([
    {count: 0, scaled: true, slow: 0},
    {count: 6, scaled: true, slow: 1.5},
    {count: 12, scaled: true, slow: 3},
  ]);
});

test("远距校准不提高近距与破片伤害，终点坍缩只在实际射程终点引爆一次", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs.find(s => s.weaponId)!;
    const syn = { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 };
    const e = g.spawnEnemy("grunt")!;
    Object.assign(e, { hp:1e6, maxHp:1e6, armT:0, r:8 });
    return [0,1,2].map(special => {
      const sniper = (distance: number) => {
        g.bullets = [];
        s.weaponId = "sniper";
        s.mods = { damage:0, range:0, rate:0, area:20, special, variant:3 };
        e.x = s.x + distance;
        e.y = s.y;
        const hp = e.hp;
        g.fireWeapon(s, 1, syn);
        const shot = g.bullets[0];
        g.updateBullets(distance / 980);
        return [shot.r, Math.round((hp - e.hp) * 100 / shot.dmg), Math.round(g.bullets[1].dmg * 100 / shot.dmg)];
      };
      const near = sniper(220), far = sniper(240);
      g.bullets = [];
      s.weaponId = "plasma";
      s.mods = { damage:0, range:0, rate:0, area:20, special };
      g.fireWeapon(s, 1, syn);
      const orb = g.bullets[0];
      const end = orb.x + orb.vx * orb.life;
      e.x = end;
      e.y = orb.y + 90;
      const hp = e.hp;
      g.updateBullets(orb.life - .01);
      const before = hp - e.hp;
      g.updateBullets(.05);
      g.updateBullets(.05);
      return {near, far, before, percent: Math.round((hp - e.hp) * 100 / orb.dmg), left:g.bullets.length};
    });
  });
  result.forEach(({ near, far, before, percent, left }, level) => {
    expect(near).toEqual([6,100,45]);
    expect(far).toEqual([6,100 + level * 50,45]);
    expect([before, percent, left]).toEqual([0,level * 80,0]);
  });
});

test("牵引钩只在返程拉回普通敌人，遇墙停住，不影响首领", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs.find(s => s.weaponId)!;
    const syn = { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 };
    const e = g.spawnEnemy("grunt")!;
    Object.assign(e, { hp:1e6, maxHp:1e6, armT:0, r:8 });
    s.weaponId = "boomerang";
    const run = (special: number, boss = false, wall = false) => {
      g.bullets = [];
      g.terrain.walls = wall ? [{id:1,x:s.x+145,y:s.y-32,w:10,h:64,hp:500,maxHp:500,shakeT:0}] : [];
      s.mods = { damage:0, range:0, rate:0, area:25, special };
      const x = s.x + 200;
      Object.assign(e, { x, y:s.y, boss });
      g.fireWeapon(s, 1, syn);
      const b = g.bullets[0];
      g.updateBullets(200 / 380);
      const out = x - e.x;
      b.x = x + 15;
      b.trav = b.out;
      g.updateBullets(15 / 420);
      return [b.r, out, x - e.x];
    };
    return [run(0), run(1), run(2), run(2,true), run(2,false,true)];
  });
  expect(result.slice(0,4)).toEqual([[12.5,0,0], [12.5,0,55], [12.5,0,110], [12.5,0,0]]);
  expect(result[4][2]).toBeGreaterThan(0);
  expect(result[4][2]).toBeLessThanOrEqual(37);
});
