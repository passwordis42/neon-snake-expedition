import { expect, test } from "@playwright/test";
import { EVOS, WEAPONS } from "../src/config/weapons";
import { MILESTONES } from "../src/gameplay/arsenal";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.__NS?.game.engineReady);
  await page.evaluate(ids => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    // 全配方的战斗回归使用已完成全部武器研发的存档。
    Object.assign(g.save.data.stats, { bestWave: 20, wins: 1, kills: 1200 });
    g.save.data.unlockedWeapons = ids;
    g.save.data.achievements.flawless_wave.unlocked = true;
    g.save.data.achievements.armor_break.unlocked = true;
    g.save.data.meta.armory = 10;
    g.save.data.meta.slots = 1;
    g.startRun();
    g.startWave();
  }, MILESTONES.map(m => m.id));
});

test("解锁全部基础武器后图鉴展示十二套配方与前后效果", async ({ page }) => {
  await page.evaluate(() => window.__NS.game.togglePause());
  await page.locator('.pause-panel [data-act="codex"]').click();
  await page.locator('[data-act="codexTab"][data-arg="triads"]').click();
  await expect(page.locator(".codex-card")).toHaveCount(EVOS.length);
  for (const ev of EVOS) {
    const card = page.locator(`.codex-card:has([data-weapon="${ev.to}"])`);
    await expect(card).toContainText(ev.effect);
    await expect(card).toContainText(WEAPONS[ev.to].desc);
    await expect(card.locator(".triad-parts span")).toHaveCount(3);
  }
});

test("同协提示可点击，双配方可选，合体仅消耗所选三件，返回战场可辨识", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    for (const id of ["tesla", "shotgun", "laser", "frost"] as const) g.grantTestGun(id, 1);
    g.renderHud();
  });
  await expect(page.locator(".hud-evo")).toContainText("同协");
  await page.locator(".hud-evo").click();
  await expect(page.locator(".pause-panel")).toContainText("电弧脉冲");
  await expect(page.locator('[data-act="fuseEvo"]')).toHaveCount(0);
  await page.evaluate(() => {
    const g = window.__NS.game;
    for (const s of g.run!.segs) if (s.weaponId) { s.weaponLv = 10; s.mods = { damage: 40, rate: 30, range: 25, variant: 4 }; }
    g.checkEvolve();
    g.renderPause();
  });
  await expect(page.locator('[data-act="fuseEvo"]')).toHaveCount(2);
  await page.locator('[data-act="fuseEvo"][data-arg="zero"]').click();
  await expect(page.locator(".assembly-impact")).toBeVisible();
  await page.locator('[data-fuse="zero"]').click();
  await page.evaluate(() => window.__NS.game.assembly.skip());
  await expect(page.locator('[data-act="fuseEvo"]')).toHaveCount(0);
  expect(await page.evaluate(() => {
    const segs = window.__NS.game.run!.segs;
    const superGun = segs.find(s => s.weaponId === "zero")!;
    return [superGun.weaponLv, !!superGun.mods, segs.find(s=>s.weaponId==="blaster")?.mods?.variant];
  })).toEqual([1, false, 4]);
  await expect(page.locator(".pause-panel")).toContainText("超级武器 · 绝对零度");
  await page.locator(".pause-weapons .chip-badge").filter({ hasText: "绝对零度" }).locator(".inspect-btn").click();
  await expect(page.locator("#inspectLayer")).toContainText("三道冰晶光束");
  await expect(page.locator("#inspectLayer")).toContainText("激光炮 + 冰霜射线 + 特斯拉线圈");
  await page.locator("#inspectLayer .inspect-close").click();
  await page.locator('[data-act="resume"]').click();
  await expect(page.locator(".hud-evo")).toContainText("绝对零度");
  await expect(page.locator(".segchip.ultimate")).toContainText("超级");
  await expect(page.locator("#fusionBanner")).toContainText("绝对零度");
  expect(await page.evaluate(() => window.__NS.game.run!.segs.map((s) => s.weaponId).filter(Boolean).sort())).toEqual(["blaster", "shotgun", "zero"]);
});

