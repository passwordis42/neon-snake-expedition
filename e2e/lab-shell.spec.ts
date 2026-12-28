import { expect, test, type Locator } from "@playwright/test";
import { openGroup } from "./menu-helpers";

// 在 Playwright 点击前检查命中位置，防止自动滚动掩盖页签被挤出屏幕的问题。
async function checkNavigation(panel: Locator) {
  await expect.poll(() => panel.evaluate(el => {
    const problems: string[] = [];
    for (const area of [document.documentElement, el.closest("#overlay")!, el]) {
      if (area.scrollWidth > area.clientWidth + 1) problems.push(area.id || area.className || "document");
    }
    for (const button of el.querySelectorAll<HTMLElement>(".lab-tabs button, .evo-back")) {
      const r = button.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || !button.contains(hit))
        problems.push(button.dataset.arg || "back");
    }
    return problems;
  })).toEqual([]);
}

test("机库整备四页切换余额，滚动与转屏后页签和返回仍可用", async ({page, isMobile}) => {
  if (isMobile) await page.setViewportSize({width:320, height:568});
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const balances = {souls:873, weaponPoints:26};
  await page.evaluate(values => {
    const game = window.__NS.game;
    Object.assign(game.save.data, values);
    game.showMenu();
  }, balances);
  const press = (button: Locator) => isMobile ? button.tap() : button.click();
  await openGroup(page, "lab");
  await press(page.locator('.menu-panel [data-act="meta"]'));
  const panel = page.locator(".lab-panel");
  const tabs = panel.locator('.lab-tabs [data-act="labTab"]');
  const back = panel.locator(".evo-back");
  const firstHeader = await panel.locator(".evo-sticky").elementHandle();
  for (const id of ["tree", "weapons", "tails", "chips"]) {
    if (id !== "tree") await press(tabs.and(page.locator(`[data-arg="${id}"]`)));
    await expect(panel).toHaveAttribute("data-tab", id);
    await expect(tabs).toHaveCount(4);
    expect(await panel.locator(".evo-sticky").evaluate((el, first) => el === first, firstHeader)).toBe(true);
    await expect(panel.locator('.lab-tabs [aria-pressed="true"]')).toHaveAttribute("data-arg", id);
    await expect(back).toHaveCount(1);
    const funds = panel.locator(".lab-funds");
    await expect(funds).toBeInViewport();
    await expect(funds).toContainText(id === "weapons" ? "武器点" : "蛇魂");
    await expect(funds).toContainText(String(id === "weapons" ? balances.weaponPoints : balances.souls));
    await panel.evaluate(el => { el.scrollTop = el.scrollHeight; });
    if (id === "tree") expect(await panel.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await checkNavigation(panel);
    if (isMobile) {
      const {width, height} = page.viewportSize()!;
      await page.setViewportSize({width:height, height:width});
      await checkNavigation(panel);
    }
  }
  await press(back);
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".menu-panel .start-btn")).toBeVisible();
  expect(await page.evaluate(() => {
    const {souls, weaponPoints} = window.__NS.game.save.data;
    return {souls, weaponPoints};
  })).toEqual(balances);
});

test("减少动态效果时整备切页即时完成，重复点击保留预览，技巧按设备展开",async ({page,isMobile}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await openGroup(page,"lab");
  await page.locator('.menu-panel [data-act="labTab"][data-arg=weapons]').click();
  const panel = page.locator(".lab-panel");
  const tips = panel.locator(".lab-notes");
  await expect(tips).toHaveJSProperty("open", !isMobile);
  await tips.locator("summary").click();
  await panel.locator('.wl-grid [data-arg="shotgun"]').click();
  await panel.locator('.lab-tabs [data-arg="weapons"]').click();
  await expect(tips).toHaveJSProperty("open", isMobile);
  await expect(panel.locator(".wl-preview button")).toHaveAttribute("data-arg","shotgun");
  await panel.locator('.lab-tabs [data-arg="chips"]').click();
  await expect(panel.locator(".chip-kit")).toBeVisible();
  expect(await panel.locator(".lab-body").evaluate(el => el.getAnimations().length)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".menu-panel")).toBeVisible();
});
