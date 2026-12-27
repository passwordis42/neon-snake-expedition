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
    g.zones = [];
    g.bullets = [];
    Object.assign(g.run!.segs[1], {
      kind: "weapon", weaponId: "mine", weaponLv: 1, grade: 0, cd: 0,
      mods: { damage: 0, rate: 0, range: 0 },
    });
  });
});

test("地雷基础冷却约 2.59 秒，存续 9 秒后仅回收过期的雷", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const mines = () => g.zones.filter(z => z.kind.startsWith("mine:"));
    g.updateWeapons(.01);
    const first = mines()[0];
    const cooldown = g.run!.segs[1].cd;
    const lifetime = first.t;
    g.updateBullets(cooldown-.01);
    g.updateWeapons(cooldown-.01);
    const before = mines().length;
    g.updateBullets(.02);
    g.updateWeapons(.02);
    const second = mines()[1];
    g.updateBullets(9-cooldown-.02);
    const at899 = mines().length;
    g.updateBullets(.02);
    return { cooldown, lifetime, before, at899, after: mines().length, keptSecond: mines()[0] === second };
  });
  expect(result).toEqual({ cooldown: 2.2/.85, lifetime: 9, before: 1, at899: 2, after: 1, keptSecond: true });
});

test("地雷三枚一轮，多台共享九枚上限，静默替换最早的雷且不影响其他区域", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.addNormal();
    const [a, b] = g.run!.segs.slice(1);
    a.mods = { damage: 0, rate: 0, range: 0, special: 2, variant: 4 };
    Object.assign(b, { kind: "weapon", weaponId: "mine", weaponLv: 1, mods: { ...a.mods, variant: 3 } });
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const mines = () => g.zones.filter(z => z.kind.startsWith("mine:"));
    const poison = { kind: "poison", x: 20, y: 20, t: 3, r: 40, dps: 8, color: "#ff0" };
    const airstrike = { ...poison, kind: "harrier", t: .28, blast: 42, dps: 0 };
    let explosions = 0;
    const explode = g.explode.bind(g);
    g.explode = (...args) => { explosions++; explode(...args); };

    g.zones.push(poison);
    const counts: number[] = [];
    for (let i = 0; i < 3; i++) {
      if (i === 1) g.zones.push(airstrike);
      g.fireWeapon(i % 2 ? b : a, i % 2 + 1, syn);
      counts.push(mines().length);
    }
    const full = mines();
    g.fireWeapon(b, 2, syn);
    const replaced = mines();
    counts.push(replaced.length);
    const keptSix = full.slice(3).every((z, i) => z === replaced[i]) &&
      full.slice(0, 3).every(z => !replaced.includes(z));

    // 普通布雷器加入满场时只需腾出一枚的位置。
    b.mods = { damage: 0, rate: 0, range: 0 };
    g.fireWeapon(b, 2, syn);
    const last = mines();
    counts.push(last.length);
    const keptEight = replaced.slice(1).every((z, i) => z === last[i]) && !last.includes(replaced[0]);
    const others = g.zones.filter(z => !z.kind.startsWith("mine:"));
    return {
      counts, keptSix, keptEight, explosions, fragments: g.bullets.length,
      othersIntact: others.length === 2 && others[0] === poison && others[1] === airstrike &&
        poison.t === 3 && airstrike.t === .28,
    };
  });
  expect(result).toEqual({
    counts: [3, 6, 9, 9, 9], keptSix: true, keptEight: true, explosions: 0, fragments: 0, othersIntact: true,
  });
});
