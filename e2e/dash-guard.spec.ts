import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
});

test("冲刺减伤在机动组显示实际减伤，升三次封顶，重载后仍为 80%", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.souls = 500;
    g.showMeta();
  });
  await page.locator('[data-branch="motion"]').click();
  const node = page.locator('[data-meta="dashGuard"]');
  const buy = node.locator("button");
  for (const value of ["50% → 60%", "60% → 70%", "70% → 80%"]) {
    await expect(node.locator(".talent-value")).toHaveText(value);
    await buy.click();
  }
  await expect(node.locator(".talent-value")).toHaveText("80%");
  await expect(buy).toBeDisabled();
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  expect(await page.evaluate(() => window.__NS.game.talent("dashGuard"))).toBe(80);
});

test("冲刺对敌弹、爆炸、地面、接触和喷口按比例减伤，疾风只省能，盘踞出击保持独立", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    g.addNormal();
    g.startWave();
    g.enemies = []; g.bullets = []; g.zones = [];
    Object.assign(g.terrain, { caves: [], walls: [], tufts: [], grid: new Map(), barrels: [] });
    const r = g.run!, h = r.segs[0], body = r.segs.at(-1)!;
    body.armor = 2;
    r.segs.forEach((s, i) => Object.assign(s, { x: h.x - 100 * i, y: h.y, cover: false }));
    g.tactics.update(g, 1 / 60);
    const shot = (s: typeof h) => {
      g.spawnBullet(s.x - 5, s.y, 0, { spd: 300, dmg: 12, r: 5, color: "#ff4d9a", alpha: 1, life: 2, enemy: true });
      g.updateBullets(1 / 60);
    };
    // 各伤害来源都以该节不加速时的实际损失为基准，包含护甲、蓝盾和破盾溢出。
    const loss = (s: typeof h, hit: () => void, shield = s.shieldMax!) => {
      Object.assign(s, { hp: s.maxHp, shield, invuln: 0 });
      hit();
      return s.maxHp - s.hp + shield - s.shield!;
    };
    const sample = (level: number, gale = false) => {
      g.save.data.meta.dashGuard = Math.max(0, level);
      g.dashHeld = level >= 0;
      r.perks.dashInv = Number(gale);
      const contact = () => {
        const e = g.spawnEnemy("grunt")!;
        Object.assign(e, { x: body.x, y: body.y, armT: 0, spd: 0, dmg: 14 });
        g.updateEnemies(1 / 60);
        g.enemies = [];
      };
      return [
        loss(h, () => shot(h)),
        loss(body, () => shot(body), 1),
        loss(h, () => g.blastSnake(h.x, h.y, 30, 1, 14, "爆炸"), 0),
        loss(body, contact),
        loss(h, () => {
          h.invuln = 1;
          g.zones.push({ x: h.x, y: h.y, r: 30, t: 0.5, dps: 28, color: "#ff7a22", kind: "vent", side: "terrain" });
          g.updateBullets(0.5);
        }),
        loss(h, () => {
          g.gizmos = [{ id: 8, kind: "heatvent", x: h.x, y: h.y, cd: 0, charge: 0, t: 9, phase: "active", activeT: 3 }];
          g.updateGizmos(0.5);
        }),
      ];
    };
    const base = sample(-1);
    const levels = [0,1,2,3].map(lv => sample(lv));
    const cost = () => 100 - g.applyDashEnergyDaily(100, true, 1);
    const normal = cost();
    const gale = sample(3, true);
    const discounted = cost();
    g.dashHeld = false;
    g.coil.s.phase = "strike";
    const coil = loss(h, () => shot(h));
    return { base, levels, gale, normal, discounted, coil, buff: r.gizmoFireT };
  });
  data.base.forEach((amount, i) => {
    expect(amount).toBeGreaterThan(0);
    data.levels.forEach((values, level) => expect(values[i] / amount).toBeCloseTo(0.5 - 0.1 * level));
  });
  expect(data.gale).toEqual(data.levels[3]);
  expect(data.discounted / data.normal).toBeCloseTo(0.8);
  expect(data.coil).toBe(0);
  expect(data.buff).toBeGreaterThan(0);
});

test("冲撞扫过或撞死敌人仍受伤，连续撞击保留攻击、接触计时和受击间隔", async ({ page }) => {
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun(); g.startWave();
    g.enemies = [];
    const r = g.run!, h = r.segs[0];
    Object.assign(g.terrain, { caves: [], walls: [], tufts: [], grid: new Map(), barrels: [] });
    g.tactics.update(g, 1 / 60);
    h.invuln = 0; h.cover = false;
    const shield = h.shield!;
    const loss = () => shield - h.shield!;
    g.hurtSeg(h, 10);
    const base = loss();
    h.shield = shield; h.invuln = 0;
    g.dashHeld = true;
    const foe = (x: number, hp: number) => Object.assign(g.spawnEnemy("grunt")!, {
      x, y: h.y, hp, maxHp: hp, spd: 0, armT: 0, dmg: 10,
    });
    const weak = foe(h.x - 90, 1);
    g.updateRam(h.x - 180, h.y);
    const first = loss(), guarded = h.invuln > 0;
    const tough = foe(h.x + 5, 1000);
    g.updateRam();
    const duringGuard = loss();
    h.invuln = 0;
    g.updateEnemies(1 / 60);
    const same = loss();
    g.time += 0.5;
    Object.assign(tough, { x: h.x + 5, y: h.y });
    g.updateRam();
    return { base, first, guarded, duringGuard, same, next: loss(), killed: weak.dead, wounded: tough.hp < 1000, hits: r.ramHits };
  });
  expect(data).toMatchObject({ guarded: true, killed: true, wounded: true, hits: 3 });
  expect(data.first / data.base).toBeCloseTo(0.5);
  expect(data.duringGuard).toBe(data.first);
  expect(data.same).toBe(data.first);
  expect(data.next / data.base).toBeCloseTo(1);
});
