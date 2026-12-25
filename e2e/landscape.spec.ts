import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { unlockFromMenu } from "./developer-session";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

const wide = { width: 844, height: 390 };
const tall = { width: 390, height: 844 };
const guide = ".landscape-guide";
const back = guide + " .alt";
const auto = guide + " .landscape-auto";

// Chromium 的手机模拟不改变宿主窗口方向。模拟系统权限和窗口旋转，保留真实触摸和计时逻辑。
type Phone = typeof window & { calls: string[]; finish?: () => void; turn(): Promise<void> };
async function open(page: Page, mode: "none" | "rotate" | "denied" | "pending" = "none") {
  await page.exposeFunction("turn", () => page.setViewportSize(wide));
  await page.addInitScript(mode => {
    const device = window as Phone;
    device.calls = [];
    let full: Element | null = null;
    const fullscreen = (element: Element | null) => {
      full = element;
      device.calls.push(element ? "fullscreen" : "exit");
      document.dispatchEvent(new Event("fullscreenchange"));
    };
    Object.defineProperties(document, {
      fullscreenEnabled: { value: true },
      fullscreenElement: { get: () => full },
      exitFullscreen: { value: async () => fullscreen(null) },
    });
    Element.prototype.requestFullscreen = async function() { fullscreen(this); };
    Object.defineProperties(screen.orientation, {
      lock: { value: mode === "none" ? undefined : async (target: string) => {
        device.calls.push(target);
        if (mode === "denied") throw new Error("permission denied");
        if (mode === "pending") return new Promise<void>(resolve => device.finish = resolve);
        await device.turn();
      } },
      unlock: { value: () => device.calls.push("unlock") },
    });
  }, mode);
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isCombatReady());
}

async function play(page: Page) {
  await page.locator(".start-btn").tap();
  await page.locator(".wave-go").tap();
}

function calls(page: Page) {
  return page.evaluate(() => (window as Phone).calls);
}

test.beforeEach(({}, info) => test.skip(info.project.name !== "mobile-portrait"));
test.beforeEach(learnedControls);

test("手动横握可继续，转回竖屏冻结战斗并清掉双杆、加速和瞄准", async ({ page }) => {
  await open(page);
  await page.locator('.menu-actions [data-act="settings"]').tap();
  await page.locator('[data-act="settingsBack"]').tap();
  await play(page);
  await expect(page.locator(guide)).toBeVisible();
  await expect(page.locator(auto)).toBeHidden();
  await expect(page.locator("#touch")).toBeHidden();
  await page.keyboard.press("Escape");
  expect(await calls(page)).toEqual([]);
  expect(await page.evaluate(() => window.__NS.game.waveT)).toBe(0);
  await page.setViewportSize(wide);
  await expect(page.locator(guide)).toHaveCount(0);
  await expect(page.locator("#stick")).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const left = { id: 1, x: 185, y: 194 }, right = { id: 2, x: 652, y: 194 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [left, right] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
    { ...left, x: 255 }, { ...right, y: 124 },
  ] });
  const input = () => page.evaluate(() => {
    const g = window.__NS.game;
    return [g.acceptsCombatInput(), g.input.stickActive, g.input.dashing, g.manualAim() !== null];
  });
  expect(await input()).toEqual([true, true, true, true]);
  await page.setViewportSize(tall);
  await expect(page.locator(guide)).toBeVisible();
  await expect(page.locator("#touch")).toBeHidden();
  expect(await input()).toEqual([false, false, false, false]);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  const frozen = await page.evaluate(() => {
    const g = window.__NS.game;
    const start = g.waveT;
    for (let i = 0; i < 6; i++) {
      g.last = performance.now() - 100;
      g.frame();
    }
    return [start, g.waveT];
  });
  expect(frozen[0]).toBeGreaterThan(0);
  expect(frozen[1]).toBe(frozen[0]);
  await page.setViewportSize(wide);
  await page.waitForFunction(t => window.__NS.game.waveT > t, frozen[0]);
  expect(await input()).toEqual([true, false, false, false]);
  await page.setViewportSize(tall);
  await page.locator(back).tap();
  await expect(page.locator(".menu-panel")).toBeVisible();
  await expect(page.locator(guide)).toHaveCount(0);
});

test("触摸出击后自动全屏并锁横向，退回后解除；已经横屏则不打扰", async ({ page }) => {
  await open(page, "rotate");
  await play(page);
  await page.waitForFunction(() => window.__NS.game.waveT > 0);
  await expect(page.locator(guide)).toHaveCount(0);
  expect(await calls(page)).toEqual(["fullscreen", "landscape"]);
  await page.evaluate(() => window.__NS.game.showMenu());
  expect(await calls(page)).toEqual(["fullscreen", "landscape", "unlock", "exit"]);
  await play(page);
  await page.waitForFunction(() => window.__NS.game.waveT > 0);
  expect(await calls(page)).toHaveLength(4);
});

