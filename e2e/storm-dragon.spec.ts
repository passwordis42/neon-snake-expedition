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

test("三管按实际轮次升温，中心不偏，停火跨帧冷却，不索敌不升温", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const s = r.segs.find(seg => seg.weaponId)!;
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    Object.assign(s, { kind: "ultimate", weaponId: "stormgun", superTrait: "storm_triple" });
    g.runRng = () => 0;
    const fire = () => {
      g.bullets = [];
      g.fireWeapon(s, r.segs.indexOf(s), syn);
      return g.bullets.map(b => Math.round(Math.atan2(b.vy,b.vx)*180/Math.PI));
    };
    const empty = fire();
    const e = g.spawnEnemy("grunt")!;
    Object.assign(e, { x: s.x + 175, y: s.y, armT: 0 });
    g.enemies = [e];
    const cold = fire();
    for (let i = 1; i < 12; i++) { g.tickWeaponTraits(0.11); fire(); }
    const hot = fire();
    g.tickWeaponTraits(0.15);
    const held = s.barrelHeat;
    g.tickWeaponTraits(0.6);
    const half = s.barrelHeat;
    g.tickWeaponTraits(0.46);
    const cool = s.barrelHeat;
    s.superTrait = "storm_chain";
    const other = fire();
    return { empty, cold, hot, held, half, cool, other, after: s.barrelHeat };
  });
  expect(result.empty).toHaveLength(0);
  expect(result.cold).toEqual([0,0,0]);
  expect(result.hot).toEqual([-10,0,10]);
  expect(result.held).toBeCloseTo(1);
  expect(result.half).toBeCloseTo(0.5);
  expect(result.cool).toBe(0);
  expect(result.other).toEqual([0,0]);
  expect(result.after).toBe(0);
});

test("风暴与龙息的特性使用对应弹芯、命中与场地美术，减弱动态时仍可辨认", async ({ page }) => {
  const missing = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const s = r.segs.find(seg => seg.weaponId)!;
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const template = g.spawnEnemy("grunt")!;
    const seen = new Set<string>(), failed: string[] = [];
    const draw = g.fxs.draw.bind(g.fxs), emit = g.fxs.emit.bind(g.fxs);
    g.fxs.draw = (...a) => { if (typeof a[0] === "string") seen.add(a[0]); return draw(...a); };
    g.fxs.emit = (...a) => { if (typeof a[0] === "string") seen.add(a[0]); return emit(...a); };
    g.runRng = () => 0;
    for (const reduce of [false, true]) {
      g.settings.reduceMotion = reduce;
      for (const [trait, ...expected] of [
        ["storm_triple","coilDart","coilBarrel"], ["storm_burst","coilFuse","coilCorona"],
        ["storm_bounce","coilSkip"], ["storm_chain","coilVolt"], ["storm_split","coilFork"],
        ["dragon_fan","drakeFang","drakeScale"], ["dragon_wake","drakeCrust"],
        ["dragon_seek","drakeHunt"], ["dragon_burn","drakeBrand"], ["dragon_back","drakeWing"],
      ]) {
        g.fxs.clear();
        seen.clear();
        g.zones = [];
        g.bullets = [];
        Object.assign(s, { kind: "ultimate", weaponId: trait.startsWith("storm") ? "stormgun" : "dragon", superTrait: trait });
        g.enemies = [0,80,160].map((v,id) => ({
          ...template, id: 220+id, x: s.x+120, y: s.y+v, armT: 0, r: 20, hp: 1e6, maxHp: 1e6, dead: false,
        }));
        g.fireWeapon(s, r.segs.indexOf(s), syn);
        g.updateBullets(1/60);
        g.renderWorld();
        for (let n = 0; n < 20; n++) { g.fxs.tick(1/60); g.updateBullets(1/60); }
        g.renderWorld();
        for (const tex of expected) if (!seen.has(tex)) failed.push([trait, tex, reduce].join("/"));
      }
    }
    return failed;
  });
  expect(missing).toEqual([]);
});