test("九级材料不能合体，出售后取消同协，补给站合体后不能撤销取回材料", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.run!.wave = 1;
    g.run!.gold = 1000;
    g.grantTestGun("shotgun", 9);
    g.grantTestGun("tesla", 1);
    window.__NS.skipToShop();
  });
  await page.locator('[data-act="openFusion"]').click();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    for (const s of g.run!.segs) if (s.weaponId && s.weaponId !== "shotgun") s.weaponLv = 10;
    g.checkEvolve();
    g.confirmEvolve("stormgun");
    return g.run!.segs.some(s => s.weaponId === "stormgun");
  })).toBe(false);
  await expect(page.locator('[data-recipe="stormgun"]')).toContainText("同协 · 电弧脉冲");
  await page.evaluate(() => {
    const g = window.__NS.game;
    for (const s of g.run!.segs) if (s.weaponId) s.weaponLv = 10;
    g.checkEvolve();
    g.renderShop();
  });
  await expect(page.locator('[data-act="fuseEvo"]')).toHaveCount(1);
  await page.locator('[data-act="closeBench"]').click();
  await page.locator('[data-act="openBench"]').click();
  await page.locator('.station-slot:has([data-weapon="tesla"])').click();
  await page.locator('[data-act="sell"]').click();
  await page.locator('[data-act="closeBench"]').click();
  await page.locator('[data-act="openFusion"]').click();
  await expect(page.locator('[data-act="fuseEvo"]')).toHaveCount(0);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.snapshotShop();
    g.grantTestGun("tesla", 10);
    g.renderShop();
  });
  await page.locator('[data-act="fuseEvo"]').click();
  await expect(page.locator(".assembly-impact")).toBeVisible();
  await page.locator('[data-fuse="stormgun"]').click();
  await page.evaluate(() => window.__NS.game.assembly.skip());
  await expect(page.locator(".shop-body")).toContainText("超级武器 · 风暴加特林");
  await expect(page.locator('[data-act="undoShop"]')).toBeDisabled();
  await expect(page.locator(".shop-head")).toContainText("武器位 1/");
  expect(await page.evaluate(() => window.__NS.game.save.data.evos.stormgun)).toBe(true);
});

