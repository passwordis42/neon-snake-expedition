import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(learnedControls);
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.pickups = [];
    g.gizmos = [];
    g.hazards = [];
    g.terrain.walls = [];
    g.terrain.caves = [];
    g.lootRng = () => .99;
    const h = g.run!.segs[0];
    Object.assign(g.cam, { x: h.x, y: h.y });
  });
});

test("稀有全场磁铁单波只掉一次，拾取后屏外金币和经验球一并结算，不吸其他道具或后续金币", async ({page}) => {
  const shown = await page.evaluate(() => {
    const g = window.__NS.game, h = g.run!.segs[0];
    const kill = (roll:number) => {
      g.coinMagnet.roll = () => roll;
      const e = g.spawnEnemy("grunt")!;
      Object.assign(e, { x: h.x + 150, y: h.y });
      g.killEnemy(e);
      return g.pickups.filter(p=>p.kind==="magnet").length;
    };
    const counts = [kill(.006), kill(.00599), kill(0)];
    g.pickups = g.pickups.filter(p=>p.kind === "magnet");
    g.enemies = [];
    g.renderHud();
    g.renderWorld();
    g.app.render();
    const icon = g.actorLayer.children.some(s => s.visible && "texture" in s && s.texture === g.registry.get("pickups/magnet"));
    const label = g.fieldMarkers.root.children.some(s=>s.visible && s.label==="magnet");
    return { counts, icon, label };
  });
  expect(shown).toEqual({counts:[0,1,1], icon:true, label:true});
  const stats = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, h = r.segs[0];
    r.char = "midas";
    r.gold = 48; r.goldEarned = 7; r.coinCarry = .8;
    const near = { x:h.x+125, y:h.y+40 };
    const coins = [
      { kind:"coin" as const, v:1, sideCoin:true, ...near },
      { kind:"coin" as const, v:3, pull:true, x:30, y:30 },
      { kind:"coin" as const, v:2, x:3050, y:1900 },
    ];
    const after = () => [r.gold, r.goldEarned, r.coinCarry, g.openingRoute.sideGold];
    for(const p of [...coins].reverse())g.collect(p);
    const reference = after();
    r.gold = 48; r.goldEarned = 7; r.coinCarry = .8; g.openingRoute.sideGold = 0;
    Object.assign(g.pickups[0], { x:h.x, y:h.y });
    g.pickups.unshift(coins[0], { ...near, kind:"apple", v:1 });
    g.pickups.push(coins[1], coins[2], { ...near, kind:"crate", v:1 }, { ...near, kind:"gem", v:1 }, { ...near, kind:"relic", v:1 });
    g.updatePickups(0);
    const awarded = after();
    const left = g.pickups.map(p=>p.kind);
    const visibleCoins = () => {
      g.renderWorld(); g.app.render();
      return g.actorLayer.children.filter(s=>s.visible && "texture" in s && s.texture===g.registry.get("pickups/coin")).length;
    };
    r.runT += .2;
    const moving = visibleCoins();
    r.runT += .4;
    const ended = visibleCoins();
    g.pickups.push({ ...near, kind:"coin", v:5 });
    g.updatePickups(.01);
    g.killEnemy(g.spawnEnemy("grunt")!);
    return {reference, awarded, left, moving, ended, later: after(), newCoins:g.pickups.filter(p=>p.kind==="coin").length,
      newMagnets:g.pickups.filter(p=>p.kind==="magnet").length};
  });
  expect(stats.awarded).toEqual(stats.reference);
  expect(stats.awarded[0]).toBe(56);
  expect(stats.later).toEqual(stats.reference);
  expect(stats).toMatchObject({left:["apple","crate","relic"], moving:3, ended:0, newCoins:1, newMagnets:0});
});

test("异界磁铁只吸当前地图，减弱动态时即时入账，空场无额外奖励", async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, h=r.segs[0];
    g.settings.reduceMotion=true;
    g.pickups.push({x:140,y:40,kind:"coin",v:100}, {x:150,y:50,kind:"gem",v:3});
    g.enterPocket("treasure","combat");
    g.flight.skip();
    const old=r.gold;
    g.pickups.push({x:h.x+400,y:h.y,kind:"gem",v:2});
    const parts = g.pickups.filter(p=>p.kind==="gem").reduce((n,p)=>n+p.v,0);
    const expected=g.pickups.filter(p=>p.kind==="coin").reduce((n,p)=>n+p.v,0);
    const use=()=>{
      g.pickups.push({x:h.x,y:h.y,kind:"magnet",v:1});
      g.updatePickups(0);
      return r.gold-old;
    };
    const gain=use(), again=use(), score=r.challengeScore;
    g.renderWorld();
    g.app.render();
    const moving=g.actorLayer.children.some(s=>s.visible && "texture" in s && s.texture===g.registry.get("pickups/coin"));
    g.enemies=[];
    g.pocket!.returnT=0;
    g.exitPocket();
    return {expected,gain,again,moving,score,parts,main:g.pickups.map(p=>[p.kind,p.v])};
  });
  expect(result.expected).toBeGreaterThan(0);
  expect(result).toMatchObject({gain:result.expected,again:result.expected,moving:false,score:result.parts,main:[["coin",100],["gem",3]]});
});

test("全场磁铁先结算金币与带加成的经验，长节不回血，连续升级按顺序选卡", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, h = r.segs[0];
    r.gold = 3;
    r.perks.scholar = 1;
    g.save.data.meta.xp = 1;
    h.hp = 12;
    g.pickups = [
      { x:3000, y:1900, kind:"coin", v:6 },
      { x:0, y:0, kind:"gem", v:18 },
      { x:3100, y:100, kind:"gem", v:18, pull:true },
      { x:h.x, y:h.y, kind:"magnet", v:1 },
    ];
    g.updatePickups(0);
    return { pending:r.pendingLv, level:r.level, xp:r.xp, daily:r.challengeScore,
      hp:h.hp, max:h.maxHp, body:r.segs.length-1, left:g.pickups.length };
  });
  // 36 点基础经验经智慧与学者加成后为 45，前两级分别需要 20 和 23。
  expect(result).toEqual({ pending:2, level:3, xp:2, daily:45, hp:12, max:30, body:6, left:0 });
  await expect(page.locator(".xp-reward .forge-gold")).toContainText("持有 9 金币");
  for (const pending of [1,0]) {
    await page.locator("[data-act=lvSkip]").click();
    await expect.poll(()=>page.evaluate(()=>window.__NS.game.run!.pendingLv)).toBe(pending);
  }
  await expect(page.locator(".xp-reward")).toBeHidden();
  expect(await page.evaluate(()=>window.__NS.game.state)).toBe("play");
});
