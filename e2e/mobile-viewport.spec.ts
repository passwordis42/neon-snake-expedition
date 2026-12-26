import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

test.beforeEach(learnedControls);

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
  await reachable(page, ["#stick", "#aimStick", "#coilBtn", "#tailBtn", "#autoAttackBtn", ".segstrip"], height - safeBottom);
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
  await tapVisible('.menu-panel [data-act="settings"]');
  await page.locator('[data-act="settingsBack"]').tap();
  await tapVisible(".start-btn");
  await tapVisible(".wave-go");
  await expect(page.locator("#stick")).toBeVisible();
  await battleViewport(page, height - bars, safe);
  await toolbar(page, 0);
  await battleViewport(page, height, safe);
  if (landscape) {
    // 宽屏手机旋转后仍需保留双摇杆。
    await page.setViewportSize({ width: 956, height: 440 });
    await battleViewport(page, 440, safe);
    // 旧版在小横屏上会同时应用竖屏网格与横屏按钮偏移。
    await page.setViewportSize({ width: 667, height: 375 });
    await battleViewport(page, 375, safe);
  }
  await toolbar(page, bars);
  const reduced = page.viewportSize()!.height - bars;
  await battleViewport(page, reduced, safe);
  await expect(page.locator("#skillArc, #boostBtn")).toHaveCount(0);
  await page.locator("#stick").tap();
  await page.evaluate(() => window.__NS.skipToShop());
  await expect(page.locator(".shop-footer")).toBeVisible();
  await reachable(page, ['.shop-footer [data-act="nextWave"]', '.shop-footer [data-act="leaveShop"]'], reduced - safe);
  await page.locator('.shop-footer [data-act="leaveShop"]').tap();
  await expect(page.locator(".shop-panel")).toBeHidden();
});

test("小地图展开、连击放大和长同协提示同时显示时横屏顶栏不重叠", async ({page}, info) => {
  test.skip(info.project.name !== "mobile-landscape", "验证横屏的紧凑顶栏");
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.run!.combo = 125;
    g.comboGoldPulse = 0.45;
    g.minimapOpen = true;
    g.showBanner("同协 · 电弧脉冲 · 脉冲弹带电，命中后跳向附近另一名敌人");
    g.renderHud();
  });
  // 直接定格在放大峰值，避免测试结果取决于截到动画的哪一帧。
  await page.addStyleTag({content: ".combo-hud.gold-pulse { animation: none; transform: scale(1.12); }"});
  for (const [width,height] of [[844,390],[740,360],[667,290],[568,320]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>(resolve => requestAnimationFrame(()=> requestAnimationFrame(()=>resolve())));
    });
    const gaps = await page.evaluate(() => {
      const rect = (s:string) => document.querySelector(s)!.getBoundingClientRect();
      const mid = rect(".hud-tc"), combo = rect(".combo-hud.gold-pulse");
      return [mid.left - rect(".hud-tl").right, combo.left - mid.right, rect("#minimap").left - combo.right];
    });
    expect(Math.min(...gaps), width+"px 横屏间隔 "+gaps.join(", ")).toBeGreaterThan(0);
  }
});
