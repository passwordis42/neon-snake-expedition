import { openGroup, closeGroup } from "./menu-helpers";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { SNAKES, SNAKE_IDS } from "../src/config/snakes";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

async function ready(page: Page) {
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await ready(page);
});

test("五种机体可逐一预览，锁定时不能用原机体出击，选回已拥有机体才可开始", async ({page}, info) => {
  const cards = page.locator(".snake-card");
  await expect(cards).toHaveCount(SNAKE_IDS.length);
  const saved = () => page.evaluate(() => localStorage.getItem("neonSnakeArmed_v3"));
  const before = await saved();
  for (const id of SNAKE_IDS) {
    const card = page.locator(`.snake-card[data-arg="${id}"]`);
    if (id !== "neon") {
      if (info.project.use.hasTouch) await card.tap();
      else await card.click();
    }
    await expect(page.locator(".hangar-stage")).toHaveAttribute("data-snake", id);
    await expect(page.locator(".snake-card.sel")).toHaveAttribute("data-arg", id);
    await expect(page.locator('.snake-card[aria-pressed="true"]')).toHaveAttribute("data-arg", id);
    await expect(page.locator(".snake-card.equipped")).toHaveAttribute("data-arg", "neon");
    const hero = page.locator(".hangar-stage img.menu-hero");
    await expect(hero).toBeVisible();
    await expect.poll(() => hero.evaluate((el: HTMLImageElement) =>
      el.complete && el.naturalWidth > 0 ? el.currentSrc : "")).toContain(`cutins/${id}.webp`);
    await expect(page.locator("#snakeSummary")).toContainText(SNAKES[id].name);
    if (id !== "neon") {
      await expect(page.locator(".start-btn")).toBeDisabled();
      await expect(page.locator(".start-btn")).toContainText("机体未解锁");
      await expect(page.locator("#snakeSummary .unlock-note")).toBeVisible();
      await expect(page.locator('[data-act="unlockSnake"]')).toHaveCount(0);
    }
  }
  if (!info.project.use.hasTouch) {
    await cards.last().press("ArrowRight");
    await expect(cards.first()).toBeFocused();
    await expect(page.locator(".hangar-stage")).toHaveAttribute("data-snake","neon");
    await cards.first().press("ArrowLeft");
    await expect(cards.last()).toBeFocused();
  }
  expect(await saved()).toEqual(before);
  await expect(page.locator(".launch-pilot")).toContainText("已装配 · 霓虹零号机");
  const start=page.locator(".start-btn");
  await start.scrollIntoViewIfNeeded();
  const box=(await start.boundingBox())!;
  const x=box.x+box.width/2,y=box.y+box.height/2;
  if (info.project.use.hasTouch) await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  await page.keyboard.press("Digit1");
  await page.evaluate(()=>window.__NS.game.dispatchAct("start",""));
  await expect(page.locator(".wave-intro")).toHaveCount(0);
  await expect(page.locator(".menu-panel")).toBeVisible();
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.run,g.save.resume(),g.save.data.stats.runs];
  })).toEqual([null,null,0]);
  expect(await saved()).toEqual(before);
  if (info.project.use.hasTouch) await cards.first().tap();
  else await cards.first().click();
  await expect(start).toBeEnabled();
  await expect(start).toContainText("开始主线");
  await start.click();
  expect(await page.evaluate(() => window.__NS.game.run?.char)).toBe("neon");
  await expect(page.locator(".hangar-fx")).toHaveCount(0);
});

test("预览未解锁机体时，普通和无尽入口、键盘及排队操作均不启动远征",async({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.stats.wins=1;
    g.showMenu();
  });
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.queuedAct={act:"start",arg:""};
  });
  await page.locator('.snake-card[data-arg="frost"]').click();
  expect(await page.evaluate(()=>window.__NS.game.queuedAct)).toBeNull();
  await expect(page.locator(".start-btn")).toBeDisabled();
  await openGroup(page, "mode");
  await expect(page.locator(".endless-btn")).toBeDisabled();
  await closeGroup(page);
  await page.keyboard.press("Digit1");
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    g.onAct("start","");
    g.onAct("endlessHome","");
    return [g.state,g.run,g.save.resume(false),g.save.resume(true),g.save.data.stats.runs];
  })).toEqual(["menu",null,null,null,0]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".snake-card.sel")).toHaveAttribute("data-arg","neon");
  await openGroup(page, "mode");
  await expect(page.locator(".endless-btn")).toBeEnabled();
  await closeGroup(page);
  await expect(page.locator(".start-btn")).toBeEnabled();
  await page.keyboard.press("Digit1");
  await expect(page.locator(".wave-intro")).toBeVisible();
});

