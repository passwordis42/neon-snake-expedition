import { expect, test } from "@playwright/test";

test("移动向东、射击向北，保留弹道、齐射和落点，不回头追近敌", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.addNormal();
    g.startWave();
    g.terrain.walls = [];
    g.terrain.barrels = [];
    const r = g.run!, [head, gun, aux] = r.segs;
    r.heading = 0;
    g.settings.touchAutoAttack = false;
    g.input.touchAim = -Math.PI / 2;
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const enemy = (id: number, dy: number) => ({
      ...g.spawnEnemy("grunt")!, id, x: head.x, y: head.y + dy, armT: 0, hp: 1e6, maxHp: 1e6, r: 11,
    });
    const south = enemy(400, 65), north = enemy(401, -175);
    g.enemies = [south, north];
    Object.assign(gun, { kind: "weapon", weaponId: "blaster", twin: true, x: head.x - 30, y: head.y });
    Object.assign(aux, { kind: "normal", weaponId: null, x: head.x - 60, y: head.y, cd: 0 });
    g.fireWeapon(gun, 1, syn);
    g.fireSubguns(0.1);
    const opening = g.bullets.map(b => ({ src: b.src, vy: b.vy, x: b.x + b.vx * (north.y-b.y) / b.vy }));
    const shoot = (weaponId: NonNullable<typeof gun.weaponId>, superTrait?: string) => {
      g.bullets = [];
      Object.assign(gun, { x: head.x, y: head.y, weaponId, twin: false, superTrait });
      return g.fireWeapon(gun, 1, syn);
    };
    shoot("laser");
    const laser = [north.hp, south.hp];
    shoot("tesla");
    const tesla = north.hp;
    shoot("poison");
    g.updateBullets(.55);
    const zone = g.zones.find(z => z.kind === "poison")!;
    shoot("cluster", "cluster_twin");
    const guided = g.bullets.map(b => b.guidedId);
    g.enemies = [south];
    shoot("missile");
    for (let i = 0; i < 12; i++) g.updateBullets(1 / 60);
    const missile = g.bullets[0];
    const lockedBehind = shoot("tesla");
    shoot("starbreaker", "star_mark");
    return { opening, laser, tesla, guided, x: north.x, error: Math.hypot(zone.x - north.x,zone.y - north.y), missile: [missile.vx, missile.vy],
      lockedBehind, markedBehind: !!south.starMarkT, heading: r.heading };
  });
  expect(result.opening.filter(b => b.src === "blaster")).toHaveLength(2);
  expect(result.opening.some(b => b.src === "subgun")).toBeTruthy();
  for (const bullet of result.opening) {
    expect(bullet.vy).toBeLessThan(0);
    expect(bullet.x).toBeCloseTo(result.x);
  }
  expect(result.heading).toBe(0);
  expect(result.laser[0]).toBeLessThan(1e6);
  expect(result.laser[1]).toBe(1e6);
  expect(result.tesla).toBeLessThan(result.laser[0]);
  expect(result.error).toBeLessThanOrEqual(70*.65+1e-6);
  expect(result.guided).toEqual([401, 401]);
  expect(result.missile[0]).toBeCloseTo(0);
  expect(result.missile[1]).toBeLessThan(0);
  expect(result.lockedBehind).toBe(false);
  expect(result.markedBehind).toBe(false);
});