test("触屏平板 768×1024 转横屏 1024×768 后保留移动和射击摇杆", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await open(page);
  await play(page);
  await expect(page.locator(guide)).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator(guide)).toHaveCount(0);
  await expect(page.locator("#stick")).toBeInViewport();
  await expect(page.locator("#aimStick")).toBeInViewport();
  await expect(page.locator("#stick")).toBeVisible();
  await expect(page.locator("#aimStick")).toBeVisible();
});

test("拒绝自动旋转时给出手动提示，可重试和返回", async ({ page }) => {
  await open(page, "denied");
  await play(page);
  await expect(page.locator(auto)).toHaveText("重试自动横屏");
  await page.locator(auto).tap();
  expect(await calls(page)).toEqual(["fullscreen", "landscape", "landscape"]);
  await page.locator(back).tap();
  await expect(page.locator(".menu-panel")).toBeVisible();
  expect(await calls(page)).toContain("exit");
});

test("方向请求延迟时仍可退出，不让迟到的授权锁住机库", async ({ page }) => {
  await open(page, "pending");
  await play(page);
  await expect(page.locator(auto)).toBeDisabled();
  await page.locator(back).tap();
  await page.evaluate(() => (window as Phone).finish!());
  await expect(page.locator(".menu-panel")).toBeVisible();
  expect(await calls(page)).toEqual(["fullscreen", "landscape", "exit", "unlock"]);
});

test("地图转场的原生弹窗不会盖住横握提示或偷走转场时间", async ({ page }) => {
  await page.setViewportSize(wide);
  await open(page);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.updateWave(g.waveDur);
    g.dispatchAct("waveReward", "0");
    g.chooseRoute("repair_zone");
    g.dispatchAct("nextWave", "");
  });
  await expect(page.locator(".map-flight")).toBeVisible();
  await page.setViewportSize(tall);
  await expect(page.locator(back)).toBeVisible();
  await page.locator(back).tap({ trial: true });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    for (let i = 0; i < 20; i++) {
      g.last = performance.now() - 250;
      g.frame();
    }
    return g.flight.active;
  })).toBe(true);
  await page.setViewportSize(wide);
  await expect(page.locator(guide)).toHaveCount(0);
  await page.locator(".map-flight").tap();
  await expect(page.locator(".map-flight")).toHaveCount(0);
});

test("暂停保留到主动继续，自动大招特写和合体也随竖屏冻结", async ({ page }) => {
  await page.setViewportSize(wide);
  await open(page);
  await play(page);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.togglePause();
  });
  await page.setViewportSize(tall);
  await expect(page.locator(".pause-panel")).toBeVisible();
  await expect(page.locator(guide)).toHaveCount(0);
  await page.locator('[data-act="resume"]').tap();
  await page.evaluate(() => window.__NS.game.frame());
  await expect(page.locator(guide)).toBeVisible();
  await page.setViewportSize(wide);
  await expect(page.locator(guide)).toHaveCount(0);
  const time = await page.evaluate(() => {
    const g = window.__NS.game;
    g.playCutin("自动大招", "测试", "#fff");
    return g.cutin!.t;
  });
  await page.setViewportSize(tall);
  await expect(page.locator(guide)).toBeVisible();
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    g.last = performance.now() - 100;
    g.frame();
    return g.cutin!.t;
  })).toBe(time);
  await page.setViewportSize(wide);
  await expect(page.locator(guide)).toHaveCount(0);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.cutin!.t = 0;
    g.frame();
    g.run!.segs.find(s => s.weaponId)!.weaponLv = 10;
    g.giveWeapon("tesla", 10);
    g.giveWeapon("shotgun", 10);
    g.assembly.play(g, "stormgun");
  });
  await expect(page.locator(".assembly.assembling")).toBeVisible();
  await page.setViewportSize(tall);
  await page.locator(back).tap({ trial: true });
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    for (let i = 0; i < 12; i++) {
      g.last = performance.now() - 250;
      g.frame();
    }
    return g.assembly.active;
  })).toBe(true);
  await page.setViewportSize(wide);
  await page.locator(".assembly.assembling button").tap();
  expect(await page.evaluate(() => window.__NS.game.run!.segs.some(s => s.weaponId === "stormgun"))).toBe(true);
});

test("竖屏进入测试场可直接安全退出", async ({ page }) => {
  await open(page);
  await unlockFromMenu(page);
  await page.locator(".range-entry").tap();
  await expect(page.locator(back)).toHaveText("退出测试场");
  await page.locator(back).tap();
  await expect(page.locator(".menu-panel")).toBeVisible();
  await expect(page.locator(guide)).toHaveCount(0);
});
