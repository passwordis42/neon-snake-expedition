import { expect, test, type Page } from "@playwright/test";
import { closeGroup, openGroup } from "./menu-helpers";

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await expect(page.locator(".start-btn .asset-bar")).toBeHidden();
});

async function checkHome(page: Page) {
  const menu = page.locator(".menu-panel");
  await expect(menu.locator(".bay-loadout")).toBeHidden();
  await expect(menu.locator("button:visible")).toHaveCount(13);
  const shortcuts = menu.locator(".bay-shortcuts > button:visible");
  await expect(shortcuts).toHaveText(["机库整备", "远征模式", "个人战绩", /^档案馆\s*\d*$/]);
  await expect(shortcuts.nth(3)).toHaveAttribute("data-act", "archive");
  await expect(shortcuts.nth(2).locator(".line-dot,.line-count")).toHaveCount(0);
  await expect(menu.locator(".save-actions button:visible")).toHaveCount(1);
  await expect(menu.locator(".start-btn")).toBeVisible();
  await expect.poll(() => menu.evaluate(el => {
    const clipped = [...el.querySelectorAll("button")].filter(button => {
      const r = button.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !button.contains(hit) || Math.min(r.width, r.height) < 43.9 ||
        r.top < 0 || r.left < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1;
    });
    return [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight, ...clipped.map(b => b.outerHTML)];
  })).toEqual([0, 0]);
}

test("手机首屏选角、技能、分组与出击无需滚动，桌面沿用快捷入口", async ({page,isMobile}) => {
  if (!isMobile) {
    await expect(page.locator(".bay-shortcuts")).toBeHidden();
    await expect(page.locator(".menu-panel .bay-nav")).toBeVisible();
    await expect(page.locator(".menu-panel .bay-nav > button:visible").nth(3)).toHaveAttribute("data-act", "archive");
    await expect(page.locator("#protocolBar")).toBeVisible();
    await expect(page.locator(".spec-line").first()).toBeVisible();
    const loadout = page.locator(".bay-loadout");
    await expect(loadout).toBeVisible();
    await expect(loadout).toContainText("脉冲枪");
    await page.evaluate(() => window.__NS.game.save.data.unlockedWeapons.push("frost"));
    await page.locator('.snake-card[data-arg="frost"]').click();
    await expect(loadout).toContainText("冰霜射线");
    return;
  }
  await checkHome(page);
  await page.evaluate(() => {
    const game = window.__NS.game;
    Object.assign(game.save.data.stats, {wins:3, bestWave:20, runs:130});
    game.save.data.souls = 12888;
    game.showMenu();
  });
  await page.locator('[data-arg="ember"]').tap();
  await expect(page.locator(".unlock-note")).toBeVisible();
  await expect(page.locator(".start-btn")).toBeDisabled();
  await checkHome(page);
  await openGroup(page,"skills");
  await expect(page.locator(".bay-sheet h2")).toHaveText("熔核霸王");
  await expect(page.locator(".bay-sheet .spec-line")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.locator(".bay-sheet")).toHaveCount(0);
  await expect(page.locator(".snake-card.sel")).toHaveAttribute("data-arg","ember");
  await openGroup(page,"mode");
  await expect(page.locator(".endless-btn")).toBeDisabled();
  await closeGroup(page);
  await page.locator('[data-arg="neon"]').tap();
  await expect(page.locator(".start-btn")).toBeEnabled();
  await checkHome(page);
});

test("机库页签原位切换，竖屏下拉后所有入口按顺序归位", async ({page,isMobile}) => {
  test.skip(!isMobile);
  const controls = page.locator(".menu-panel button[data-act]");
  const actions = () => controls.evaluateAll(nodes => nodes.map(el => [el.dataset.act, el.dataset.arg]));
  const before = await actions();
  await openGroup(page,"lab");
  const sheet = page.locator("dialog.bay-sheet[open]");
  const original = await sheet.elementHandle();
  for (const group of ["record", "mode", "lab"]) {
    await sheet.locator(`[data-section="${group}"]`).tap();
    await expect(sheet).toHaveAttribute("data-group", group);
    await expect(sheet.locator("[aria-pressed=true][data-section]")).toHaveAttribute("data-section",group);
    expect(await sheet.evaluate((el, first) => el === first, original)).toBe(true);
  }
  await expect(sheet.locator(".bay-nav button")).toHaveCount(4);
  await page.setViewportSize({width:390, height:844});
  const grip = sheet.locator(".bay-grip");
  await grip.hover();
  const rect = (await grip.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2 + 96, {steps:6});
  await page.mouse.up();
  await expect(page.locator(".bay-sheet")).toHaveCount(0);
  expect(await actions()).toEqual(before);
  await checkHome(page);
});

test("跨分组和转屏保留协议，点击空白关闭，数字键不会误开局", async ({page,isMobile}) => {
  test.skip(!isMobile);
  await page.evaluate(() => {
    window.__NS.game.save.data.stats.runs = 1;
    window.__NS.game.showMenu();
  });
  await openGroup(page,"lab");
  await expect(page.locator(".bay-sheet .bay-nav button")).toHaveCount(4);
  await page.keyboard.press("Digit1");
  await expect(page.locator(".wave-intro")).toHaveCount(0);
  await openGroup(page,"mode");
  await page.locator('.protocol-cap[data-arg="rush"]').tap();
  await expect(page.locator("#protocolBrief")).toContainText("撞击伤");
  await page.touchscreen.tap(5,5);
  await expect(page.locator(".bay-sheet")).toHaveCount(0);
  await openGroup(page,"record");
  await expect(page.locator('.bay-sheet [data-section="record"]')).toHaveText("个人战绩");
  await expect(page.locator(".bay-sheet [data-act=archive]")).toHaveCount(0);
  await expect(page.locator(".bay-sheet [data-act=achs]")).toBeVisible();
  await expect(page.locator(".bay-sheet [data-act=codex]")).toBeVisible();
  await expect(page.locator(".bay-sheet [data-act=newGame]")).toBeVisible();
  const { width,height } = page.viewportSize()!;
  await page.setViewportSize({width:height,height:width});
  await closeGroup(page);
  await checkHome(page);
  await openGroup(page,"mode");
  await expect(page.locator(".protocol-cap.sel")).toHaveAttribute("data-arg","rush");
  await closeGroup(page);
  await expect(page.locator("#protocolBar")).toHaveCount(1);
  await page.locator(".start-btn").tap();
  await expect(page.locator(".wave-intro")).toBeVisible();
});
