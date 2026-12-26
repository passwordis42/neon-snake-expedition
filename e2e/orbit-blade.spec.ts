import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test("回旋刃低画质下四档同款，飞刃贴合内外环判定，减弱动态停自转", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.quality.set("low");
    g.applyQuality();
    const s = g.run!.segs[1];
    Object.assign(s, { ...g.cam, weaponId: "blade", weaponLv: 6, bladeClockT: 0.2,
      mods: { damage: 0, rate: 0, range: 0, variant: 3 } });
    g.tickBlades(s, 1, 1);
    g.renderHud();
    const icon = document.querySelector('.segchip [data-weapon-icon="blade"]')!;
    const iconSize = parseFloat(getComputedStyle(icon).width);
    const poses = s.bladePose!.map(({ x, y }) => ({ x, y }));
    const sample = () => {
      g.renderWorld();
      g.app.render();
      const skin = g.registry.turret("blade", s.grade);
      const texture = g.registry.get(skin.key);
      return g.actorLayer.children.filter(c => "texture" in c && c.visible && c.texture === texture)
        .map(c => ({ x: c.x, y: c.y, size: c.width / skin.size, rot: c.rotation }));
    };
    g.settings.reduceMotion = false;
    const samples = ([0, 1, 2, 3] as const).map(grade => {
      s.grade = grade;
      return sample();
    });
    g.settings.reduceMotion = true;
    const reduced = sample();
    s.paralyzed = true;
    const disabled = sample();
    return { poses, samples, reduced, disabled, iconSize };
  });
  expect(result.iconSize).toBeGreaterThanOrEqual(22);
  expect(result.poses).toHaveLength(6);
  for (const group of result.samples) {
    expect(group).toHaveLength(7);
    expect(group.some(p => p.size >= 48)).toBe(true);
    result.poses.forEach(({ x, y }, i) => {
      const blade = group.find(p => p.x === x && p.y === y);
      expect(blade?.size).toBeGreaterThanOrEqual(30);
      expect(Math.sign(blade!.rot)).toEqual(i < 4 ? 1 : -1);
    });
  }
  expect(result.reduced).toHaveLength(7);
  expect(result.reduced.every(p => p.rot === 0)).toBe(true);
  expect(result.disabled).toHaveLength(0);
});

test("回旋刃原图和回旋镖弹图加载失败时，实体与飞刃仍能显示", async ({ page }) => {
  await page.route(/\/(?:turrets\/blade|projectiles\/proj_blade)\.webp/, route => route.abort());
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const state = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    const s = g.run!.segs[1];
    Object.assign(s, { ...g.cam, weaponId: "blade", weaponLv: 1, grade: 0 });
    g.tickBlades(s, 1, 1);
    g.renderWorld();
    g.app.render();
    const key = g.registry.turret("blade").key;
    const texture = g.registry.get(key);
    const visible = g.actorLayer.children.filter(c => c.visible && "texture" in c && c.texture === texture);
    return { fallback: !g.registry.hasFile(key), size: texture.width, count: visible.length };
  });
  expect(state.fallback).toBe(true);
  expect(state.size).toBeGreaterThanOrEqual(96);
  expect(state.count).toBe(2);
});
