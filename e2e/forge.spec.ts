import { expect, test } from "@playwright/test";
import type { WeaponId } from "../src/config/weapons";
import type { Seg } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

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
  });
});

test("混池抽卡、重抽可全是武器、变种连升至十级和合体重置", async ({ page, isMobile }) => {
  const press = async (selector: string) => {
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 50);
    return isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  };
  await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    r.gold = 12;
    r.rerolls = 1;
    r.pendingLv = 2;
    r.segs.find(s => s.weaponId)!.weaponLv = 8;
    // 每张依次指定词条和稀有度。首轮抽到幸运、专属、全体伤害，免费重抽取剩余池的第一项。
    const rolls = [0.46, 0, 0.29, 0, 0.29, 0];
    g.runRng = () => rolls.shift() ?? 0;
    g.openLevelUp();
  });
  const cards = page.locator(".lv-card");
  await expect(cards).toHaveCount(3);
  const special = page.locator('.lv-card[data-key$=":special"]');
  await expect(special).toContainText("脉冲连发 1/2");
  await expect(special).toContainText("普通专属");
  await expect(page.locator('.lv-card[data-key="global:allDamage"]')).toContainText("火力联动");
  await expect(page.locator('.lv-card[data-key="utility:luck"]')).toContainText("幸运校准");
  const reroll = '[data-act="lvReroll"]';
  await press(reroll);
  await expect(page.locator(reroll)).toHaveText("重抽 · 6 金币");
  await expect(page.locator('.lv-card[data-key^="weapon:"]')).toHaveCount(3);
  expect(await cards.evaluateAll(nodes => new Set(nodes.map(n => n.getAttribute("data-key"))).size)).toBe(3);
  await page.evaluate(() => {
    const g = window.__NS.game;
    // 付费重抽与下一次升级分别给出史诗、传奇变种。
    const rolls = [0.32, 0.97, 0, 0, 0, 0, 0.32, 0.995];
    g.runRng = () => rolls.shift() ?? 0;
  });
  await press(reroll);
  await expect(page.locator(reroll)).toHaveText("重抽 · 9 金币");
  await expect(page.locator(reroll)).toBeDisabled();
  await expect(page.locator(".forge-gold")).toContainText("6 金币");
  const variant = '.lv-card[data-key$=":variant"]';
  await expect(page.locator(variant)).toContainText("史诗变种");
  await expect(page.locator(variant)).toContainText("跳弹回路");
  await expect(page.locator(variant)).toContainText("Lv8 → 9");
  await press(variant);
  await expect(page.locator(variant)).toContainText("Lv9 → 10");
  await expect(page.locator(variant)).toContainText("已满级 · 可用于合体");
  await expect(page.locator(variant)).toContainText("传奇变种");
  await press(variant);
  await expect(page.locator("#overlay")).toBeHidden();
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const main = r.segs.find(s => s.weaponId)!;
    const before = { level: main.weaponLv, variant: main.mods?.variant, pending: r.pendingLv };
    g.grantTestGun("tesla", 10);
    g.grantTestGun("shotgun", 10);
    g.confirmEvolve("stormgun");
    return {
      before, id: main.weaponId, level: main.weaponLv, clean: !main.mods,
      superOnly: g.rollLevelOpts(3).every(c => c.k !== "wup"),
    };
  });
  expect(result).toEqual({
    before: { level: 10, variant: 4, pending: 0 }, id: "stormgun", level: 1, clean: true, superOnly: true,
  });
});