test("十二组同协和超级武器均有独立战斗效果", async ({ page }) => {
  for (const ev of EVOS) {
    const result = await page.evaluate((ev) => {
      const g = window.__NS.game;
      const r = g.run!;
      r.segs = r.segs.slice(0, 1);
      r.pendingBranches = [];
      r.dmgByWeapon = {};
      g.checkEvolve();
      for (const id of [ev.c, ev.b, ev.a]) g.grantTestGun(id, 1);
      g.syncBody();
      g.terrain.walls = [];
      g.terrain.barrels = [];
      g.terrain.pools = [];
      g.hazards = [];
      const s = r.segs.find((s) => s.weaponId === ev.a)!;
      function shoot() {
        g.enemies = [];
        g.bullets = [];
        g.zones = [];
        const enemy = g.spawnEnemy("grunt")!;
        const distance = ev.to === "thousand" ? 195 : ev.to === "valkyrie" ? 23 : 90;
        Object.assign(enemy, { x: s.x + distance, y: s.y, hp: 100000, maxHp: 100000, r: 24, armT: 0 });
        const other = g.spawnEnemy("grunt")!;
        Object.assign(other, { x: s.x + distance, y: s.y + 120, hp: 100000, maxHp: 100000, armT: 0 });
        g.fireWeapon(s, r.segs.indexOf(s), { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 });
        const bullets = g.bullets.map((b) => ({ homing: !!b.homing, boomer: !!b.boomer, orb: !!b.orb, slow: b.slow, arc: b.arc, burn: b.burn }));
        for (let i = 0; i < (ev.to === "thousand" ? 32 : ev.to === "acidrain" || ev.to === "arcrail" ? 40 : 18); i++) g.updateBullets(1 / 60);
        const zones = g.zones.map((z) => z.kind);
        const hit = enemy.maxHp - enemy.hp;
        const jump = other.maxHp - other.hp;
        if (enemy.infection) g.killEnemy(enemy);
        for (let i = 0; i < 24; i++) g.updateBullets(1 / 60);
        return { bullets, hit, jump, zones, burnSrc: enemy.burnSrc, freeze: enemy.freezeT, layers: enemy.chill, poison: enemy.infection?.src, cloud: g.zones.some((z) => z.kind === "plague"),
          returning: g.bullets.some((b) => b.ret), after: g.zones.filter((z) => z.kind === "cluster").length };
      }
      if (ev.to === "cluster") s.branch3 = "missile_burn";
      const basic = shoot();
      for (const seg of r.segs) if (seg.weaponId) seg.weaponLv = 10;
      g.checkEvolve();
      g.confirmEvolve(ev.to);
      const upgraded = shoot();
      return { basic, upgraded, id: s.weaponId, slots: g.armoryUsed(), damage: r.dmgByWeapon[ev.to] };
    }, ev);
    const { basic: a, upgraded: b } = result;
    expect(result.id).toBe(ev.to);
    expect(result.slots).toBe(1);
    expect(result.damage, WEAPONS[ev.to].name).toBeGreaterThan(0);
    expect(b.hit, ev.to).toBeGreaterThan(a.hit);
    switch (ev.to) {
      case "stormgun":
        expect(a.jump).toBeGreaterThan(0);
        expect(b.bullets.filter((v) => v.arc === 2)).toHaveLength(2);
        expect(b.jump).toBeGreaterThan(0);
        break;
      case "dragon":
        expect(a.bullets.every((v) => v.burn === 2)).toBe(true);
        expect(a.burnSrc).toBe("shotgun");
        expect(b.zones).toContain("dragon");
        break;
      case "zero":
        expect([a.layers, a.freeze]).toEqual([1, 0]);
        expect([b.layers, b.freeze]).toEqual([2, 0]);
        break;
      case "cluster":
        expect(a.bullets.filter((v) => v.homing)).toHaveLength(2);
        expect(a.burnSrc).toBe("missile");
        expect(b.zones).toHaveLength(5);
        expect(b.after).toBe(0);
        break;
      case "thousand":
        expect(a.bullets.filter((v) => v.boomer && v.slow)).toHaveLength(2);
        expect(b.bullets.filter((v) => v.boomer)).toHaveLength(6);
        expect(b.returning).toBe(true);
        break;
      case "starbreaker":
        expect(a.bullets.some((v) => v.orb)).toBe(true);
        expect(b.bullets).toHaveLength(0);
        expect(b.jump).toBeGreaterThan(0);
        break;
      case "valkyrie":
        expect(a.hit).toBeGreaterThan(0);
        expect(b.bullets).toHaveLength(0);
        break;
      case "carrier":
        expect(a.bullets.map(v => v.arc)).toEqual([1, 1]);
        expect(a.jump).toBeGreaterThan(0);
        expect(b.bullets).toHaveLength(2);
        expect(b.zones).toContain("carrier");
        expect(b.jump).toBeGreaterThan(0);
        break;
      case "sunwheel":
        expect(a.bullets).toHaveLength(3);
        expect(b.bullets).toHaveLength(2);
        expect(b.burnSrc).toBe("sunwheel");
        break;
      case "arcrail":
        expect(a.bullets[0].arc).toBe(2);
        expect(a.jump).toBeGreaterThan(0);
        expect(b.bullets).toHaveLength(0);
        expect(b.jump).toBeGreaterThan(0);
        break;
      case "acidrain":
        expect(a.hit).toBeGreaterThanOrEqual(18);
        expect(a.zones).toContain("poison");
        expect(b.zones).toEqual(["acidrain","acidrain","acidrain"]);
        expect(b.jump).toBeGreaterThan(0);
        break;
      case "plague":
        expect(a.poison).toBe("shockwave");
        expect(a.cloud).toBe(false);
        expect(b.cloud).toBe(true);
        break;
    }
  }
});

test("补给蓝图按已解锁材料筛选，切换配方或检视不会消耗武器", async ({page,isMobile})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.wave=1;
    window.__NS.skipToShop();
    g.onAct("openFusion","");
  });
  await expect(page.locator(".fusion-choice")).toHaveCount(EVOS.length);
  await page.locator('label[for="recipe-carrier"]').click();
  const plan=page.locator('[data-recipe="carrier"]');
  await expect(plan).toBeVisible();
  await expect(plan.locator(".fusion-part.absent")).toHaveCount(3);
  await expect(plan.locator(".fusion-result")).toContainText("天穹母舰");
  if(isMobile) await plan.locator(".fusion-result").tap();
  else await plan.locator(".fusion-result").hover();
  await expect(page.locator("#inspectLayer")).toContainText("天穹母舰");
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.hideInspect();
    g.run!.arsenal=["blaster","shotgun","tesla"];
    g.renderShop();
  });
  await expect(page.locator(".fusion-plan")).toHaveCount(1);
  await expect(page.locator(".fusion-rack")).not.toContainText("天穹母舰");
  await expect(page.locator(".fusion-part.owned")).toHaveCount(1);
  await expect(page.locator(".fusion-part.absent")).toHaveCount(2);
  await expect(page.locator(".fusion-part.owned")).toContainText("脉冲枪");
});

