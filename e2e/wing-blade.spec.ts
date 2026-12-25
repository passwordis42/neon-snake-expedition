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

test("近防以蛇头为中心按半秒扫描，离线停用、空扫不蓄积、友弹不受影响", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const h = r.segs[0], s = r.segs.find(seg => seg.weaponId)!;
    Object.assign(s, { kind: "ultimate", weaponId: "carrier", superTrait: "carrier_guard", x: h.x - 350, y: h.y, cd: 100 });
    r.perks.allRate = 600;
    const spawn = (distance: number, enemy = true) => g.spawnBullet(h.x + distance, h.y, 0, {
      enemy, spd: 0, life: 3, dmg: 1, r: 4, color: "#ffffff", alpha: 1,
    });
    const incoming = () => g.bullets.filter(b => b.enemy).map(b => Math.round(b.x - h.x));
    spawn(12, false);
    for (const distance of [240, 40, 241, 128, 56, 90]) spawn(distance);
    g.tickWeaponTraits(0.49);
    const early = incoming().length;
    g.tickWeaponTraits(0.01);
    const first = incoming();
    s.paralyzed = true;
    g.tickWeaponTraits(0.5);
    const offline = incoming();
    s.paralyzed = false;
    for (let frame = 0; frame < 30; frame++) g.tickWeaponTraits(1 / 60);
    const second = incoming();
    g.tickWeaponTraits(0.5);
    spawn(25);
    g.tickWeaponTraits(0.01);
    return { early, first, offline, second, idle: incoming(), friendly: g.bullets.filter(b => !b.enemy).length };
  });
  expect(result).toEqual({
    early: 6, first: [240, 241, 128], offline: [240, 241, 128], second: [241], idle: [241, 25], friendly: 1,
  });
});

test("八方刃阵外放六刃，范围加宽单刃而射程扩大环径", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const h = r.segs[0], s = r.segs.find(seg => seg.weaponId)!;
    const index = r.segs.indexOf(s);
    Object.assign(s, { kind: "ultimate", weaponId: "thousand", x: h.x, y: h.y, bladeClockT: 0 });
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x: s.x + 168, y: s.y, armT: 0, r: 12, hp: 1e6, maxHp: 1e6 });
    function ring() {
      g.tickBlades(s, index, 1, 1);
      const blades = (s as typeof s & { bladePose: { x: number; y: number }[] }).bladePose;
      return [blades.length, Math.round(Math.hypot(blades[0].x - s.x, blades[0].y - s.y)), target.hp < target.maxHp];
    }
    const basic = ring();
    s.superTrait = "blade_extra";
    const expanded = ring();
    g.fireWeapon(s, index, { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 });
    target.x = s.x + 196;
    target.hp = target.maxHp;
    g.bladeClock.clear();
    const edge = ring();
    r.perks.allArea = 100;
    const wide = ring();
    r.perks.allRange = 25;
    return { basic, expanded, edge, wide, outgoing: g.bullets.length, boosted: ring().slice(0, 2) };
  });
  expect(result).toEqual({ basic: [6, 132, false], expanded: [8, 168, true], edge: [8, 168, false], wide: [8, 168, true], outgoing: 6, boosted: [8, 210] });
});

test("十种千刃与母舰特性在普通和减弱动态模式下都有对应的实战特效", async ({ page }) => {
  const missing = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const h = r.segs[0], s = r.segs.find(seg => seg.weaponId)!;
    const index = r.segs.indexOf(s);
    Object.assign(s, { kind: "ultimate", x: h.x, y: h.y });
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x: h.x + 120, y: h.y, armT: 0, hp: 1e6, maxHp: 1e6 });
    const seen = new Set<string>(), missing: string[] = [];
    const draw = g.fxs.draw.bind(g.fxs), emit = g.fxs.emit.bind(g.fxs);
    g.fxs.draw = (...args) => {
      // 甲板上的航标与近防、护航机共享贴图，不能用航标替代实际起飞的机组。
      if (args[0] !== "wbPod" || args[1] === "body") seen.add(args[0]);
      draw(...args);
    };
    g.fxs.emit = (...args) => { if (typeof args[0] === "string") seen.add(args[0]); emit(...args); };
    for (const reduceMotion of [false, true]) {
      g.settings.reduceMotion = reduceMotion;
      for (const [trait, texture] of Object.entries({
        blade_extra: "wbSaber", blade_return: "wbSaber", blade_frost: "crystal", blade_arc: "wbVolt", blade_vortex: "wbRotor",
        carrier_guard: "wbPod", carrier_escort: "wbPod", carrier_cage: "wbLock", carrier_carpet: "wbLock", carrier_chain: "wbVolt",
      })) {
        seen.clear();
        g.bullets = [];
        g.zones = [];
        Object.assign(s, { weaponId: trait.startsWith("blade_") ? "thousand" : "carrier", superTrait: trait });
        if (s.weaponId === "thousand") g.tickBlades(s, index, 1, 1);
        g.fireWeapon(s, index, { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 });
        g.renderWorld();
        if (!seen.has(texture)) missing.push(trait + (reduceMotion ? " reduced" : ""));
      }
    }
    return missing;
  });
  expect(missing).toEqual([]);
});

test("追击中的母舰护航炮向小型目标收束，双主炮平行贯穿", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    const s = r.segs.find(seg => seg.weaponId)!;
    Object.assign(s, { kind:"ultimate", weaponId:"carrier", superTrait:"carrier_escort" });
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x:s.x+515, y:s.y, r:10, hp:1e6, maxHp:1e6, armT:0 });
    for (let i=0; i<120; i++) g.tickWeaponTraits(1/60);
    g.fireWeapon(s, r.segs.indexOf(s), { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 });
    const shots = g.bullets.slice();
    for (let i=0; i<22; i++) g.updateBullets(1/60);
    const [left,a,b,right] = shots;
    return {
      parallel: a.vx === b.vx && a.vy === b.vy,
      wings: left.dmg === a.dmg*0.65 && right.dmg === a.dmg*0.65,
      hits: shots.filter(b => b.hit.has(target.id) && b.pierce > 0).length,
    };
  });
  expect(result).toEqual({parallel:true, wings:true, hits:4});
});
