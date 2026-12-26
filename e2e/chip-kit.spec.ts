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
    g.save.data.meta.bag = 1;
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.terrain = { chapter: 0, walls: [], pools: [], tufts: [], caves: [], rocks: [], barrels: [], grid: new Map() };
  });
});

test("普通、精英按概率掉落，首领必掉一枚且清场回收，空白普通波无保底", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const count = () => g.pickups.filter(p => p.chip).length;
    function kill(roll: number, elite = false) {
      g.lootRng = () => roll;
      const enemy = g.spawnEnemy("grunt", false)!;
      enemy.elite = elite;
      g.killEnemy(enemy);
      return count();
    }
    const drops = [kill(0.004), kill(0.009,true), kill(0.0009), kill(0.04,true)];
    g.pickups = [];
    g.phase = "cleanup";
    g.endWave(false);
    g.dispatchAct("waveReward", "0");
    const noFree = [count(), Object.keys(r.chipBag ?? {}).length];
    r.wave = 4;
    g.startWave();
    g.skipBossCutin();
    g.lootRng = () => 0.99;
    const boss = g.enemies.find(e => e.boss)!;
    g.killEnemy(boss);
    g.killEnemy(boss);
    const onGround = [count(), g.pickups.some(p => p.chip?.boss)];
    for (const other of g.enemies) g.killEnemy(other);
    g.endWave(true);
    return { drops, noFree, onGround, after: [count(), Object.keys(r.chipBag ?? {}).length, r.chips.length, r.chipFinds?.length] };
  });
  expect(result).toEqual({ drops: [0,1,2,2], noFree:[0,0], onGround:[1,true], after:[0,1,0,1] });
});

test("拾取不自动装配，回站可换槽、撤销选择和卸下，续档记住品质和装配", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    const head = g.run!.segs[0];
    g.run!.wave = 1;
    g.pickups = [
      { x:head.x, y:head.y, kind:"relic", v:1, chip:{id:"blast_core", grade:3, boss:false} },
      { x:head.x, y:head.y, kind:"relic", v:1, chip:{id:"cryo_core", grade:2, boss:false} },
    ];
    g.updatePickups(0.01);
    g.dispatchAct("equipChip", "blast_core");
    g.togglePause();
  });
  await expect(page.locator(".pause-build")).toContainText("背包 · 回补给站装配");
  await expect(page.locator('[data-inspect-c="blast_core"]')).toContainText("传奇");
  await page.evaluate(() => {
    window.__NS.game.togglePause();
    window.__NS.skipToShop();
  });
  const active = () => page.evaluate(() => window.__NS.game.run!.chips);
  expect(await active()).toEqual([]);
  await expect(page.locator('[data-act="openService"]')).toContainText("新芯片 × 2");
  await page.locator('[data-act="openService"]').click();
  await expect(page.locator('[data-act="buyChip"]')).toHaveCount(0);
  await expect(page.locator(".chip-port.locked")).toHaveCount(5);
  await expect(page.locator(".chip-grid")).toContainText("传奇 · 爆破扩容");
  await expect(page.locator(".chip-grid")).toContainText("史诗 · 深冷凝晶");
  // 不同芯片之间快速点选也必须能进入替换。
  const equip = (id:string) => page.locator(`[data-act="equipChip"][data-arg="${id}"]`).click();
  await equip("blast_core");
  expect(await active()).toEqual(["blast_core"]);
  await equip("cryo_core");
  await page.locator('[data-act="cancelSwap"]').click();
  expect(await active()).toEqual(["blast_core"]);
  await equip("cryo_core");
  await expect(page.locator(".chip-swap")).toContainText("深冷凝晶");
  await equip("blast_core");
  expect(await active()).toEqual(["cryo_core"]);
  const saved = await page.evaluate(() => {
    const g = window.__NS.game;
    const resume = g.save.resume();
    return [resume?.run.chips, resume?.run.chipBag];
  });
  expect(saved).toEqual([["cryo_core"], {blast_core:3, cryo_core:2}]);
  await equip("cryo_core");
  expect(await active()).toEqual([]);
  await expect(page.locator(".chip-item")).toHaveCount(2);
});

test("六类芯片直接改变实战命中、殉爆、冻结、跳跃和刀刃效果", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const {x,y} = r.segs[0];
    const foe = (offset:number) => {
      const e = g.spawnEnemy("grunt", false, {x:x+offset,y})!;
      return Object.assign(e, { x:x+offset,y,r:8,armT:0,hp:1000,maxHp:1000 });
    };
    g.lootRng = () => 0.99;
    const a = foe(80);
    const b = foe(120);
    const c = foe(180);
    r.level = 25;
    r.chipBag = { blast_core:1, cryo_core:1, heat_core:1, edge_core:1, arc_core:1, kinetic_core:1 };
    g.explode(x,y,65,100,"mine");
    const noChip = a.hp;
    r.chips = ["blast_core","cryo_core","heat_core","edge_core","arc_core","kinetic_core"];
    g.explode(x,y,65,100,"mine");
    const blast = noChip-a.hp;
    for(let i=0;i<4;i++) g.hurtEnemy(a,10,{src:"frost"});
    const before = a.hp;
    g.hurtEnemy(a,100,{src:"blade"});
    const edgeFrozen = before-a.hp;
    g.chain(a,1,10);
    const chain = [b.hp,c.hp];
    g.lootRng = () => 0.19;
    g.hurtEnemy(c,50,{src:"blaster"});
    const crit = chain[1]-c.hp;
    g.lootRng = () => 0.99;
    g.hurtEnemy(b,10,{src:"flamer"});
    g.killEnemy(b);
    const prev = c.hp;
    g.updateBullets(0.12);
    return { noChip, blast, edgeFrozen, chain, crit, burn:b.poisonT, slow:a.slowT, freeze:a.freezeT, splash:prev-c.hp, mul:g.dmgMul() };
  });
  expect(result.noChip).toBe(1000);
  expect(result.blast).toBeCloseTo(124);
  expect(result.freeze).toBeCloseTo(0.42);
  expect(result.slow).toBeCloseTo(0.6);
  expect(result.edgeFrozen).toBeCloseTo(156);
  expect(result.chain).toEqual([988,988]);
  expect(result.crit).toBe(100);
  expect(result.burn).toBe(2);
  expect(result.splash).toBeCloseTo(60 * 1.24 * result.mul);
});