test("追踪仅限一套公开配方，付费首刷加权，切换不改变当前货架与余额", async ({page,isMobile}) => {
  const press = (selector: string) => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  if (isMobile) await page.setViewportSize({width:320,height:568});
  const getState = () => page.evaluate(() => {
    const g = window.__NS.game, r=g.run!;
    return { tracked: r.trackedRecipe, saved: g.save.resume()?.run.trackedRecipe, hand: r.shopOffers, gold: r.gold, count:r.shopRerollN };
  });
  await page.evaluate(() => {
    const g=window.__NS.game, r=g.run!;
    r.wave=1;
    r.gold=32;
    g.addNormal();
    window.__NS.skipToShop();
    r.shopFreeRefresh=1;
    r.shopOffers=[{kind:"weapon",id:"blaster",grade:0,stat:"damage"},{kind:"weapon",id:"shotgun"},{kind:"weapon",id:"tesla"}];
    g.renderShop();
  });
  const initial=await getState();
  await press("[data-act=openFusion]");
  const plan = "#plan-stormgun [data-act=trackRecipe]";
  await expect(page.locator("#plan-stormgun .track-rule")).toContainText("缺件权重 ×2");
  await expect(page.locator("#plan-zero .track-rule")).toContainText("缺件权重 ×2");
  await press('label[for="recipe-stormgun"]');
  await press(plan);
  await expect(page.locator(plan)).toHaveAttribute("aria-pressed","true");
  await press('label[for="recipe-zero"]');
  await press("#plan-zero [data-act=trackRecipe]");
  await expect(page.locator('[data-act=trackRecipe][aria-pressed=true]')).toHaveCount(1);
  expect((await getState()).tracked).toBe("zero");
  await press('label[for="recipe-stormgun"]');
  await press(plan);
  await press("[data-act=closeBench]");
  expect(await getState()).toEqual({...initial, tracked:"stormgun", saved:"stormgun"});
  const refresh = page.locator("[data-act=rerollShop]");
  const upgrade = page.locator(".shop-offer[data-arg=blaster] .upgrade-gun");
  const install = page.locator(".shop-offer[data-arg=blaster] .buy-btn");
  await expect(upgrade).toContainText("1节");
  await expect(install).toContainText("第 2 节");
  await expect(page.locator(".shop-offer[data-arg=shotgun] .tracked-part")).toBeVisible();
  await expect(page.locator(".shop-offer[data-arg=tesla] .buy-btn")).toBeInViewport({ratio:.99});
  await expect(refresh).toContainText("免费刷新");
  await expect(refresh).not.toContainText("追踪 ×2");
  await press("[data-act=rerollShop]");
  await expect(refresh).toContainText("追踪 ×2");
  await expect(refresh).toContainText("余 27 金 · 买枪差 4 金");
  await press("[data-act=rerollShop]");
  await expect(refresh).not.toContainText("追踪 ×2");
  expect(await getState()).toMatchObject({gold:27,count:1,tracked:"stormgun",saved:"stormgun"});
});

test("确认合体展示实际结果，暂不合体保留三节，确认后不多给空节", async ({page,isMobile}) => {
  if (isMobile) await page.setViewportSize({width:320,height:568});
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.save.data.meta.armory = 0;
    g.run!.segs[1].weaponLv = 10;
    g.grantTestGun("shotgun",10);
    g.grantTestGun("tesla",10);
    window.__NS.skipToShop();
  });
  await page.locator("[data-act=openFusion]").click();
  const fuse = page.locator("[data-act=fuseEvo]");
  await fuse.click();
  const modal = page.locator(".assembly");
  await expect(modal).toContainText("3 → 1 节");
  await expect(modal).toContainText("50 → 30");
  await expect(modal).toContainText("30 → 10");
  await expect(modal).toContainText("合体后可立即加装 0 把");
  expect(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await modal.locator("button.alt").click();
  expect(await page.evaluate(()=>window.__NS.game.run!.segs.length)).toBe(4);
  await fuse.click();
  await page.locator("[data-fuse=stormgun]").click();
  await page.locator(".assembling button").click();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.run!.segs.length-1, g.run!.segs[0].maxHp,g.armoryUsed(),g.canMountBody()];
  })).toEqual([1,30,1,false]);
});
