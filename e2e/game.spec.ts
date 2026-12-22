import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const ART = "/opt/cursor/artifacts";
const EMOJI = /\p{Extended_Pictographic}/u;

async function shot(page: Page, name: string) {
  fs.mkdirSync(ART, { recursive: true });
  await page.screenshot({ path: path.join(ART, name), fullPage: true });
}

async function assertClean(page: Page, errors: string[]) {
  expect(errors, errors.join("\n")).toEqual([]);
  const text = await page.locator("body").innerText();
  expect(EMOJI.test(text)).toBeFalsy();
  const html = await page.content();
  expect(EMOJI.test(html)).toBeFalsy();
}

test.describe("霓虹蛇武装远征 v3", () => {
  test("主页选蛇、开战、移动开火、盘绕、补给站与存档迁移", async ({ page }, info) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));

    await page.addInitScript(() => {
      localStorage.setItem(
        "neonSnakeArmed_v2",
        JSON.stringify({
          souls: 180,
          meta: { hp: 1, slots: 1 },
          chars: { neon: true, ember: true },
          char: "neon",
          sound: true,
          stats: { runs: 3, wins: 0, bestWave: 4, bosses: 0, kills: 40, endless: 0 },
          evos: {},
        }),
      );
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.getByText("霓虹零号机")).toBeVisible();
    await expect(page.getByText("熔核霸王")).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "home_snake_select.png");

    const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem("neonSnakeArmed_v3") || "{}"));
    expect(migrated.souls).toBe(180);
    expect(migrated.chars.ember).toBeTruthy();
    expect(await page.evaluate(() => localStorage.getItem("neonSnakeArmed_v2"))).toBeTruthy();

    await page.getByRole("button", { name: "开始远征" }).click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(400);
    await page.keyboard.down("KeyD");
    await page.waitForTimeout(500);
    await page.keyboard.up("KeyD");
    await page.keyboard.down("Space");
    await page.waitForTimeout(250);
    await page.keyboard.up("Space");
    await page.evaluate(() => (window as unknown as { __NS: { stageCombatShot: () => void } }).__NS.stageCombatShot());
    await page.waitForTimeout(350);

    const combat = await page.evaluate(() => (window as unknown as { __NS: { get: () => { state: string; run: { segs: unknown[] } } } }).__NS.get());
    expect(combat.state).toBe("play");
    expect(combat.run.segs.length).toBeGreaterThan(1);
    if (info.project.name === "desktop") {
      await shot(page, "combat_hud_segstrip.png");
      await shot(page, "combat_action.png");
    }
    if (info.project.name === "mobile-portrait") {
      await shot(page, "mobile_portrait_hud.png");
      const boxes = await page.evaluate(() => {
        const pick = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        return { tl: pick(".hud-tl"), tc: pick(".hud-tc"), tr: pick(".hud-tr") };
      });
      const overlap = (a: { x: number; y: number; w: number; h: number } | null, b: { x: number; y: number; w: number; h: number } | null) => {
        if (!a || !b) return false;
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      };
      expect(overlap(boxes.tl, boxes.tc)).toBeFalsy();
      expect(overlap(boxes.tr, boxes.tc)).toBeFalsy();
      expect(overlap(boxes.tl, boxes.tr)).toBeFalsy();
    }
    if (info.project.name === "mobile-landscape") await shot(page, "mobile_landscape_hud.png");

    await page.evaluate(() => (window as unknown as { __NS: { forceCoil: () => void } }).__NS.forceCoil());
    await page.waitForTimeout(200);

    await page.evaluate(() => (window as unknown as { __NS: { skipToShop: () => void } }).__NS.skipToShop());
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "shop_reorder.png");

    const chips = page.locator(".shop-seg[data-idx]");
    if ((await chips.count()) >= 2) {
      await chips.nth(0).click();
      await chips.nth(1).click();
    }
    const repair = page.getByRole("button", { name: /一键修复/ });
    if (await repair.isEnabled()) await repair.click();

    await assertClean(page, errors);
  });
});