test("续局标明断点机体，切换装配不替换局内角色", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    g.run!.wave = 2;
    g.save.checkpoint({stage:"wave", run:g.run!});
    g.save.data.chars.ember = true;
    g.save.persist();
    g.showMenu();
  });
  await page.locator('.snake-card[data-arg="midas"]').click();
  await expect(page.locator(".start-btn")).toBeDisabled();
  await page.keyboard.press("Digit1");
  await expect(page.locator(".menu-panel")).toBeVisible();
  await page.locator('.snake-card[data-arg="ember"]').click();
  await expect(page.locator(".start-btn")).toContainText("继续主线");
  await expect(page.locator(".start-btn")).toContainText("霓虹零号机 · 波次 1-3");
  await expect(page.locator(".launch-pilot")).toContainText("下局使用");
  await page.locator(".start-btn").click();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.run?.char, g.run?.wave, g.save.data.char];
  })).toEqual(["neon", 2, "ember"]);
});

test("桌面和竖屏的选角、出击和设置按钮首屏可点", async ({page}, info) => {
  test.skip(!["desktop", "mobile-portrait"].includes(info.project.name));
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  const controls = page.locator('.menu-panel :is(.snake-card, .start-btn, [data-act="settings"])');
  await expect(controls).toHaveCount(7);
  // 视觉上位于屏幕内也可能被动画层挡住，直接核对浏览器命中结果。
  await expect.poll(() => controls.evaluateAll(nodes => nodes.filter(el => {
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return !hit || !el.contains(hit) || box.left < -1 || box.top < -1 ||
      box.right > innerWidth + 1 || box.bottom > innerHeight + 1;
  }).map(el => el.className))).toEqual([]);
});

test("机库横屏缩放到接近方形时，原画覆盖顶边和右边，光效跟随原画", async ({page}, info) => {
  test.skip(!["desktop", "mobile-portrait"].includes(info.project.name));
  await page.locator(".menu-hero").evaluate((img: HTMLImageElement) => img.decode());
  await page.locator(".hangar-camera").evaluate(async el => {
    await Promise.all(el.getAnimations().map(animation => animation.finished));
  });
  const sizes = info.project.use.hasTouch
    ? [[844, 390], [1024, 768], [854, 847], [667, 375]]
    : [[1280, 720], [961, 950], [960, 950], [854, 847], [684, 560], [960, 640], [1280, 720]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({width, height});
    await expect.poll(() => page.locator(".hangar-scene").evaluate(scene => {
      const bounds = scene.getBoundingClientRect();
      const art = scene.querySelector(".menu-hero")!.getBoundingClientRect();
      const fx = scene.querySelector(".hangar-fx")!.getBoundingClientRect();
      return {
        topGap: Math.max(0, Math.round(art.top - bounds.top)),
        rightGap: Math.max(0, Math.round(bounds.right - art.right)),
        proportional: Math.abs(art.width - art.height * 16 / 9) < 1,
        aligned: art.x === fx.x && art.y === fx.y && art.width === fx.width && art.height === fx.height,
      };
    }), {message: `机库 ${width} × ${height}`}).toEqual({topGap:0, rightGap:0, proportional:true, aligned:true});
  }
});

// 缩小采样，避免在轮询过程中反复传回整屏图像。
async function effectFrame(page: Page) {
  return page.locator(".hangar-fx").evaluate((fx: HTMLCanvasElement) => {
    const sample = document.createElement("canvas");
    sample.width = 64;
    sample.height = 36;
    sample.getContext("2d")!.drawImage(fx, 0, 0, sample.width, sample.height);
    return sample.toDataURL();
  });
}

test("机库特效持续渲染，开启减少动态效果后静止且仍可换机", async ({page}, info) => {
  test.skip(!["desktop", "mobile-portrait"].includes(info.project.name));
  await expect(page.locator(".hangar-fx")).toBeVisible();
  const initial = await effectFrame(page);
  await expect.poll(async () => (await effectFrame(page)) !== initial).toBe(true);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.reload();
  await ready(page);
  await page.locator('.snake-card[data-arg="frost"]').click();
  await expect(page.locator("#snakeSummary")).toContainText(SNAKES.frost.name);
  await expect(page.locator(".hangar-stage")).toHaveAttribute("data-snake", "frost");
  const still = await effectFrame(page);
  await page.waitForTimeout(350);
  expect((await effectFrame(page)) === still).toBe(true);
});

