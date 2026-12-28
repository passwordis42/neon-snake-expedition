import { expect, test, type Locator, type Page } from "@playwright/test";
import { openGroup } from "./menu-helpers";

test.beforeEach(async ({ page }, info) => {
  if (info.project.name === "mobile-compact") await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
});

async function press(button: Locator) {
  if (test.info().project.use.isMobile) await button.tap();
  else await button.click();
}

// 先检查点击中心，避免 Playwright 点击时自动滚动，掩盖导航已被遮挡的问题。
async function checkNavigation(page: Page) {
  const panel = page.locator(".bay-page");
  await expect(panel.locator(".evo-sticky header .evo-back")).toHaveCount(1);
  await expect(panel.locator(".lab-tabs button").first()).toBeVisible();
  await expect.poll(() => panel.evaluate(el => {
    const issues: string[] = [];
    for (const area of [document.documentElement, el.closest("#overlay")!, el]) {
      if (area.scrollWidth > area.clientWidth + 1) issues.push(area.id || area.className || "document");
    }
    for (const button of el.querySelectorAll<HTMLElement>(".lab-tabs button, .evo-back")) {
      const r = button.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !button.contains(hit))
        issues.push(button.textContent || "button");
    }
    return issues;
  })).toEqual([]);
  expect(await page.evaluate(() => {
    const game = window.__NS.game;
    return [game.state, game.run === null, game.save.data.stats.runs];
  })).toEqual(["menu", true, 0]);
}

async function checkAfterScroll(page: Page) {
  await page.locator(".bay-page").evaluate(el => { el.scrollTop = el.scrollHeight; });
  await checkNavigation(page);
  if (test.info().project.use.isMobile) {
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: height, height: width });
    await checkNavigation(page);
  }
}

async function returnToMenu(page: Page) {
  await press(page.locator(".bay-page .evo-back"));
  await expect(page.locator(".menu-panel .start-btn")).toBeVisible();
  await expect(page.locator(".bay-page, dialog.bay-sheet[open]")).toHaveCount(0);
}

for (const { name, group, tabs } of [
  { name: "个人档案", group: "record", tabs: [["codex", ".codex-panel"], ["achs", ".ach-panel"]] },
  { name: "远征模式", group: "mode", tabs: [["heatModal", ".heat-modal"], ["daily", ".daily-panel"]] },
] as const) {
  test(`机库二级页 · ${name}切换复用顶栏，转屏后能直接返回且不开局`, async ({ page }) => {
    await openGroup(page, group);
    await press(page.locator(`.menu-panel [data-act="${tabs[0][0]}"]`));
    const header = page.locator(".bay-page .evo-sticky");
    const firstHeader = await header.elementHandle();
    for (const [i, [act, selector]] of [...tabs, tabs[0]].entries()) {
      const tab = header.locator(`.lab-tabs button[data-act="${act}"]`);
      if (i > 0) await press(tab);
      await expect(page.locator(selector)).toBeVisible();
      await expect(tab).toBeVisible();
      expect(await header.evaluate((el, first) => el === first, firstHeader)).toBe(true);
      await checkAfterScroll(page);
    }
    await returnToMenu(page);
  });
}

test("机库二级页 · 设置分区定位后可转屏并返回首页", async ({ page }) => {
  await press(page.locator('.menu-panel [data-act="settings"]'));
  const panel = page.locator(".settings-panel");
  await expect(panel).toBeVisible();
  await checkNavigation(page);
  await press(panel.locator(".lab-tabs button").last());
  if (await panel.evaluate(el => el.scrollHeight > el.clientHeight + 1)) {
    await expect.poll(() => panel.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  }
  await checkAfterScroll(page);
  await returnToMenu(page);
});

test("机库二级页 · 热度与每日难度独立，限定机甲立绘有效", async ({ page }) => {
  await page.evaluate(() => { window.__NS.game.save.data.heatMax = 1; });
  await openGroup(page, "mode");
  await press(page.locator(".menu-panel .heat-capsule"));
  await expect(page.locator('.heat-chip[data-arg="2"]')).toBeDisabled();
  await press(page.locator('.heat-chip[data-arg="1"]'));
  await expect(page.locator(".heat-head")).toContainText("Heat 1");
  await press(page.locator(".lab-tabs [data-act=daily]"));
  const hero = page.locator(".daily-hero");
  await expect(hero).toBeVisible();
  await hero.evaluate(async el => {
    const url = getComputedStyle(el).backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
    if (!url) throw Error("每日挑战缺少机体立绘");
    const image = new Image();
    image.src = url;
    await image.decode();
  });
  await expect(page.locator(".daily-rule")).toContainText("Heat 0");
  await press(page.locator(".lab-tabs [data-act=heatModal]"));
  await expect(page.locator('.heat-chip[data-arg="1"]')).toHaveAttribute("aria-pressed", "true");
  await returnToMenu(page);
  await openGroup(page, "mode");
  await expect(page.locator(".menu-panel .heat-capsule")).toContainText("Heat 1");
});

test("机库二级页 · 领取勋章后更新余额，图鉴可转到武器研发", async ({ page }) => {
  const balance = await page.evaluate(() => {
    const data = window.__NS.game.save.data;
    Object.assign(data.achievements.first_win, { unlocked:true, progress:1, claimed:false });
    return data.souls;
  });
  await openGroup(page, "record");
  await press(page.locator(".menu-panel [data-act=achs]"));
  await press(page.locator('.ach-filters [data-arg="done"]'));
  await expect(page.locator(".ach-row")).toHaveCount(1);
  await press(page.locator("[data-act=claimAchs]"));
  await expect(page.locator(".lab-funds b")).toHaveText(String(balance + 80));
  await expect(page.locator("[data-act=claimAchs]")).toBeDisabled();
  await press(page.locator(".lab-tabs [data-act=codex]"));
  await press(page.locator('.codex-panel [data-act=labTab][data-arg=weapons]'));
  await expect(page.locator('.lab-panel[data-tab=weapons] .weapon-lab')).toBeVisible();
  await expect(page.locator(".bay-page")).toHaveCount(0);
  await press(page.locator(".lab-panel .evo-back"));
  await expect(page.locator(".menu-panel")).toBeVisible();
});
