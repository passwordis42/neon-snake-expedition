import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
  });
});

test("蛇身从一节长到六节，重组、脱落、成长和续玩按比例调整生命，扩容跨局生效", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const snapshot = () => [r.segs.length - 1, r.segs[0].maxHp, r.segs[0].hp];
    const start = snapshot();
    const cap = g.bodySlots();
    g.collect({kind:"gem",x:0,y:0,v:3});
    const small=snapshot();
    g.collect({kind:"gem",x:0,y:0,v:1});
    const grown=snapshot();
    r.score=90;g.tryGrow();
    const over = g.addNormal();
    r.segs[0].hp /= 2;
    g.breakSeg(r.segs.at(-1)!);
    const broken = snapshot();
    r.score = 50;
    g.tryGrow();
    const restored = snapshot();
    g.applyFusion(true);
    const fused = snapshot();
    g.snapshotShop();
    g.addNormal();
    g.undoShop();
    const saved = g.save.resume()!.run;
    g.save.data.souls = 30;
    g.showMeta();
    g.dispatchAct("buyMeta", "slots");
    g.startRun();
    return { start, cap, small, grown, over, broken, restored, fused, saved: [saved.segs.length - 1, saved.segs[0].maxHp, saved.segs[0].hp],
      newRun: [g.bodySlots(), g.run!.segs.length - 1, g.run!.segs[0].maxHp, g.armorySlots()] };
  });
  expect(result).toEqual({
    start: [1,95,95], cap:6, small:[1,95,95], grown:[2,100,100], over: false, broken: [5,115,57.5], restored:[6,120,60],
    fused: [4,110,55], saved: [4,110,55], newRun: [7,1,95,3],
  });
});

test("三节实合一节，只占一个主位。凑齐同款材料后，禁止重复合体且不吞原件", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.save.data.meta.armory = 1;
    r.segs[1].weaponLv = 10;
    g.grantTestGun("shotgun", 10);
    g.grantTestGun("tesla", 10);
    g.confirmEvolve("stormgun");
    const fused = [r.segs.length - 1, g.armoryUsed(), r.segs[0].maxHp, r.segs[1].weaponId];
    for (const id of ["blaster", "shotgun", "tesla"] as const) g.grantTestGun(id, 10);
    const before = r.segs.map(s => s.id);
    g.confirmEvolve("stormgun");
    return { fused, before, after: r.segs.map(s => s.id), guns: r.segs.map(s => s.weaponId),
      ready: r.triads.find(p => p.ev.to === "stormgun")?.ready, canMount: g.canMountBody() };
  });
  expect(result.fused).toEqual([1, 1, 95, "stormgun"]);
  expect(result.after).toEqual(result.before);
  expect(result.guns).toEqual([null, "stormgun", "blaster", "shotgun", "tesla"]);
  expect(result.ready).toBe(false);
  expect(result.canMount).toBe(false);
});

test("主武器仍有空位但蛇身已装满时给出原因，不收金币也不覆盖辅助装备", async ({ page }) => {
  const before = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    r.wave = 1;
    r.gold = 100;
    g.grantTestGun("shotgun", 1);
    g.addNormal();g.addNormal();
    Object.assign(r.segs[3], { kind: "support", support: "medic" });
    Object.assign(r.segs[4], { kind: "support", support: "relay" });
    window.__NS.skipToShop();
    r.shopOffers=[{kind:"weapon",id:"tesla"}];
    g.renderShop();
    return r.segs.map(s => s.weaponId || s.support || "");
  });
  await expect(page.locator(".shop-head")).toContainText("主武器位 2/3");
  await expect(page.locator(".shop-head")).toContainText("蛇节占用 4/4");
  await page.locator('[data-act="buyW"][data-arg="tesla"]').click();
  await expect(page.getByRole("dialog")).toContainText("蛇节已装满");
  expect(await page.evaluate(() => {
    const r = window.__NS.game.run!;
    return [r.gold, r.segs.map(s => s.weaponId || s.support || "")];
  })).toEqual([100, before]);
});

test("满编祭坛不消耗加节奖励，满级护甲不再抽取，战报保留累计分数", async ({page})=>{
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.collect({kind:"gem", x:0, y:0, v:6});
    const report = g.buildBattleReport();
    while(g.addNormal()) {}
    r.perks.armor = 5;
    const sample = () => {
      for (let i=0; i<64; i++) {
        const seq = [0, i/64];
        g.runRng = () => seq.shift() ?? 0;
        g.useAltar();
      }
      return [r.segs.length-1, r.perks.slot || 0, r.perks.armor];
    };
    const full = sample();
    g.breakSeg(r.segs.at(-1)!);
    return { report, full, repaired: sample() };
  });
  expect(result.report).toContain("得分 6");
  expect(result.full).toEqual([6,0,5]);
  expect(result.repaired).toEqual([6,1,5]);
});
