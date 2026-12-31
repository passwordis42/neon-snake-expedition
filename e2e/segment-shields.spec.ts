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
    g.addNormal();g.addNormal();g.addNormal();
    g.startWave();
    g.enemies = [];
    g.bullets = [];
    g.pickups = [];
    g.hazards = [];
    // 隔离场景中的掩体和开场无敌，尾部离开干扰半径，保留真实受击和射击逻辑。
    g.terrain.caves = [];
    g.terrain.walls = [];
    g.terrain.rocks = [];
    g.terrain.pools = [];
    g.terrain.tufts = [];
    g.terrain.grid = new Map();
    g.terrain.barrels = []; // 随机爆燃罐也会在弹道上拦截敌弹。
    const { segs } = g.run!;
    const weapon = segs.findIndex(s => s.weaponId);
    segs.push(...segs.splice(weapon, 1));
    const head = segs[0];
    segs.forEach((s, i) => {
      s.x = head.x - 320 * i / (segs.length - 1);
      s.y = head.y;
      s.invuln = 0;
      s.cover = false;
    });
    g.tactics.update(g, 1 / 60);
  });
});

test("一枚敌弹只命中一个身节，先扣盾，破盾溢出才扣该节生命", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    const { segs } = g.run!;
    const h = segs[0], tail = segs[segs.length - 1];
    const others = () => segs.slice(0, -1).map(s => [s.id, s.hp, s.shield]);
    const before = others();
    const hit = (dmg: number) => {
      g.spawnBullet(tail.x - 5, tail.y, 0, { spd: 300, dmg, r: 5, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
      g.updateBullets(1 / 60);
      return { shots: g.bullets.length, shield: tail.shield, hpLoss: tail.maxHp - tail.hp,
        shieldFx: (tail.shieldFlash || 0) > 0, hitFx: (tail.flash || 0) > 0, delay: tail.shieldDelay };
    };
    const blocked = hit(3);
    const invulnerable = hit(50);
    tail.invuln = 0;
    const broken = hit(9);
    return { head: [h.maxHp, h.shieldMax], max: tail.shieldMax, before, after: others(), blocked, invulnerable, broken };
  });
  expect(data.head).toEqual([30, 10]);
  expect(data.max).toBe(5);
  expect(data.before).toEqual(data.after);
  expect(data.blocked).toEqual({ shots: 0, shield: 2, hpLoss: 0, shieldFx: true, hitFx: false, delay: 6 });
  expect(data.invulnerable).toEqual(data.blocked);
  expect(data.broken).toMatchObject({ shots: 0, shield: 0, hpLoss: 7, hitFx: true, shieldFx: true });
});

test("三节普通装甲合成重甲后独立供盾，合成和再生长都不改变蛇头生命", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const cells = () => r.segs.map(s => [s.kind, s.shield, s.shieldMax]);
    const health = () => [r.segs[0].hp, r.segs[0].maxHp];
    const before = cells();
    g.hurtSeg(r.segs[0], 40);
    g.applyFusion(true);
    const after = cells();
    const two = health();
    g.addNormal();
    const three = health();
    g.addNormal();
    return { before, after, two, three, four: health() };
  });
  expect(result.before).toEqual([
    ["head",10,10], ["normal",5,5], ["normal",5,5], ["normal",5,5], ["weapon",5,5],
  ]);
  expect(result.after).toEqual([["head",0,10], ["heavy",8,8], ["weapon",5,5]]);
  expect(result.two).toEqual([10,30]);
  expect(result.three).toEqual(result.two);
  expect(result.four).toEqual(result.two);
});

test("近战命中单节，范围爆炸最多命中最近两个身体节，核心独立判定", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    const { segs } = g.run!;
    const h = segs[0], tail = segs[segs.length - 1];
    const affected = () => segs.filter(s => s.shield! < s.shieldMax!).map(s => s.id);
    const grunt = g.spawnEnemy("grunt")!;
    Object.assign(grunt, { x: tail.x, y: tail.y, armT: 0, spd: 0 });
    g.updateEnemies(1 / 60);
    const melee = affected();
    const hp = tail.hp;
    segs.slice(1).forEach((s, i) => {
      s.invuln = 0;
      s.shield = s.shieldMax;
      s.x = tail.x + (segs.length - i - 2) * 8;
    });
    g.blastSnake(tail.x, tail.y, 120, 0.6, 8, "自爆虫");
    const area = affected();
    const loss = tail.shieldMax! - tail.shield!;
    g.blastSnake(h.x, h.y, 90, 0.6, 8, "自爆虫");
    return { count: segs.length, melee, tail: tail.id, area, near: segs.slice(-2).map(s => s.id), loss,
      headLoss: h.shieldMax! - h.shield!, protected: segs.every(s => s.hp === (s === tail ? hp : s.maxHp)) };
  });
  expect(data.count).toBeGreaterThanOrEqual(4);
  expect(data.melee).toEqual([data.tail]);
  expect(data.area).toEqual(data.near);
  expect(data.loss).toBeCloseTo(4.8);
  expect(data.headLoss).toBeCloseTo(6 ** 2 / 14);
  expect(data.protected).toBe(true);
});

