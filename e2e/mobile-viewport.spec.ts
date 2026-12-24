import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

// 浏览器工具栏展开只改变 VisualViewport，布局视口和 window.innerHeight 保持不动。
async function toolbar(page: Page, hiddenPixels: number) {
  await page.evaluate(async (px) => {
    const viewport = window.visualViewport!;
    if (px) Object.defineProperty(viewport, "height", { configurable: true, value: innerHeight - px });
    else Reflect.deleteProperty(viewport, "height");
    viewport.dispatchEvent(new Event("resize"));
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  }, hiddenPixels);
}

async function reachable(page: Page, selectors: string[], bottom: number) {
  const rects = await page.evaluate((selectors) => selectors.map((selector) => {
    const el = document.querySelector(selector)!;
    const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    return { selector, x, y, right, bottom, width, height, usable: el.contains(hit) };
  }), selectors);
  for (const r of rects) {
    expect(r.width, r.selector).toBeGreaterThan(0);
    expect(r.height, r.selector).toBeGreaterThan(0);
    expect(r.x, r.selector).toBeGreaterThanOrEqual(0);
    expect(r.y, r.selector).toBeGreaterThanOrEqual(0);
    expect(r.right, r.selector).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    expect(r.bottom, r.selector).toBeLessThanOrEqual(bottom + 1);
    expect(r.usable, r.selector + " 中心不能被其他控件遮挡").toBe(true);
  }
}

async function battleViewport(page: Page, height: number, safeBottom: number) {
  const width = page.viewportSize()!.width;
  await expect.poll(() => page.evaluate(() => {
    const g = window.__NS.game;
    const canvas = g.app.canvas.getBoundingClientRect();
    return [g.viewW, g.viewH, Math.round(canvas.width), Math.round(canvas.height)];
  })).toEqual([width, height, width, height]);
  await reachable(page, ["#stick", "#boostBtn", "#coilBtn", "#skillQBtn", "#skillEBtn", "#ultBtn", ".segstrip"], height - safeBottom);
}

test("手机浏览器工具栏伸缩时，画布与触控区同步，菜单和补给站底部按钮可用", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium", "使用 Chromium 手机视口和安全区模拟");
  const { width, height } = page.viewportSize()!;
  const landscape = width > height;
  const safe = landscape ? 21 : 34;
  const bars = 72;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: safe } });
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isCombatReady());
  await toolbar(page, bars);
  const tapVisible = async (selector: string) => {
    await expect(page.locator(selector)).toBeEnabled();
    // 浏览器看到按钮并不代表已避开手势区。只滚动允许用户滚动的面板。
    await page.locator(selector).evaluate((el, limit) => {
      for (let panel = el.parentElement; panel; panel = panel.parentElement) {
        if (!["auto", "scroll"].includes(getComputedStyle(panel).overflowY)) continue;
        const box = el.getBoundingClientRect();
        if (box.bottom > limit) panel.scrollTop += Math.ceil(box.bottom - limit);
        else if (box.top < 0) panel.scrollTop += Math.floor(box.top);
      }
    }, height - bars - safe);
    await reachable(page, [selector], height - bars - safe);
    await page.locator(selector).tap();
  };
  await tapVisible('.menu-actions [data-act="settings"]');
  await page.locator('[data-act="settingsBack"]').tap();
  await tapVisible(".start-btn");
  await tapVisible(".wave-go");
  await expect(page.locator("#stick")).toBeVisible();
  await battleViewport(page, height - bars, safe);
  await toolbar(page, 0);
  await battleViewport(page, height, safe);
  if (landscape) {
    // 宽屏手机旋转后仍需保留摇杆和技能键。
    await page.setViewportSize({ width: 956, height: 440 });
    await battleViewport(page, 440, safe);
    // 旧版在小横屏上会同时应用竖屏网格与横屏按钮偏移。
    await page.setViewportSize({ width: 667, height: 375 });
    await battleViewport(page, 375, safe);
  }
  await toolbar(page, bars);
  const reduced = page.viewportSize()!.height - bars;
  await battleViewport(page, reduced, safe);
  await page.locator("#boostBtn").tap();
  await page.evaluate(() => window.__NS.skipToShop());
  await expect(page.locator(".shop-footer")).toBeVisible();
  await reachable(page, ['.shop-footer [data-act="nextWave"]', '.shop-footer [data-act="leaveShop"]'], reduced - safe);
  await page.locator('.shop-footer [data-act="leaveShop"]').tap();
  await expect(page.locator(".shop-panel")).toBeHidden();
});
