import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test("冰火同协跟随目标，叠层、暂停和到期与战斗状态一致", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.__NS?.game.engineReady);
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    // 已达标且已完成冰火配方所需的研发。
    Object.assign(g.save.data.stats, { bestWave: 20, kills: 1200 });
    g.save.data.unlockedWeapons = ["laser", "frost", "flamer", "missile"];
    g.save.data.achievements.flawless_wave.unlocked = true;
    g.save.data.achievements.armor_break.unlocked = true;
    g.save.data.meta.armory = 4;
    g.save.data.meta.slots = 3;
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.terrain.walls = [];
    g.terrain.barrels = [];
    g.terrain.pools = [];
    const e = g.spawnEnemy("grunt")!;
    Object.assign(e, { x: g.cam.x + 60, y: g.cam.y, r: 26, spd: 0, armT: 0, hp: 100000, maxHp: 100000 });

    // 保留真实绘制，只捕获状态层，避免把冰弹、火场或命中粒子当作附身效果。
    const draws: string[] = [];
    const draw = g.fxs.draw.bind(g.fxs);
    g.fxs.draw = (...args) => {
      if (args[1] === "status" && (args[8] ?? 1) > 0) draws.push(args[0]);
      draw(...args);
    };
    function status() {
      draws.length = 0;
      g.renderWorld();
      return { ice: draws.includes("iceShell"), fire: draws.some((tex) => /^flame[0-7]$/.test(tex)), frost: draws.includes("crystal") };
    }
    function step(frames: number) {
      for (let i = 0; i < frames; i++) {
        g.time += 1 / 60;
        g.tactics.update(g, 1 / 60);
        g.updateEnemies(1 / 60);
      }
    }

    g.hurtEnemy(e, 1, { src: "frost" });
    e.infection = { src: "plague", dps: 1, t: 3 };
    g.zones.push({ x: e.x, y: e.y, r: 50, t: 1, dps: 10, color: "#9dff4a", kind: "poison" });
    g.updateBullets(1 / 60);
    const slowAndPoison = { ...status(), chill: e.chill, frozen:e.freezeT };
    g.zones = [];
    e.infection = undefined;

    for (const id of ["laser", "tesla", "frost", "shotgun", "flamer", "missile"] as const) g.grantTestGun(id, 1);
    function shoot(id: "laser" | "shotgun") {
      const segs = g.run!.segs;
      const s = segs.find((seg) => seg.weaponId === id)!;
      s.x = e.x - 60;
      s.y = e.y;
      g.fireWeapon(s, segs.indexOf(s), { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 });
    }
    shoot("laser");
    shoot("laser");
    const beforeFreeze = [e.chill,e.freezeT];
    shoot("laser");
    shoot("shotgun");
    for (let i = 0; i < 12; i++) g.updateBullets(1 / 60);
    const both = { ...status(), freeze: e.freezeT, burn: e.poisonT, source: e.burnSrc };
    g.togglePause();
    g.frame();
    const paused = { ...status(), freeze: e.freezeT, burn: e.poisonT, state: g.state };
    g.togglePause();
    step(18);
    shoot("laser");
    const afterRefresh = e.hp;
    step(24);
    const thawing = { ...status(), dot: e.hp < afterRefresh };
    step(20);
    const thawed = status();
    step(59); // 共 121 帧，刚超过 2 秒灼烧时间。
    const expired = { ...status(), burn: e.poisonT };

    g.settings.reduceMotion = true;
    g.zones.push({ x: e.x, y: e.y, r: 48, t: 1.6, dps: 10, color: "#ff7a22", kind: "dragon" });
    g.updateBullets(1 / 60);
    const ground = { ...status(), contact: e.fireTouchT, burn: e.poisonT };
    g.zones = [];
    step(60);
    const leftFire = status();

    g.enemies = [];
    g.spawnBoss(0);
    const boss = g.enemies.find((enemy) => enemy.boss)!;
    Object.assign(boss, { x: g.cam.x, y: g.cam.y });
    for(let i=0;i<2;i++) g.hurtEnemy(boss, 1, { src: "zero", freeze: 1.5 });
    const resistant = { ...status(), freeze: boss.freezeT };
    return { slowAndPoison, beforeFreeze, both, paused, thawing, thawed, expired, ground, leftFire, resistant };
  });
  expect(result.slowAndPoison).toMatchObject({ ice: false, fire: false, frost: true, chill: 1, frozen: 0 });
  expect(result.beforeFreeze).toEqual([3,0]);
  expect(result.both).toMatchObject({ ice: true, fire: true, freeze: 0.6, burn: 2, source: "shotgun" });
  expect(result.paused).toMatchObject({ state: "pause", ice: true, fire: true, freeze: 0.6, burn: 2 });
  expect(result.thawing).toMatchObject({ ice: false, fire: true, dot: true });
  expect(result.thawed).toMatchObject({ ice: false, fire: true });
  expect(result.expired.burn).toBeLessThanOrEqual(0);
  expect(result.expired.fire).toBe(false);
  expect(result.ground.contact).toBeGreaterThan(0);
  expect(result.ground.burn).toBeLessThanOrEqual(0);
  expect(result.ground.fire).toBe(true);
  expect(result.leftFire.fire).toBe(false);
  expect(result.resistant.freeze).toBeCloseTo(0.45);
  expect(result.resistant).toMatchObject({ ice: false, frost: true });
});