test("十四种传奇变种实际改变弹道、命中或伤害区域", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const gun = r.segs.find(s => s.weaponId)! as Seg & { bladePose?: { x: number }[] };
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x: gun.x + 55, y: gun.y, armT: 0, r: 22, hp: 1e6, maxHp: 1e6 });
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const fire = (id: WeaponId) => {
      gun.weaponId = id;
      gun.mods = { damage: 0, rate: 0, range: 0, variant: 4 };
      g.bullets = [];
      g.zones = [];
      g.enemies = [target];
      const before = target.hp;
      if (id === "blade") g.tickBlades(gun, 1, 1);
      else if (!g.fireWeapon(gun, 1, syn)) throw new Error(id + " did not fire");
      if (id === "poison") g.updateBullets(.4);
      return { count: g.bullets.length, bullet: g.bullets[0], zones: g.zones, dmg: before - target.hp };
    };
    const pulse = fire("blaster").bullet;
    const other = { ...target, x: target.x, y: target.y + 100, id: ++r.uid };
    const last = { ...target, x: target.x + 100, y: target.y + 100, id: ++r.uid };
    g.enemies.push(other, last);
    for (let i = 0; i < 40; i++) g.updateBullets(1 / 60);
    const shotgun = fire("shotgun");
    const laser = fire("laser");
    const missile = fire("missile");
    const tesla = fire("tesla");
    const flamer = fire("flamer");
    for (let i=0;i<3;i++) { fire("frost"); g.updateBullets(0.1); }
    const chilled = [target.chill, target.freezeT];
    fire("frost");
    g.updateBullets(0.1);
    fire("blade");
    const mine = fire("mine");
    fire("sniper");
    g.updateBullets(0.06);
    const shards = g.bullets.filter(b => b.r === 3).length;
    return {
      pulseHits: pulse.hit.size, shotgun: [shotgun.count, shotgun.bullet.pierce], laser: laser.dmg,
      missile: missile.count, tesla: tesla.dmg, flamer: flamer.count, chilled, freeze: target.freezeT,
      blade: gun.bladePose?.length, mine: mine.zones.length, shards, boomerang: fire("boomerang").count,
      poison: fire("poison").zones.length, plasma: fire("plasma").count, shockwave: fire("shockwave").dmg,
    };
  });
  expect(result).toMatchObject({
    pulseHits: 3, shotgun: [6, 2], missile: 3, flamer: 6, chilled: [3,0], freeze: 1.4, blade: 5, mine: 3,
    shards: 4, boomerang: 3, poison: 3, plasma: 3,
  });
  expect(result.laser).toBeGreaterThan(70);
  expect(result.tesla).toBeGreaterThan(30);
  expect(result.shockwave).toBeGreaterThan(60);
});

test("开战不选卡，首波清场才免费强化，读档保留三选一且只领取一次", async ({ page, isMobile }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    g.waveGateUntil = 0;
    g.syncAssetBar();
  });
  await expect(page.locator(".opening-draft, .wave-intro .lv-card, .wave-reward")).toHaveCount(0);
  await page.locator(".wave-go").click();
  const start = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    r.openingDraft = 795;
    const level = r.segs.find(s => s.weaponId)!.weaponLv;
    const crates = g.pickups.filter(p => p.kind === "crate").length;
    g.enemies = [];
    g.spawnEnemy("grunt");
    g.updateWave(g.waveDur);
    return [level, crates, g.save.resume()!.run.segs.find(s => s.weaponId)!.weaponLv, g.phase];
  });
  expect(start).toEqual([1, 0, 1, "cleanup"]);
  await expect(page.locator(".wave-reward")).toHaveCount(0);
  const paused = await page.evaluate(() => {
    const g = window.__NS.game;
    g.killEnemy(g.enemies.find(e => !e.dead)!);
    g.updateWave(0.01);
    g.updateWave(30);
    return [g.save.resume()!.stage, g.state, g.flight.active];
  });
  expect(paused).toEqual(["waveReward", "ui", false]);
  const cards = page.locator(".wave-reward .lv-card");
  await expect(page.locator(".wave-reward")).toContainText("史诗及以上 10%");
  await expect(cards).toHaveCount(3);
  const options = await cards.allInnerTexts();
  await page.reload();
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
  await expect(page.locator(".start-btn")).toContainText("清场奖励");
  await page.locator(".start-btn").click();
  await expect(cards).toHaveCount(3);
  expect(await cards.allInnerTexts()).toEqual(options);
  const damage = page.locator('.wave-reward .lv-card[data-key^="weapon:"][data-key$=":damage"]');
  if (isMobile) await damage.tap();
  else await page.keyboard.press((await damage.getAttribute("data-hot"))!);
  await expect(cards).toHaveCount(0);
  const reward = await page.evaluate(() => {
    const g = window.__NS.game;
    g.dispatchAct("waveReward", "2");
    const saved = g.save.resume()!;
    const before = [g.state, g.phase, g.flight.active, g.run!.segs.find(s => s.weaponId)!.weaponLv,
      saved.stage, saved.run.segs.find(s => s.weaponId)!.weaponLv, saved.run.pendingLv];
    g.startRun(saved);
    return before;
  });
  expect(reward).toEqual(["ui", "rest", false, 2, "shop", 2, 0]);
  await expect(page.locator(".shop-panel")).toBeVisible();
  await expect(cards).toHaveCount(0);
});

