import { openGroup } from "./menu-helpers";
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
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
});

test("新档只展示五种武器和一套可达成配方，换蛇、试用、伪造抽卡和旧箱子均无法越过进度", async ({ page }) => {
  await openGroup(page, "lab");
  await expect(page.locator('.menu-panel [data-act="labTab"][data-arg="weapons"]')).toContainText("武器研发");
  await openGroup(page, "record");
  await expect(page.locator(".menu-panel .arsenal-count")).toHaveText("5/20 + 1/12");
  await page.locator('.menu-panel [data-act="codex"]').click();
  await expect(page.locator(".codex-panel .arsenal-notice")).toContainText("击败第 1 章首领");
  await page.locator(".arsenal-goals summary").click();
  await expect(page.locator(".arsenal-goals")).toContainText("累计击杀");
  await expect(page.locator(".arsenal-goals")).toContainText("破甲专家");
  await expect(page.locator(".codex-card [data-weapon]")).toHaveCount(5);
  await expect(page.locator(".codex-panel")).not.toContainText("冰霜射线");
  await page.locator('[data-act="codexTab"][data-arg="triads"]').click();
  await expect(page.locator(".codex-card")).toHaveCount(1);
  await expect(page.locator(".codex-panel")).toContainText("风暴加特林");
  await expect(page.locator(".codex-panel")).not.toContainText("绝对零度");
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.chars.frost = true;
    g.save.data.char = "frost";
    g.startRun();
    g.startWave();
    const r = g.run!;
    const start = r.segs.flatMap((s) => s.weaponId || []);
    r.wave = 1;
    r.gold = 500;
    Object.assign(g.save.data.stats, { bestWave: 4, kills: 1300 });
    g.save.data.achievements.flawless_wave.unlocked = true;
    r.shopOffers = [{kind:"weapon",id:"frost"}, {kind:"weapon",id:"laser"}];
    g.addNormal();g.addNormal();
    g.giveWeapon("blade", 1);
    g.dispatchAct("buyW", "laser");
    const legacyBox = { x: 0, y: 0, kind: "crate" as const, weaponId: "frost", v: 1 };
    g.collect(legacyBox);
    window.__NS.skipToShop();
    let seed=925;
    g.shopRng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
    const seen=new Set<string>();
    for (let i = 0; i < 12; i++) {
      g.ensureShopOffers(true);
      for (const c of r.shopOffers) if (c.kind==="weapon") seen.add(c.id);
    }
    const validOffers = [...r.shopOffers];
    r.shopOffers = [{kind:"weapon",id:"frost"}, {kind:"weapon",id:"laser"}, {kind:"weapon",id:"flamer"}];
    for (const c of r.shopOffers) g.dispatchAct("buyW", c.id);
    r.shopOffers = validOffers;
    g.dispatchAct("trialStart", "frost");
    g.showInspect("weapon", "laser");
    return {
      start, gold: r.gold, xp: r.xp, details: g.inspectHtml,
      offers: [...seen].sort(), weapons: r.segs.flatMap((s) => s.weaponId || []),
    };
  });
  expect(result.start).toEqual(["blaster"]);
  expect(result.gold).toBe(500);
  expect(result.xp).toBe(0);
  expect(result.details).toBe("");
  expect(result.offers).toEqual(["blaster", "boomerang", "mine", "shotgun", "tesla"]);
  expect(result.weapons).toHaveLength(2);
  expect(result.weapons).toContain("blaster");
  expect(result.weapons.every(id => result.offers.includes(id))).toBe(true);
  await expect(page.locator(".shop-panel")).not.toContainText("冰霜射线");
  await expect(page.locator(".shop-panel")).not.toContainText("激光炮");
});

test("首章无伤且击杀达标，首领仅给一点；货架、断点和下一局均不自动解锁", async ({ page }) => {
  const roster = await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.kills = 249;
    g.startRun();
    g.startWave();
    const waves = [];
    for(let wave=0; wave<5; wave++) {
      if (wave===4) {
        // 走真实首领击杀路径。仅调 endWave(true) 不能模拟发点。
        if (!g.enemies.some(e=>e.boss)) g.startWave();
        g.skipBossCutin();
        g.killEnemy(g.enemies.find(e=>e.boss)!);
      }
      g.enemies = [];
      g.phase = "cleanup";
      g.run!.waveHurt = false;
      g.endWave(wave === 4);
      g.dispatchAct("waveReward", "0");
      g.flight.skip();
      waves.push(g.unlockedWeapons());
    }
    g.run!.gold = 999;
    window.__NS.skipToShop();
    return waves;
  });
  for (const pool of roster) expect(pool).toEqual(["blaster","shotgun","tesla","mine","boomerang"]);
  await expect(page.locator('.shop-offer[data-arg="frost"]')).toHaveCount(0);
  const checkpoint = await page.evaluate(() => {
    const g = window.__NS.game;
    const point = g.save.resume()!;
    g.startRun(point);
    g.giveWeapon("frost", 1);
    return [g.unlockedWeapons(), g.run!.segs.map(s=>s.weaponId),g.run!.shopOffers.map(c=>c.id)];
  });
  checkpoint.forEach(items=>expect(items).not.toContain("frost"));
  await page.evaluate(() => window.__NS.game.runEnd(false));
  await expect(page.locator(".settle-panel")).toContainText("武器点");
  await page.locator('.settle-panel [data-act="labTab"][data-arg="weapons"]').click();
  await expect(page.locator(".wl-preview")).toContainText("冰霜射线");
  await expect(page.locator(".wl-grid [data-arg=kestrel]")).toBeVisible();
  await expect(page.locator("[data-act=researchWeapon]")).toBeEnabled();
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady);
  const persisted = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    return { wave:g.run!.wave, best:g.save.data.stats.bestWave, kills:g.save.data.stats.kills,
      points:g.save.data.weaponPoints, unlocked:g.unlockedWeapons() };
  });
  expect(persisted).toEqual({wave:0, best:5, kills:250, points:1, unlocked:roster[4]});
});

test("旧存档曾合成的武器仍受图鉴规则约束，陨石伤害不能提前展示配方名称", async ({page}) => {
  const report = await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.evos.dragon = true;
    g.startRun();
    g.run!.dmgByWeapon.dragon = 300;
    return g.settleAnalyticsHtml();
  });
  expect(report).not.toContain("龙息炮");
  expect(report).toContain("技能与机关");
});

test("旧断点仅三款主炮时，每站首排三至五卡不缺货、不重牌，满装可强化", async({page})=>{
  const bad=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    const r=g.run!;
    r.arsenal=["blaster","shotgun","tesla"];
    g.save.data.stats.bestWave=0;
    let seed=921;
    g.shopRng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
    for (const n of [3,4,5]) {
      r.supplySize=n;
      for(let i=0;i<250;i++) {
        r.shopWave=-1;
        g.ensureShopOffers();
        const goods=r.shopOffers;
        const seen=new Set<string>();
        if(goods.length!==n || !goods.some(c=>c.kind==="weapon" && c.id==="blaster" && c.grade===0)) return goods;
        for(const c of goods) {
          if(c.kind!=="weapon" || !r.arsenal?.includes(c.id)) return goods;
          const key=c.id+"/"+c.grade;
          if(seen.has(key)) return goods;
          seen.add(key);
        }
      }
    }
    return null;
  });
  expect(bad).toBeNull();
});