test("实战中受击会重新计时，六秒后受损节开始回充，不改变其他节", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    const { segs } = g.run!;
    const tail = segs[segs.length - 1];
    const tick = (frames: number) => {
      for (let i = 0; i < frames; i++) {
        g.enemies = [];
        g.updatePlay(1 / 60);
      }
      return tail.shield;
    };
    g.hurtSeg(tail, 3);
    const wait = tick(30);
    g.hurtSeg(tail, 7);
    const reset = tick(360);
    const charging = tick(15);
    const delays = [0,1,2,3].map(level => {
      g.save.data.meta.fastReset = level;
      return g.shieldDelay();
    });
    return { wait, reset, charging, delays, other: segs.slice(0, -1).every(s => s.shield === s.shieldMax) };
  });
  expect(data.wait).toBe(2);
  expect(data.reset).toBeCloseTo(0);
  expect(data.charging).toBeCloseTo(5 * .25 / 6);
  expect(data.delays).toEqual([6,5.85,5.7,5.55]);
  expect(data.other).toBe(true);
});

test("蛇头残血不损毁尾炮，只有炮塔自身耐久归零才离线，拾取苹果后原位重启", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const h = r.segs[0], tail = r.segs[r.segs.length - 1];
    const identity = () => r.segs.slice(1).map(s => [s.id, s.kind, s.weaponId, s.weaponLv]);
    const before = identity();
    const target = g.spawnEnemy("grunt")!;
    const shoot = () => {
      Object.assign(target, { x: tail.x + 60, y: tail.y, armT: 0, spd: 0 });
      tail.cd = 0;
      tail.recoil = 0;
      g.updateWeapons(1 / 60);
      return tail.cd > 0 && tail.recoil > 0;
    };
    g.hurtSeg(h, h.hp + h.shield! + h.armor - 1, "敌弹");
    const low = { hp: h.hp, shield: h.shield, full: tail.hp === tail.maxHp && tail.shield === tail.shieldMax, shooting: shoot() };
    g.hurtSeg(tail, 999);
    const offline = { hp: tail.hp, shield: tail.shield, off: tail.paralyzed, shooting: shoot() };
    const apple = () => g.collect({ x: h.x, y: h.y, kind: "apple", v: 1 });
    apple();
    const priority = { head: h.hp, off: tail.paralyzed };
    for (let i = 0; i < 6 && tail.paralyzed; i++) apple();
    const restarted = { hp: tail.hp, off: tail.paralyzed, shooting: shoot() };
    return { before, after: identity(), low, offline, priority, restarted };
  });
  expect(data.low).toEqual({ hp: 1, shield: 0, full: true, shooting: true });
  expect(data.offline).toEqual({ hp: 0, shield: 0, off: true, shooting: false });
  expect(data.priority).toEqual({ head: 30, off: true });
  expect(data.restarted.hp).toBeGreaterThan(0);
  expect(data.restarted).toMatchObject({ off: false, shooting: true });
  expect(data.after).toEqual(data.before);
});

test("电子水蛭吸附命中的身节并消耗该节护盾，冲刺可甩脱", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    const { segs } = g.run!;
    const h = segs[0], tail = segs[segs.length - 1];
    const leech = g.spawnEnemy("leech")!;
    Object.assign(leech, { x: tail.x, y: tail.y, armT: 0, spd: 0 });
    g.updateEnemies(1 / 60);
    const latched = leech.mind?.seg;
    g.updateEnemies(0.8);
    const drained = tail.shieldMax! - tail.shield!;
    g.dashHeld = true;
    g.updateEnemies(0.35);
    return { latched, tailId: tail.id, drained, intact: h.shield === h.shieldMax && tail.hp === tail.maxHp,
      released: leech.mind?.phase === "chase" && !leech.mind.seg && (leech.stunT || 0) > 0 };
  });
  expect(data.latched).toBe(data.tailId);
  expect(data.drained).toBeCloseTo(5);
  expect(data.intact).toBe(true);
  expect(data.released).toBe(true);
});

test("干扰场只降低圈内武器射速，蛇头进入不会让远处尾炮同步减速", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    const { segs } = g.run!;
    const h = segs[0], tail = segs[segs.length - 1];
    const jammer = g.spawnEnemy("jammer")!;
    const tick = (x: number) => {
      for (const s of segs) s.slowFireT = 0;
      Object.assign(jammer, { x, y: h.y + 80, armT: 0, spd: 0 });
      g.updateEnemies(1 / 60);
      tail.cd = 1;
      g.updateWeapons(0.05);
      return { delta: 1 - tail.cd, tail: !!tail.slowFireT, head: !!h.slowFireT };
    };
    return { tail: tick(tail.x), head: tick(h.x) };
  });
  expect(data.tail).toMatchObject({ tail: true, head: false });
  expect(data.head).toMatchObject({ tail: false, head: true });
  expect(data.tail.delta / data.head.delta).toBeCloseTo(0.4);
});
