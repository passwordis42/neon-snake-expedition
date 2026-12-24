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
    g.startWave();
    g.enemies = [];
    g.bullets = [];
    // 隔离场景中的掩体和开场无敌，尾部离开干扰半径，保留真实受击和射击逻辑。
    g.terrain.caves = [];
    g.terrain.walls = [];
    g.terrain.rocks = [];
    g.terrain.barrels = []; // 随机爆燃罐也会在弹道上拦截敌弹。
    const { segs } = g.run!;
    const weapon = segs.findIndex(s => s.weaponId);
    segs.push(...segs.splice(weapon, 1));
    const head = segs[0];
    segs.forEach((s, i) => {
      s.x = head.x - 320 * i / (segs.length - 1);
      s.y = head.y;
      s.invuln = 0;
      s.shield = 0;
    });
    g.tactics.update(g, 1 / 60);
  });
});

test("同一发敌弹穿过身节、继续飞行，碰到蛇头后才消失并扣血", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const head = r.segs[0];
    const tail = r.segs[r.segs.length - 1];
    const hp = () => r.segs.map(s => s.hp);
    const before = hp();
    g.spawnBullet(tail.x - 10, tail.y, 0, { spd: 300, dmg: 10, r: 5, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
    const shot = g.bullets[0];
    g.updateBullets(10 / shot.vx);
    const through = { live: g.bullets.includes(shot), hp: hp(), hurt: r.waveHurt };
    for (let i = 0; i < 100 && g.bullets.length; i++) g.updateBullets(1 / 60);
    return { before, through, after: hp(), shots: g.bullets.length, hit: r.lastHitSrc, distance: Math.abs(shot.x - head.x), radius: head.radius + shot.r };
  });
  expect(result.through).toEqual({ live: true, hp: result.before, hurt: false });
  expect(result.shots).toBe(0);
  expect(result.hit).toBe("敌弹");
  expect(result.distance).toBeLessThanOrEqual(result.radius);
  expect(result.after[0]).toBeLessThan(result.before[0]);
  expect(result.after.slice(1)).toEqual(result.before.slice(1));
});

test("近战和爆炸只伤蛇头，残血时尾部武器保持原等级并可开火", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const head = r.segs[0];
    const tail = r.segs[r.segs.length - 1];
    const body = () => r.segs.slice(1).map(s => [s.id, s.kind, s.hp, s.weaponId, s.weaponLv, s.paralyzed]);
    const before = body();
    const grunt = g.spawnEnemy("grunt")!;
    Object.assign(grunt, { x: tail.x, y: tail.y, armT: 0, spd: 0 });
    g.updateEnemies(1 / 60);
    g.blastSnake(tail.x, tail.y, 90, 0.6, 15, "自爆虫");
    g.hurtSeg(tail, tail.maxHp * 2);
    const untouched = { body: body(), full: head.hp === head.maxHp, hurt: r.waveHurt };
    grunt.x = head.x;
    g.updateEnemies(1 / 60);
    const melee = head.maxHp - head.hp;
    head.invuln = 0;
    g.blastSnake(head.x, head.y, 90, 0.6, 15, "自爆虫");
    const blast = head.maxHp - head.hp - melee;
    head.invuln = 0;
    g.hurtSeg(head, head.hp - 1);
    grunt.x = tail.x + 40;
    tail.cd = 0;
    g.updateWeapons(1 / 60);
    return { before, untouched, melee, blast, hp: head.hp, after: body(), firing: tail.weaponId && tail.cd > 0 };
  });
  expect(result.untouched).toEqual({ body: result.before, full: true, hurt: false });
  expect(result.melee).toBeGreaterThan(0);
  expect(result.blast).toBeGreaterThan(0);
  expect(result.hp).toBe(1);
  expect(result.after).toEqual(result.before);
  expect(result.firing).toBe(true);
});

test("水蛭无法附着蛇身，干扰场只在蛇头进入后影响武器射速", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const { segs } = g.run!;
    const head = segs[0];
    const tail = segs[segs.length - 1];
    const leech = g.spawnEnemy("leech")!;
    Object.assign(leech, { x: tail.x, y: tail.y, armT: 0, spd: 0 });
    g.updateEnemies(1 / 60);
    const tailLatch = leech.mind?.seg;
    leech.x = head.x;
    g.updateEnemies(1 / 60);
    const headLatch = leech.mind?.seg;
    g.updateEnemies(0.8);
    g.enemies = [];
    const jammer = g.spawnEnemy("jammer")!;
    Object.assign(jammer, { x: tail.x, y: tail.y, armT: 0, spd: 0 });
    const tick = () => {
      g.updateEnemies(1 / 60);
      tail.cd = 1;
      g.updateWeapons(0.05);
      return { cooldownDelta: 1 - tail.cd, jammed: segs.filter(s => (s.slowFireT || 0) > 0).map(s => s.id) };
    };
    const onTail = tick();
    jammer.x = head.x - 100;
    const onHead = tick();
    return { tailLatch, headLatch, headId: head.id, drained: head.hp < head.maxHp, onTail, onHead };
  });
  expect(result.tailLatch).toBeUndefined();
  expect(result.headLatch).toBe(result.headId);
  expect(result.drained).toBe(true);
  expect(result.onTail.jammed).toEqual([]);
  expect(result.onHead.jammed).toEqual([result.headId]);
  expect(result.onHead.cooldownDelta).toBeGreaterThan(0);
  expect(result.onHead.cooldownDelta).toBeLessThan(result.onTail.cooldownDelta);
});
