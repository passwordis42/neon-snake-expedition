import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.lootRng = () => 0;
    g.enemies = [];
    g.pickups = [];
  });
});

test("连续开箱只拿本局解锁型号，拿齐后直接强化，经验块仍触发选卡", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, h = r.segs[0];
    g.addNormal();g.addNormal();
    Object.assign(g.save.data.stats, { bestWave: 18, kills: 5000, bosses: 4 });
    // 即使局外武器库有变化，已开局的箱子仍只能抽出开局快照里的型号。
    g.save.data.unlockedWeapons = ["laser","mine","frost","flamer"];
    const gold = r.gold;
    for (let i = 0; i < 3; i++) g.dropCrate(h.x, h.y);
    g.updatePickups(0);
    const weapons = g.equippedWeapons().map(s => [s.id, s.lv]);
    const free = [r.gold - gold, r.xp, r.pendingLv, g.pickups.length];
    g.dropCrate(h.x, h.y);
    g.pickups.push({ kind: "gem", v: 20, x: h.x, y: h.y });
    g.updatePickups(0);
    const paused = [r.pendingLv, g.pickups.length, !!document.querySelector(".xp-reward")];
    g.onAct("lv", "0");
    g.updatePickups(0);
    return { weapons, free, paused, left: g.pickups.length, arsenal: r.arsenal };
  });
  expect(result).toEqual({
    weapons: [["blaster", 2], ["shotgun", 1], ["tesla", 1]], free: [0, 0, 0, 0],
    paused: [1, 1, true], left: 0, arsenal: ["blaster", "shotgun", "tesla", "mine", "boomerang"],
  });
});

test("武器箱强化满足合体条件时立即给出拼装选项", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, gun = r.segs.find(s => s.weaponId)!;
    gun.weaponLv = 9;
    g.grantTestGun("shotgun", 10);
    g.grantTestGun("tesla", 10);
    g.collect({ kind: "crate", v: 1, x: 0, y: 0 });
    return [gun.weaponLv, g.assembly.active, !!document.querySelector('[data-fuse="stormgun"]')];
  });
  expect(result).toEqual([10, true, true]);
});

test("精英、金币虫遵守掉落开关，精英金币虫不会重复发箱", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const kill = (type: string, noLoot: boolean) => {
      const e = g.spawnEnemy(type)!;
      Object.assign(e, { elite: true, noLoot });
      g.killEnemy(e);
      return g.pickups.filter(p => p.kind === "crate").length;
    };
    return [kill("grunt", true), kill("grunt", false), kill("goldbug", false), kill("goldbug", true)];
  });
  expect(result).toEqual([0, 1, 2, 2]);
});

test("首箱与后续定时箱独立减半，错过窗口不补发，不消耗击杀掉落随机数", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    let lootCalls = 0;
    g.lootRng = () => { lootCalls++; return .99; };
    const rolls = [.25, .5, .75, .4999];
    g.timedCrateRng = () => rolls.shift()!;
    const tick = (dt: number) => {
      g.updateWave(dt);
      return [g.pickups.filter(p => p.kind === "crate").length, g.crateT];
    };
    return { windows: [tick(5.5), tick(.5), tick(.5), tick(21.5)], lootCalls, remaining: rolls.length };
  });
  expect(result).toEqual({ windows:[[0,.5],[0,22],[0,21.5],[1,26]], lootCalls:0, remaining:0 });
});

test("中期延后定时补给并降低精英掉箱，黄金甲虫和异界宝库保留奖励", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 6; // 第 7 波
    g.startWave();
    g.timedCrateRng = () => .4999;
    const crates = () => g.pickups.filter(p => p.kind === "crate").length;
    const kill = (type: string, roll: number) => {
      g.lootRng = () => roll;
      const foe = g.spawnEnemy(type)!;
      foe.elite = true;
      g.killEnemy(foe);
      return crates();
    };
    g.updateWave(9.5);
    const early = crates();
    g.updateWave(.5);
    const timer = [early, crates(), g.crateT];
    g.enemies = [];
    const kills = [kill("grunt", .085), kill("grunt", .0849), kill("goldbug", .99)];
    g.enterPocket("treasure");
    g.flight.skip();
    return {timer, kills, treasure:[crates(), kill("grunt", .125), kill("grunt", .1249)]};
  });
  expect(result.timer.slice(0, 2)).toEqual([0, 1]);
  expect(result.timer[2]).toBeGreaterThanOrEqual(32);
  expect(result.timer[2]).toBeLessThan(44);
  expect(result.kills).toEqual([1, 2, 3]);
  expect(result.treasure).toEqual([1, 1, 2]);
});

test("长出空节后可开出同型号的传奇武器，保留原炮并分别结算品质", async ({page}) => {
  const got=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.addNormal();
    g.lootRng=()=>.999;
    g.collect({kind:"crate",v:1,x:0,y:0});
    return g.run!.segs.slice(1).map(s=>[s.weaponId,s.grade??0,s.weaponLv,s.mods?.range??0,s.mods?.area??0]);
  });
  expect(got).toEqual([["blaster",0,1,0,0],["blaster",3,1,32,0]]);
});