test("拾取即保存，解锁背包后跨局携带，扩容只在机库生效", async ({page}) => {
  const profile = await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    g.startWave();
    const r = g.run!;
    const {x,y} = r.segs[0];
    r.level = 99;
    g.pickups = [
      {x,y,kind:"relic",v:1,chip:{id:"blast_core",grade:3,boss:true}},
      {x,y,kind:"relic",v:1,chip:{id:"cryo_core",grade:2,boss:false}},
    ];
    g.updatePickups(0.01);
    const saved = JSON.parse(localStorage.getItem("neonSnakeArmed_v3")!);
    r.wavesCleared = 5;
    r.bosses = 1;
    g.runEnd(false);
    g.runEnd(false); // 同一局不能重复结算
    return [saved.chipVault, r.chips, r.bagUnlocked, "scrap" in g.save.data, g.armorySlots()];
  });
  expect(profile).toEqual([{blast_core:3,cryo_core:2},[],false,false,3]);
  await page.reload();
  await ready(page);
  await openGroup(page, "lab");
  await page.locator('.menu-panel [data-arg="chips"]').click();
  const gun = page.locator('.chip-item[data-inspect-c="blast_core"]');
  await gun.click();
  await expect(page.locator("#inspectLayer")).toContainText("伤害 +48%");
  await expect(page.locator('[data-act="equipChip"]')).toBeDisabled();
  await page.locator('[data-act="inspectClose"]').click();
  await expect(page.locator(".chip-port.locked")).toHaveCount(6);
  await page.locator('[data-act="buyMeta"][data-arg="bag"]').click();
  await expect(page.locator(".chip-port.locked")).toHaveCount(5);
  await gun.click();
  await page.locator('[data-act="equipChip"][data-arg="blast_core"]').click();
  await expect(page.locator(".chip-port[data-arg=blast_core]")).toContainText("传奇");
  // 增加测试资源后通过实际菜单扩容。
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.souls = 1000;
    g.showMeta("chips");
  });
  const expand = page.locator('[data-act="buyMeta"][data-arg="sockets"]');
  for (let i=0; i<5; i++) await expand.click();
  await expect(expand).toBeDisabled();
  await expect(page.locator(".chip-port.locked")).toHaveCount(0);
  await page.locator('.chip-item[data-inspect-c="cryo_core"]').click();
  await page.locator('[data-act="equipChip"][data-arg="cryo_core"]').click();
  await page.reload();
  await ready(page);
  await page.locator('.menu-panel [data-act="start"]').click();
  const next = await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.run?.chips, g.run?.chipBag, g.run?.socketUpgrades, g.save.data.souls];
  });
  expect(next).toEqual([["blast_core","cryo_core"],{blast_core:3,cryo_core:2},5,250]);
});

test("进化树保留成长与芯片入口，角色须先合成专属超级武器", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.souls = 1000;
    g.save.data.stats.bestWave = 1;
    g.showMenu();
  });
  const ember = page.locator('.snake-card[data-arg="ember"]');
  await ember.click();
  await expect(page.locator("#snakeSummary .unlock-note")).toContainText("龙息炮");
  const unlock = page.locator('#snakeSummary [data-act="unlockSnake"]');
  await expect(unlock).toHaveCount(0);
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(1000);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.evos.dragon = true;
    g.save.data.souls = 149;
    g.showMenu();
  });
  await ember.click();
  await expect(unlock).toHaveCount(0);
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(149);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.souls = 1000;
    g.showMenu();
  });
  await ember.click();
  await ember.click();
  await expect(unlock).toBeEnabled();
  await expect(page.locator(".start-btn")).toBeDisabled();
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(1000);
  await unlock.click();
  await expect(page.locator(".start-btn")).toBeEnabled();
  await expect(ember).toHaveClass(/equipped/);
  await expect(unlock).toHaveCount(0);
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(850);
  await page.locator('.snake-card[data-arg="neon"]').click();
  await expect(page.locator(".snake-card.equipped")).toHaveAttribute("data-arg", "neon");
  await ember.click();
  await expect(ember).toHaveClass(/equipped/);
  await openGroup(page, "lab");
  await page.locator('.menu-panel [data-act="meta"]').click();
  for (const id of ["armory","luck"]) await page.locator(`[data-act="buyMeta"][data-arg="${id}"]`).click();
  await expect(page.locator('[data-act="labTab"]')).toHaveCount(4);
  await expect(page.locator('.lab-tabs [data-act="labTab"][data-arg="weapons"]')).toHaveText("武器研发");
  await expect(page.locator(".lab-panel")).not.toContainText("辅助工坊");
  await page.reload();
  await ready(page);
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const d = g.save.data;
    return [d.char, d.souls, g.armorySlots(), g.save.meta("luck")];
  });
  expect(result).toEqual(["ember",850 - 105 - 26,4,1]);
});

test("旧远征断点的高品芯片迁到本地，继续主线沿用机库新装配", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.startRun();
    const r = g.run!;
    delete r.bagUnlocked;
    delete r.socketUpgrades;
    r.chipBag = {cryo_core:3, blast_core:2};
    r.chips = ["blast_core"];
    g.save.data.souls = 12;
    g.save.data.chipsOwned = {cryo_core:true, blast_core:true, edge_core:true};
    g.save.persist();
    g.save.checkpoint({stage:"wave",run:r});
  });
  await page.reload();
  await ready(page);
  await openGroup(page, "lab");
  await page.locator('.menu-panel [data-arg="chips"]').click();
  await expect(page.locator('.chip-grid [data-inspect-c="cryo_core"]')).toContainText("传奇");
  await page.locator('[data-act="buyMeta"][data-arg="bag"]').click();
  await page.locator('.chip-item[data-inspect-c="cryo_core"]').click();
  await page.locator('[data-act="equipChip"][data-arg="cryo_core"]').click();
  await page.locator(".lab-panel .evo-back").click();
  await page.locator('.menu-panel [data-act="start"]').click();
  const restored = await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.run?.chipBag, g.run?.chips, g.save.data.stats.runs];
  });
  expect(restored).toEqual([{cryo_core:3, blast_core:2, edge_core:0},["cryo_core"],1]);
});