test("已在旧版领取开场改装的远征不会重复领取首波奖励", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const checkpoint = g.save.resume()!;
    delete checkpoint.run.openingDraft;
    checkpoint.run.segs.find(s => s.weaponId)!.weaponLv = 2;
    g.startRun(checkpoint);
    g.startWave();
    g.enemies = [];
    g.updateWave(g.waveDur);
    g.updateWave(5);
    return [g.state, g.phase, g.save.resume()!.stage, g.run!.segs.find(s => s.weaponId)!.weaponLv];
  });
  expect(result).toEqual(["ui", "rest", "shop", 2]);
  await expect(page.locator(".wave-reward")).toHaveCount(0);
});

test("自动指定武器，满十级可拒绝或拼装，连升不会吃掉下一次选择", async ({ page }) => {
  for (const assemble of [false, true]) {
    await page.evaluate(() => {
      const g = window.__NS.game;
      g.startRun();
      g.startWave();
      const main = g.run!.segs.find(s => s.weaponId)!;
      main.weaponLv = 10;
      main.twin = true;
      g.grantTestGun("tesla", 10);
      g.grantTestGun("shotgun", 9);
      g.run!.pendingLv = 2;
      g.runRng = () => 0;
      g.openLevelUp();
    });
    await expect(page.locator("[data-act=lvTarget]")).toHaveCount(0);
    const cards = page.locator(".lv-card");
    const shotgun = page.locator('.lv-card[data-key^="weapon:"][data-key$=":damage"]');
    await expect(shotgun).toContainText("霰弹炮");
    await page.waitForFunction(() => performance.now() - window.__NS.game.actionGate.lastAt > 50);
    await shotgun.click();
    await expect(page.getByRole("dialog")).toContainText("合体为超级武器");
    const background = async () => page.evaluate(() => {
      const g = window.__NS.game;
      g.autoPauseForBackground();
      g.assembly.step(10);
      g.keepPausedAfterShow();
      return [g.assembly.active, g.run!.segs.find(s => s.weaponId === "shotgun")?.weaponLv, g.run!.pendingLv];
    });
    expect(await background()).toEqual([true, 10, 2]);
    if (assemble) {
      await page.locator('[data-fuse="stormgun"]').click();
      await expect(page.locator(".assembling canvas")).toBeInViewport();
      expect(await background()).toEqual([true, 10, 2]);
      await page.getByRole("button", { name: /跳过动画/ }).click();
    } else await page.getByRole("button", { name: "暂不合体" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(cards).toHaveCount(3);
    await expect(page.locator('.lv-card[data-key^="weapon:"]')).toHaveCount(0);
    const result = await page.evaluate(() => {
      const r = window.__NS.game.run!;
      return [r.pendingLv, ...r.segs.filter(s => s.weaponId).map(s => [s.weaponId, s.weaponLv, !!s.twin])];
    });
    expect(result).toEqual(assemble ? [1, ["stormgun", 1, false]] :
      [1, ["blaster", 10, true], ["tesla", 10, false], ["shotgun", 10, false]]);
  }
});
