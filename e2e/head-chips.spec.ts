import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test("仅蛇头失血时反击和重启，护盾、纳米修复与濒死过载按顺序生效", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.run!.chips.push("heavy_shield", "last_stand", "auto_nanobot", "quick_reboot", "explode_normal");
    g.startWave();
    g.renderHud();
  });
  await expect(page.locator(".head-shield")).toBeVisible();
  await expect(page.locator(".head-shield")).toHaveText("盾120/120");
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const R = g.run!;
    const h = R.segs[0];
    g.terrain = { chapter: 0, walls: [], pools: [], tufts: [], caves: [], rocks: [], barrels: [], grid: new Map() };
    g.enemies = [];
    const enemy = g.spawnEnemy("grunt", false, { x: h.x + 80, y: h.y })!;
    enemy.armT = 0;
    enemy.hp = enemy.maxHp = 1000;
    R.qCd = 4;
    R.eCd = 1;
    const hit = (damage: number) => {
      h.invuln = 0;
      g.hurtSeg(h, damage);
      return { shield: h.shield, loss: h.maxHp - h.hp, q: R.qCd, e: R.eCd, enemy: enemy.hp };
    };
    const blocked = hit(110);
    const hurt = hit(35);
    g.renderHud();
    R.nanobotT = 0.01;
    g.updatePassives(0.01);
    const repaired = h.maxHp - h.hp;
    hit(9999);
    return { blocked, hurt, repaired, hp: h.hp, saved: h.lastStandUsed, grace: h.invuln, overload: h.overloadT };
  });
  await expect(page.locator(".head-shield")).toHaveText("盾0/120");
  expect(result.blocked).toEqual({ shield: 10, loss: 0, q: 4, e: 1, enemy: 1000 });
  expect(result.hurt).toMatchObject({ shield: 0, loss: 25, q: 2.5, e: 0 });
  expect(result.hurt.enemy).toBeLessThan(1000);
  expect(result).toMatchObject({ repaired: 13, hp: 1, saved: true, grace: 1.5, overload: 3 });
});
