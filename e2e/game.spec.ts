import { expect, test, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

async function stageSynergyShop(page: Page) {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.flight.skip();
    g.save.data.meta.armory = 1; // 预览第 4 把新武器的效果。
    g.save.data.stats.bestWave = Math.max(g.save.data.stats.bestWave, 10);
    if (g.run) g.run.arsenal = ["blaster","shotgun","tesla","laser","frost","mine","missile"];
    // 先模拟首波清场，再准备羁绊预览。打开编组时不应发生换波刷新。
    if (g.run) g.run.wave = Math.max(1, g.run.wave);
    (window.__NS as unknown as {stageShopSynergy():void}).stageShopSynergy();
  });
}

async function openPresets(page: Page) {
  // 老测试允许直接从第 0 波跳到补给站，编组要首波结束后才开放。
  await page.evaluate(() => {
    const g = window.__NS.game;
    if (g.run!.wave === 0) {
      g.run!.wave = 1;
      g.renderShop();
    }
  });
  await page.locator('[data-act="openBench"]').click();
  await page.locator(".preset-details summary").click();
}

const ART = process.env.PLAYWRIGHT_ARTIFACTS || path.resolve("test-results", "artifacts");
const EMOJI = /\p{Extended_Pictographic}/u;
const KEY_WEBP = [
  "assets/heads/neon.webp",
  "assets/heads/ember.webp",
  "assets/hulls/normal.webp",
  "assets/hulls/weapon.webp",
  "assets/turrets/blaster.webp",
  "assets/turrets/stormgun.webp",
  "assets/bosses/beetle.webp",
  "assets/cutins/neon.webp",
  "assets/overlays/damage.webp",
  "assets/overlays/paralyzed.webp",
  "assets/present.json",
];

async function shot(page: Page, name: string) {
  fs.mkdirSync(ART, { recursive: true });
  await page.screenshot({ path: path.join(ART, name), fullPage: true });
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number } | null,
  b: { x: number; y: number; width: number; height: number } | null,
) {
  if (!a || !b) return false;
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

async function boxOf(page: Page, sel: string) {
  return page.evaluate((selector) => {
    const el = document.querySelector(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, sel);
}

/** 菜单比渲染器先出现，测试要用调试接口，等它就绪再往下走 */
async function openGame(page: Page) {
  await page.goto("/");
  await page.waitForFunction(() => !!(window as unknown as { __NS?: unknown }).__NS);
}

async function waitAssets(page: Page) {
  await page.waitForFunction(() => (window as unknown as { __NS?: { assetsReady?: () => boolean } }).__NS?.assetsReady?.() === true);
}

type CdpTouch = { x: number; y: number; id: number };

const cdpSessions = new WeakMap<Page, CDPSession>();

async function cdpSession(page: Page) {
  const cached = cdpSessions.get(page);
  if (cached) return cached;
  const client = await page.context().newCDPSession(page);
  cdpSessions.set(page, client);
  return client;
}

async function cdpTouch(page: Page, type: "touchStart" | "touchMove" | "touchEnd", points: CdpTouch[]) {
  const client = await cdpSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id })),
  });
}

async function startTouchFight(page: Page) {
  const prev = cdpSessions.get(page);
  if (prev) await prev.detach().catch(() => undefined);
  cdpSessions.delete(page);
  await openGame(page);
  await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
  await page.locator(".start-btn").tap();
  await page.getByRole("button", { name: "开始" }).tap();
  await page.waitForTimeout(280);
}

async function centerOf(page: Page, sel: string) {
  const box = await page.locator(sel).first().boundingBox();
  expect(box).toBeTruthy();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}

async function choiceSnapshot(page: Page) {
  return page.evaluate(() => {
    const snap = (window as unknown as {
      __NS: {
        get: () => {
          state: string;
          run: {
            segs: { weaponId: string | null; weaponLv: number }[];
            perks: Record<string, number>;
            chips: string[];
          };
        };
      };
    }).__NS.get();
    return {
      overlayHidden: document.getElementById("overlay")!.classList.contains("hidden"),
      heading: document.querySelector("#overlay h2")?.textContent || "",
      chips: [...(snap.run.chips || [])],
      build: JSON.stringify({ segs: snap.run.segs.map((s) => [s.weaponId, s.weaponLv]), perks: snap.run.perks }),
    };
  });
}

async function assertClean(page: Page, errors: string[], notFound: string[]) {
  expect(errors, errors.join("\n")).toEqual([]);
  expect(notFound, notFound.join("\n")).toEqual([]);
  const text = await page.locator("body").innerText();
  expect(EMOJI.test(text)).toBeFalsy();
  const html = await page.content();
  expect(EMOJI.test(html)).toBeFalsy();
}

test.describe("霓虹蛇武装远征 v3", () => {
  test("主页选蛇、开战、移动开火、撞击、补给站与存档迁移", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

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

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator(".snake-cards").getByText("霓虹零号机", { exact: true })).toBeVisible();
    await expect(page.locator(".snake-cards").getByText("熔核霸王", { exact: true })).toBeVisible();
    await expect(page.locator(".snake-portrait").first()).toBeVisible();
    await expect(page.locator(".snake-badge svg").first()).toBeVisible();

    const startBtn = page.locator(".start-btn");
    await expect(startBtn).toBeVisible();
    if (info.project.name === "mobile-portrait") {
      const box = await startBtn.boundingBox();
      expect(box).toBeTruthy();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(844);
      expect(await page.evaluate(() => document.getElementById("overlay")!.scrollTop)).toBe(0);
    }
    if (info.project.name === "desktop") await shot(page, "home_snake_select.png");

    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) {
        const res = await fetch(p);
        out[p] = res.status;
      }
      return out;
    }, KEY_WEBP);
    for (const p of KEY_WEBP) expect(loaded[p], p).toBe(200);

    await waitAssets(page);
    const sources = await page.evaluate(() => (window as unknown as { __NS: { fileAssets: () => string[] } }).__NS.fileAssets());
    expect(sources.length).toBeGreaterThanOrEqual(135);
    expect(sources).toEqual(expect.arrayContaining(["heads/neon", "hulls/weapon", "turrets/blaster", "cutins/neon", "bosses/abyss", "enemies/grunt", "tiles/ch1_neon", "bg/hangar_hero"]));

    const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem("neonSnakeArmed_v3") || "{}"));
    expect(migrated.souls).toBe(180);
    expect(migrated.chars.ember).toBeTruthy();
    expect(await page.evaluate(() => localStorage.getItem("neonSnakeArmed_v2"))).toBeTruthy();

    await startBtn.click();
    await expect(page.locator(".wave-title")).toBeVisible();
    await expect(page.getByRole("button", { name: "开始" })).toBeVisible();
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
    await expect(page.locator(".segstrip .segchip svg").first()).toBeVisible();
    await expect(page.locator("#pauseBtn svg")).toBeVisible();
    await expect(page.locator("#soundBtn svg")).toBeVisible();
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
    if (info.project.name === "mobile-landscape") {
      await shot(page, "mobile_landscape_hud.png");
      const land = await page.evaluate(() => {
        const hud = document.querySelector(".hud-tl");
        const stick = document.querySelector("#stick");
        if (!hud || !stick) return null;
        const hudR = hud.getBoundingClientRect();
        const stickR = stick.getBoundingClientRect();
        const labels = [...hud.querySelectorAll(".hud-label")];
        const ultLabel = labels.find((el) => (el.textContent || "").includes("大招"));
        const ultBar = hud.querySelector(".bar.ult");
        const dashLabel = labels.find((el) => (el.textContent || "").includes("冲刺"));
        const inside = (el: Element | null | undefined) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.top >= hudR.top - 1 && r.bottom <= hudR.bottom + 1 && r.left >= hudR.left - 1 && r.right <= hudR.right + 1;
        };
        const overlap = hudR.x < stickR.x + stickR.width && hudR.x + hudR.width > stickR.x && hudR.y < stickR.y + stickR.height && hudR.y + hudR.height > stickR.y;
        return {
          ultLabel: inside(ultLabel),
          ultBar: inside(ultBar),
          dashLabel: inside(dashLabel),
          hudBottom: hudR.bottom,
          stickTop: stickR.top,
          overlap,
        };
      });
      expect(land).toBeTruthy();
      expect(land!.ultLabel).toBeTruthy();
      expect(land!.ultBar).toBeTruthy();
      expect(land!.dashLabel).toBeTruthy();
      expect(land!.overlap).toBeFalsy();
      expect(land!.hudBottom).toBeLessThanOrEqual(land!.stickTop);
    }

    await page.evaluate(() => (window as unknown as { __NS: { forceRam: () => void } }).__NS.forceRam());
    await page.waitForTimeout(200);

    await page.evaluate(() => {
      const ns = (window as unknown as { __NS: { giveWeapon: (id: string) => void; skipToShop: () => void } }).__NS;
      ns.giveWeapon("frost");
      ns.giveWeapon("tesla");
      ns.skipToShop();
    });
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    await openPresets(page);
    await expect(page.locator(".shop-bands")).toBeVisible();
    await expect(page.locator(".shop-seg canvas").first()).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "shop_reorder.png");

    const chips = page.locator(".shop-seg[data-idx]");
    if ((await chips.count()) >= 2) {
      await chips.nth(0).click();
      await chips.nth(1).click();
    }
    await page.locator('[data-act="closeBench"]').click();
    await page.locator('[data-act="openService"]').click();
    const repair = page.getByRole("button", { name: /一键修复/ });
    if (await repair.isEnabled()) await repair.click();

    await assertClean(page, errors, notFound);
  });

  test("R2 芯片装备栏、武器强化、进化树与战报结算", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    if (info.project.name === "mobile-portrait") {
      await expect(page.locator("#snakeSummary")).toBeVisible();
      await expect(page.locator("#snakeDots i").first()).toBeVisible();
      await shot(page, "r2_mobile_home.png");
    }

    await page.getByRole("button", { name: "进化树" }).first().click();
    await expect(page.getByRole("heading", { name: "进化树" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "装甲生存" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "火力武装" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "战术经济" })).toBeVisible();
    await page.getByRole("button", { name: "返回" }).click();

    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(300);
    await page.evaluate(() => (window as unknown as { __NS: { stageCombatShot: () => void; grantChip: (id: string) => void } }).__NS.grantChip("ram_breaker"));
    await page.evaluate(() => (window as unknown as { __NS: { stageCombatShot: () => void } }).__NS.stageCombatShot());
    await page.waitForTimeout(250);
    await expect(page.locator(".chip-tray")).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r2_combat_hud.png");

    await page.evaluate(() => (window as unknown as { __NS: { openLevelUp: () => void } }).__NS.openLevelUp());
    await expect(page.getByRole("heading", { name: "升级" })).toBeVisible();
    await expect(page.locator(".lv-card")).toHaveCount(3);
    if (info.project.name === "desktop") await shot(page, "r2_upgrade_select.png");
    await page.keyboard.press("Digit1");
    await page.waitForTimeout(150);

    await page.evaluate(() => (window as unknown as { __NS: { skipToShop: () => void } }).__NS.skipToShop());
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    await page.locator('[data-act="openService"]').click();
    await expect(page.locator(".chip-strip")).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r2_chip_slots.png");

    await page.evaluate(() => (window as unknown as { __NS: { forceSettle: () => void } }).__NS.forceSettle());
    await expect(page.getByRole("heading", { name: "远征结束" })).toBeVisible();
    await expect(page.locator(".dps-report")).toBeVisible();
    await expect(page.getByText("最高连杀")).toBeVisible();
    await expect(page.locator(".dps-report").getByText("冲刺撞击")).toBeVisible();

    await assertClean(page, errors, notFound);
  });

  test("R3 手绘资源、战术键位、Boss 二阶段与手机技能簇", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    if (info.project.name === "desktop") {
      await expect(page.getByText("Space/Shift 冲刺，Q 超频齐射，E 护盾脉冲，R/右键 大招")).toBeVisible();
    } else if (info.project.name === "mobile-portrait") {
      await expect(page.getByText("单指摇杆移动 · 右下键冲刺/战术技/大招")).toBeVisible();
      await expect(page.locator(".desk-help")).toBeHidden();
    }
    if (info.project.name === "desktop") await shot(page, "r3_home_hangar.png");

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBeGreaterThanOrEqual(135);
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);

    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(300);
    await page.evaluate(() => (window as unknown as { __NS: { stageCombatShot: () => void } }).__NS.stageCombatShot());
    await page.keyboard.press("KeyQ");
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(250);
    if (info.project.name === "desktop") {
      await expect(page.locator(".skill-keys")).toContainText("Q");
      await expect(page.locator(".skill-keys")).toContainText("E");
      await expect(page.locator(".skill-keys")).toContainText("R");
      await expect(page.locator(".skill-keys")).toContainText("Space");
      await expect(page.locator(".hud-tl")).toContainText("超频齐射");
      await expect(page.locator(".hud-tl")).toContainText("护盾脉冲");
    }
    if (info.project.name === "desktop") await shot(page, "r3_combat_v2_art.png");
    if (info.project.name === "mobile-portrait") {
      await expect(page.locator("#stick")).toBeVisible();
      await expect(page.locator("#skillQBtn")).toBeVisible();
      await expect(page.locator("#skillEBtn")).toBeVisible();
      await expect(page.locator("#ultBtn")).toBeVisible();
      await expect(page.locator("#boostBtn")).toBeVisible();
      await shot(page, "r3_mobile_combat.png");
    }

    await page.evaluate(() => (window as unknown as { __NS: { stageBossP2: () => void } }).__NS.stageBossP2());
    await page.waitForTimeout(350);
    if (info.project.name === "desktop") await shot(page, "r3_boss_p2.png");

    await assertClean(page, errors, notFound);
  });

  test("R4 路线、Cut-in、补给预设、热度图鉴与手机技能簇", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator(".heat-capsule")).toBeVisible();
    await expect(page.locator(".heat-capsule")).toContainText("Heat 0");
    await page.locator(".heat-capsule").click();
    await expect(page.locator(".heat-panel")).toBeVisible();
    await expect(page.locator(".heat-head")).toContainText("Heat 0");
    await page.getByRole("button", { name: /返回/ }).click();
    if (info.project.name === "desktop") await shot(page, "r4_heat_codex.png");

    await page.getByRole("button", { name: "进化树" }).first().click();
    await expect(page.getByRole("heading", { name: "进化树" })).toBeVisible();
    await expect(page.getByRole("button", { name: /返回/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();

    await page.getByRole("button", { name: "进化图鉴" }).click();
    await expect(page.getByRole("heading", { name: "进化图鉴" })).toBeVisible();
    await expect(page.getByRole("button", { name: /返回/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "武器与变种" })).toBeVisible();
    await expect(page.getByRole("button", { name: "机甲芯片" })).toBeVisible();
    await expect(page.getByRole("button", { name: "敌兵与精英" })).toBeVisible();
    await expect(page.getByRole("button", { name: "首领档案" })).toBeVisible();
    await page.getByRole("button", { name: /返回/ }).click();

    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(250);
    await page.evaluate(() => (window as unknown as { __NS: { openRouteSelect: () => void } }).__NS.openRouteSelect());
    await expect(page.getByRole("heading", { name: "战区二选一" })).toBeVisible();
    await expect(page.locator(".route-card")).toHaveCount(2);
    if (info.project.name === "desktop") await shot(page, "r4_route_select.png");
    await page.locator(".route-card").first().click();

    await page.evaluate(() => (window as unknown as { __NS: { stageBossCutin: () => void } }).__NS.stageBossCutin());
    await expect(page.locator("#bossCutin")).toBeVisible();
    await page.keyboard.down("KeyD");
    await page.waitForTimeout(180);
    await page.keyboard.up("KeyD");
    if (info.project.name === "desktop") await shot(page, "r4_boss_cutin.png");
    await page.locator("#bossCutin").click();
    await expect(page.locator("#bossCutin")).toBeHidden();

    await page.evaluate(() => {
      const ns = (window as unknown as { __NS: { giveWeapon: (id: string) => void; skipToShop: () => void } }).__NS;
      ns.giveWeapon("frost");
      ns.giveWeapon("tesla");
      ns.giveWeapon("flamer");
      ns.skipToShop();
    });
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    await openPresets(page);
    await expect(page.getByRole("button", { name: "前锋突击" })).toBeVisible();
    await expect(page.getByRole("button", { name: "均衡推进" })).toBeVisible();
    await expect(page.getByRole("button", { name: "远程炮阵" })).toBeVisible();
    await page.getByRole("button", { name: "均衡推进" }).click();
    if (info.project.name === "desktop") await shot(page, "r4_shop_presets.png");
    await page.locator('[data-act="closeBench"]').click();
    await expect(page.getByRole("button", { name: "锁定" }).first()).toBeVisible();
    await page.getByRole("button", { name: "锁定" }).first().click();

    if (info.project.name === "mobile-portrait") {
      await page.evaluate(() => (window as unknown as { __NS: { skipToShop: () => void } }).__NS.skipToShop());
      await page.getByRole("button", { name: "开始下一波" }).click();
      await page.getByRole("button", { name: "开始" }).click();
      await page.waitForTimeout(250);
      const boxes = await page.evaluate(() => {
        const pick = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        return {
          boost: pick("#boostBtn"),
          coil: pick("#coilBtn"),
          q: pick("#skillQBtn"),
          e: pick("#skillEBtn"),
          ult: pick("#ultBtn"),
          strip: pick(".segstrip"),
          stick: pick("#stick"),
        };
      });
      const overlap = (a: { x: number; y: number; w: number; h: number } | null, b: { x: number; y: number; w: number; h: number } | null) => {
        if (!a || !b) return false;
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      };
      const btns = [boxes.boost, boxes.coil, boxes.q, boxes.e, boxes.ult];
      for (const b of btns) {
        expect(b).toBeTruthy();
        expect(b!.w).toBeGreaterThanOrEqual(54);
        expect(b!.w).toBeLessThanOrEqual(58);
        expect(b!.x).toBeGreaterThanOrEqual(0);
        expect(b!.y).toBeGreaterThanOrEqual(0);
        expect(b!.x + b!.w).toBeLessThanOrEqual(390 - 16);
        expect(b!.y + b!.h).toBeLessThanOrEqual(844 - 16);
      }
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) expect(overlap(btns[i], btns[j])).toBeFalsy();
        expect(overlap(btns[i], boxes.strip)).toBeFalsy();
      }
      expect(overlap(boxes.stick, boxes.strip)).toBeFalsy();
      await expect(page.locator("#boostBtn")).toHaveText("冲刺");
      await expect(page.locator("#skillQBtn")).toHaveText("超频齐射");
      await expect(page.locator("#skillEBtn")).toHaveText("护盾脉冲");
      await expect(page.locator("#ultBtn")).toHaveText("大招");
      await shot(page, "r4_mobile_skills.png");
    }

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBeGreaterThanOrEqual(135);
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);

    await assertClean(page, errors, notFound);
  });

  test("R5 立绘徽章、高潮特效、成就与无尽入口", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await page.addInitScript(() => {
      localStorage.setItem(
        "neonSnakeArmed_v3",
        JSON.stringify({
          version: 3,
          souls: 220,
          meta: {},
          chars: { neon: true, ember: true, volt: true, frost: true, midas: true },
          char: "neon",
          sound: true,
          stats: { runs: 4, wins: 1, bestWave: 20, bosses: 4, kills: 200, endless: 0 },
          evos: {},
          heat: 0,
          heatMax: 1,
        }),
      );
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator(".title-emblem")).toBeVisible();
    await expect(page.locator(".snake-portrait")).toHaveCount(5);
    await expect(page.getByRole("button", { name: "成就勋章" })).toBeVisible();
    await expect(page.getByRole("button", { name: "无尽远征" })).toBeVisible();
    const startBtn = page.locator(".start-btn");
    await expect(startBtn).toBeVisible();
    if (info.project.name === "mobile-portrait") {
      const box = await startBtn.boundingBox();
      expect(box).toBeTruthy();
      expect(box!.y + box!.height).toBeLessThanOrEqual(844);
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1 || document.getElementById("overlay")!.scrollTop === 0)).toBeTruthy();
    }
    if (info.project.name === "desktop") await shot(page, "r5_title_portraits.png");

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBeGreaterThanOrEqual(135);
    expect(webps).toEqual(expect.arrayContaining(["bg/title_emblem.webp", "portraits/portrait_neon.webp", "vfx_hi/overclock_wave.webp", "vfx_hi/emp_shock.webp", "medals/rank_s.webp", "medals/ach_basic.webp"]));
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);

    await page.getByRole("button", { name: "成就勋章" }).click();
    await expect(page.getByRole("heading", { name: "成就勋章" })).toBeVisible();
    await expect(page.getByRole("button", { name: "一键领取蛇魂" })).toBeVisible();
    await page.evaluate(() => (window as unknown as { __NS: { unlockAchievements: () => void } }).__NS.unlockAchievements());
    await page.getByRole("button", { name: "一键领取蛇魂" }).click();
    if (info.project.name === "desktop") await shot(page, "r5_achievements_modal.png");
    await page.getByRole("button", { name: "返回" }).click();

    await page.getByRole("button", { name: "设置" }).click();
    await expect(page.getByRole("heading", { name: "设置" })).toBeVisible();
    await expect(page.getByRole("button", { name: "轻柔" })).toBeVisible();
    await page.getByRole("button", { name: "返回" }).click();

    await startBtn.click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(250);
    await page.evaluate(() => (window as unknown as { __NS: { stageCombatShot: () => void; stageVfxHi: () => void } }).__NS.stageVfxHi());
    await page.waitForTimeout(280);
    if (info.project.name === "desktop") await shot(page, "r5_vfx_hi_combat.png");

    await page.keyboard.press("KeyP");
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    await page.getByRole("button", { name: "设置" }).click();
    await expect(page.getByRole("heading", { name: "设置" })).toBeVisible();
    if (info.project.name === "mobile-portrait") {
      await page.getByRole("button", { name: "返回" }).click();
      await page.getByRole("button", { name: "继续" }).click();
      const boxes = await page.evaluate(() => {
        const pick = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        return {
          boost: pick("#boostBtn"),
          coil: pick("#coilBtn"),
          q: pick("#skillQBtn"),
          e: pick("#skillEBtn"),
          ult: pick("#ultBtn"),
          strip: pick(".segstrip"),
        };
      });
      const overlap = (a: { x: number; y: number; w: number; h: number } | null, b: { x: number; y: number; w: number; h: number } | null) => {
        if (!a || !b) return false;
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      };
      const btns = [boxes.boost, boxes.coil, boxes.q, boxes.e, boxes.ult];
      for (const b of btns) {
        expect(b).toBeTruthy();
        expect(b!.w).toBeGreaterThanOrEqual(54);
        expect(b!.w).toBeLessThanOrEqual(58);
      }
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) expect(overlap(btns[i], btns[j])).toBeFalsy();
        expect(overlap(btns[i], boxes.strip)).toBeFalsy();
      }
      await shot(page, "r5_mobile_portrait_hud.png");
    }

    await assertClean(page, errors, notFound);
  });

  test("R6 首页零遮挡、V6 勋章、手感演出与双端 HUD", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator(".snake-card")).toHaveCount(5);
    await expect(page.getByText("一键勾选测试")).toHaveCount(0);
    const cards = page.locator(".snake-card");
    for (let i = 0; i < 5; i++) {
      await expect(cards.nth(i)).toBeVisible();
      const box = await cards.nth(i).boundingBox();
      expect(box).toBeTruthy();
      expect(box!.height).toBeGreaterThanOrEqual(120);
    }
    const startBtn = page.locator(".start-btn");
    await expect(startBtn).toBeVisible();
    const startBox = await startBtn.boundingBox();
    expect(startBox).toBeTruthy();
    if (info.project.name !== "mobile-landscape") {
      const vh = info.project.name === "mobile-portrait" ? 844 : 720;
      expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(vh);
    } else {
      await startBtn.scrollIntoViewIfNeeded();
      await expect(startBtn).toBeVisible();
    }
    await expect(page.locator(".heat-capsule")).toBeVisible();
    if (info.project.name === "desktop") {
      const actionBox = await page.locator(".menu-actions").boundingBox();
      expect(actionBox).toBeTruthy();
      expect(actionBox!.y + actionBox!.height).toBeLessThanOrEqual(720);
      for (let i = 0; i < 5; i++) {
        const cardBox = await cards.nth(i).boundingBox();
        expect(cardBox).toBeTruthy();
        const overlap = cardBox!.x < actionBox!.x + actionBox!.width && cardBox!.x + cardBox!.width > actionBox!.x && cardBox!.y < actionBox!.y + actionBox!.height && cardBox!.y + cardBox!.height > actionBox!.y;
        expect(overlap).toBeFalsy();
      }
      await shot(page, "r6_title_desktop.png");
    }
    if (info.project.name === "mobile-portrait") {
      await expect(page.getByText("单指摇杆移动 · 右下键冲刺/战术技/大招")).toBeVisible();
      await expect(page.locator(".desk-help")).toBeHidden();
      await shot(page, "r6_title_mobile.png");
    }

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBeGreaterThanOrEqual(135);
    expect(webps.length).toBe(164);
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);

    await page.getByRole("button", { name: "成就勋章" }).click();
    await expect(page.getByRole("heading", { name: "成就勋章" })).toBeVisible();
    await expect(page.locator(".ach-medal").first()).toBeVisible();
    await expect(page.locator(".ach-cats")).toContainText("基础");
    await expect(page.locator(".ach-cats")).toContainText("构筑");
    await expect(page.locator(".ach-cats")).toContainText("技巧");
    await expect(page.locator(".ach-cats")).toContainText("终局");
    await expect(page.locator(".ach-cats")).toContainText("无尽");
    if (info.project.name === "desktop") await shot(page, "r6_achievements_medals.png");
    await page.getByRole("button", { name: /返回/ }).click();

    await startBtn.click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(250);
    await page.evaluate(() => (window as unknown as { __NS: { stageCombatJuice: () => void } }).__NS.stageCombatJuice());
    await page.keyboard.down("Space");
    await page.waitForTimeout(220);
    await page.keyboard.up("Space");
    // 高速吸收教学经验时可能正停在升级卡上，先完成选择再测战斗按钮。
    await page.evaluate(() => {
      const g = window.__NS.game;
      g.app.ticker.stop();
      if (document.querySelector(".lv-panel")) g.dispatchAct("lv","0");
      g.renderHud();
    });
    if (info.project.name === "desktop") await shot(page, "r6_combat_juice.png");
    if (info.project.name === "mobile-portrait") {
      await expect(page.locator(".map-toggle svg")).toBeVisible();
      await expect(page.locator(".map-toggle")).not.toHaveText("图");
      const hudBits = await page.evaluate(() => {
        const box = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        return { hud: box(".hud-tl"), gold: box(".res-gold"), hp: box(".hud-meter") };
      });
      expect(hudBits.hud).toBeTruthy();
      expect(hudBits.gold).toBeTruthy();
      expect(hudBits.hp).toBeTruthy();
      expect(hudBits.gold!.y + hudBits.gold!.h).toBeLessThanOrEqual(hudBits.hud!.y + hudBits.hud!.h + 1);
      expect(hudBits.hp!.y + hudBits.hp!.h).toBeLessThanOrEqual(hudBits.hud!.y + hudBits.hud!.h + 1);
      const boxes = await page.evaluate(() => {
        const pick = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        return {
          boost: pick("#boostBtn"),
          coil: pick("#coilBtn"),
          q: pick("#skillQBtn"),
          e: pick("#skillEBtn"),
          ult: pick("#ultBtn"),
          strip: pick(".segstrip"),
        };
      });
      const overlap = (a: { x: number; y: number; w: number; h: number } | null, b: { x: number; y: number; w: number; h: number } | null) => {
        if (!a || !b) return false;
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      };
      const btns = [boxes.boost, boxes.coil, boxes.q, boxes.e, boxes.ult];
      for (const b of btns) {
        expect(b).toBeTruthy();
        expect(b!.w).toBeGreaterThanOrEqual(54);
        expect(b!.w).toBeLessThanOrEqual(58);
      }
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) expect(overlap(btns[i], btns[j])).toBeFalsy();
        expect(overlap(btns[i], boxes.strip)).toBeFalsy();
      }
      await shot(page, "r6_mobile_portrait.png");
    }

    await page.evaluate(() => (window as unknown as { __NS: { stageVictoryMedals: () => void } }).__NS.stageVictoryMedals());
    await expect(page.getByRole("heading", { name: "远征胜利" })).toBeVisible();
    await expect(page.locator(".rank-medal")).toBeVisible();
    await expect(page.locator(".dps-report")).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r6_victory_medals.png");

    await page.evaluate(() => window.__NS.game.app.ticker.start());
    await assertClean(page, errors, notFound);
  });

  test("R7 战区横幅、补给预览、结算海报、暂停构筑与全流程", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator(".snake-card")).toHaveCount(5);
    await expect(page.getByText("一键勾选测试")).toHaveCount(0);
    const cards = page.locator(".snake-card");
    const startBtn = page.locator(".start-btn");
    await expect(startBtn).toBeVisible();
    if (info.project.name === "desktop") {
      const actionBox = await page.locator(".menu-actions").boundingBox();
      expect(actionBox).toBeTruthy();
      for (let i = 0; i < 5; i++) {
        const cardBox = await cards.nth(i).boundingBox();
        expect(cardBox).toBeTruthy();
        const overlap = cardBox!.x < actionBox!.x + actionBox!.width && cardBox!.x + cardBox!.width > actionBox!.x && cardBox!.y < actionBox!.y + actionBox!.height && cardBox!.y + cardBox!.height > actionBox!.y;
        expect(overlap).toBeFalsy();
      }
    }

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBe(164);
    expect(webps).toEqual(expect.arrayContaining(["zones/zone_elite.webp", "zones/zone_supply.webp", "zones/zone_combat.webp", "zones/zone_mystery.webp", "bg/victory_banner.webp", "bg/defeat_banner.webp"]));
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);

    await page.getByRole("button", { name: "设置" }).click();
    await expect(page.getByRole("heading", { name: "设置" })).toBeVisible();
    await expect(page.locator(".settings-panel .set-on").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();

    await startBtn.click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(250);
    if (info.project.name === "desktop") {
      await expect(page.locator("#microGuide")).toBeVisible();
      await expect(page.locator("#microGuide")).toContainText("冲刺撞开敌人");
    }
    if (info.project.name === "mobile-portrait") {
      await expect(page.locator("#microGuide")).toBeVisible();
      await expect(page.locator("#microGuide")).toContainText("左侧摇杆移动");
      const boxes = await page.evaluate(() => {
        const pick = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        return {
          boost: pick("#boostBtn"),
          coil: pick("#coilBtn"),
          q: pick("#skillQBtn"),
          e: pick("#skillEBtn"),
          ult: pick("#ultBtn"),
          strip: pick(".segstrip"),
          guide: pick("#microGuide"),
        };
      });
      const overlap = (a: { x: number; y: number; w: number; h: number } | null, b: { x: number; y: number; w: number; h: number } | null) => {
        if (!a || !b) return false;
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      };
      const btns = [boxes.boost, boxes.coil, boxes.q, boxes.e, boxes.ult];
      for (const b of btns) {
        expect(b).toBeTruthy();
        expect(b!.w).toBeGreaterThanOrEqual(54);
        expect(b!.w).toBeLessThanOrEqual(58);
      }
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) expect(overlap(btns[i], btns[j])).toBeFalsy();
        expect(overlap(btns[i], boxes.strip)).toBeFalsy();
        expect(overlap(btns[i], boxes.guide)).toBeFalsy();
      }
    }

    await page.evaluate(() => (window as unknown as { __NS: { openRouteSelect: () => void } }).__NS.openRouteSelect());
    await expect(page.getByRole("heading", { name: "战区二选一" })).toBeVisible();
    await expect(page.locator(".route-card")).toHaveCount(2);
    await expect(page.locator(".route-banner img").first()).toBeVisible();
    const bannerBox = await page.locator(".route-banner").first().boundingBox();
    expect(bannerBox).toBeTruthy();
    expect(bannerBox!.width).toBeGreaterThan(80);
    expect(bannerBox!.height / bannerBox!.width).toBeGreaterThan(0.45);
    expect(bannerBox!.height / bannerBox!.width).toBeLessThan(0.7);
    if (info.project.name === "desktop") await shot(page, "r7_route_zones.png");
    // 裂隙路线会先进入异界。这里要用键盘进入普通补给站，异界往返由 flight.spec 覆盖。
    await page.evaluate(() => {
      const g = window.__NS.game;
      Object.assign(g.run!.segs[0], g.station);
    });
    const direct = page.locator('.route-card:not([data-arg="rift_zone"])').first();
    await page.keyboard.press("Digit" + await direct.getAttribute("data-hot"));
    await expect(page.locator(".shop-panel")).toBeVisible();

    await stageSynergyShop(page);
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    await expect(page.locator(".shop-head")).toContainText("金币");
    await expect(page.locator(".shop-head")).toContainText("锁定");
    await openPresets(page);
    await expect(page.getByRole("button", { name: "前锋突击" })).toBeVisible();
    await expect(page.getByRole("button", { name: "均衡推进" })).toBeVisible();
    await expect(page.getByRole("button", { name: "远程炮阵" })).toBeVisible();
    await page.locator('[data-act="closeBench"]').click();
    await expect(page.locator(".gold-badge").first()).toBeVisible();
    if (info.project.name === "mobile-portrait") {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      expect(overflow).toBeTruthy();
    }
    if (info.project.name === "desktop") await shot(page, "r7_shop_synergy_preview.png");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "开始", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "开始", exact: true }).click();
    await page.waitForTimeout(200);

    await page.evaluate(() => (window as unknown as { __NS: { stagePauseBuild: () => void } }).__NS.stagePauseBuild());
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    await expect(page.locator(".pause-build")).toContainText("流派羁绊");
    await expect(page.locator(".pause-build")).toContainText("机甲芯片");
    await expect(page.locator(".pause-build")).toContainText("Heat");
    await expect(page.getByRole("button", { name: "放弃本局返回机库" })).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r7_pause_build_overview.png");
    await page.keyboard.press("Escape");

    await page.evaluate(() => (window as unknown as { __NS: { stageVictoryMedals: () => void } }).__NS.stageVictoryMedals());
    await expect(page.getByRole("heading", { name: "远征胜利" })).toBeVisible();
    await expect(page.locator(".settle-banner")).toBeVisible();
    await expect(page.locator(".rank-medal")).toBeVisible();
    await expect(page.getByRole("button", { name: "同蛇再来一局" })).toBeVisible();
    await expect(page.getByRole("button", { name: "返回机库" })).toBeVisible();
    const settleBox = await page.locator(".settle-panel").boundingBox();
    const retryBox = await page.getByRole("button", { name: "同蛇再来一局" }).boundingBox();
    const hangarBox = await page.getByRole("button", { name: "返回机库" }).boundingBox();
    expect(settleBox).toBeTruthy();
    expect(retryBox).toBeTruthy();
    expect(hangarBox).toBeTruthy();
    const vh = info.project.name === "mobile-portrait" ? 844 : info.project.name === "mobile-landscape" ? 390 : 720;
    if (retryBox!.y + retryBox!.height > vh || hangarBox!.y + hangarBox!.height > vh) {
      await page.getByRole("button", { name: "返回机库" }).scrollIntoViewIfNeeded();
    }
    await expect(page.getByRole("button", { name: "同蛇再来一局" })).toBeVisible();
    await expect(page.getByRole("button", { name: "返回机库" })).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r7_victory_banner.png");

    await assertClean(page, errors, notFound);
  });

  test("R8 立绘锁比、休整 HUD、升级去重、Boss 部位与 Combo", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator(".snake-portrait")).toHaveCount(5);
    await page.waitForFunction(() => [...document.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0));
    const homeImgs = await page.evaluate(() =>
      [...document.querySelectorAll("img")].map((img) => ({
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        cls: img.className,
        ratio: img.getBoundingClientRect().width / Math.max(1, img.getBoundingClientRect().height),
      })),
    );
    for (const img of homeImgs) {
      expect(img.complete && img.naturalWidth > 0, img.cls).toBeTruthy();
    }
    const emblem = await page.locator("img.title-emblem").evaluate((el) => {
      const img = el as HTMLImageElement;
      return { complete: img.complete, naturalWidth: img.naturalWidth, src: img.getAttribute("src") || "" };
    });
    expect(emblem.complete && emblem.naturalWidth > 0).toBeTruthy();
    expect(emblem.src).toContain("title_emblem.webp");
    const portraits = page.locator(".snake-portrait");
    for (let i = 0; i < 5; i++) {
      const box = await portraits.nth(i).boundingBox();
      expect(box).toBeTruthy();
      const ratio = box!.width / Math.max(1, box!.height);
      expect(Math.abs(ratio - 0.75) / 0.75).toBeLessThanOrEqual(0.15);
    }
    if (info.project.name !== "mobile-landscape") {
      const actionBox = await page.locator(".menu-actions").boundingBox();
      expect(actionBox).toBeTruthy();
      const cards = page.locator(".snake-card");
      for (let i = 0; i < 5; i++) {
        const cardBox = await cards.nth(i).boundingBox();
        expect(cardBox).toBeTruthy();
        const overlap = cardBox!.x < actionBox!.x + actionBox!.width && cardBox!.x + cardBox!.width > actionBox!.x && cardBox!.y < actionBox!.y + actionBox!.height && cardBox!.y + cardBox!.height > actionBox!.y;
        expect(overlap).toBeFalsy();
      }
    }
    if (info.project.name === "desktop") await shot(page, "r8_home_portraits.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r8_home_portraits_mobile.png");

    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(250);

    await page.evaluate(() => (window as unknown as { __NS: { stageRestHud: () => void } }).__NS.stageRestHud());
    await expect(page.locator(".rest-hint")).toContainText("前往中央补给站");
    await expect(page.getByRole("button", { name: "开始下一波" })).toBeVisible();
    const restBoxes = await page.evaluate(() => {
      const hint = document.querySelector(".rest-hint")!.getBoundingClientRect();
      const btn = document.querySelector("#nextBtn")!.getBoundingClientRect();
      return {
        hint: { x: hint.x, y: hint.y, w: hint.width, h: hint.height, bottom: hint.bottom },
        btn: { x: btn.x, y: btn.y, w: btn.width, h: btn.height, top: btn.top },
      };
    });
    const restOverlap =
      restBoxes.hint.x < restBoxes.btn.x + restBoxes.btn.w &&
      restBoxes.hint.x + restBoxes.hint.w > restBoxes.btn.x &&
      restBoxes.hint.y < restBoxes.btn.y + restBoxes.btn.h &&
      restBoxes.hint.y + restBoxes.hint.h > restBoxes.btn.y;
    expect(restOverlap).toBeFalsy();
    expect(restBoxes.hint.bottom).toBeLessThanOrEqual(restBoxes.btn.top + 0.5);
    if (info.project.name === "desktop") await shot(page, "r8_rest_hud.png");

    await page.evaluate(() => (window as unknown as { __NS: { openLevelUp: () => void } }).__NS.openLevelUp());
    await expect(page.getByRole("heading", { name: "升级" })).toBeVisible();
    await expect(page.locator(".lv-card")).toHaveCount(3);
    const keys = await page.locator(".lv-card").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.key || ""));
    expect(new Set(keys).size).toBe(keys.length);
    await expect(page.locator(".lv-card .lv-cat").first()).toBeVisible();
    await expect(page.locator(".lv-card canvas, .lv-card .lv-ico-frame, .lv-card svg").first()).toBeVisible();
    if (info.project.name === "desktop") {
      await expect(page.locator(".lv-card .hotkey-cap")).toHaveCount(3);
      await shot(page, "r8_level_cards.png");
    }
    await page.keyboard.press("Digit1");
    await page.waitForTimeout(120);

    await page.evaluate(() => (window as unknown as { __NS: { openRouteSelect: () => void } }).__NS.openRouteSelect());
    await expect(page.getByRole("heading", { name: "战区二选一" })).toBeVisible();
    await expect(page.locator(".route-risk").first()).toBeVisible();
    await expect(page.locator(".route-reward").first()).toBeVisible();
    if (info.project.name === "desktop") {
      await expect(page.locator(".route-card .hotkey-cap")).toHaveCount(2);
    }
    const safeRoute = page.locator(".route-card").filter({ hasNotText: "异世界裂隙区" }).first();
    if (await safeRoute.count()) await safeRoute.click();
    else await page.locator(".route-card").first().click();
    await page.waitForTimeout(80);

    await page.evaluate(() => (window as unknown as { __NS: { skipToShop: () => void } }).__NS.skipToShop());
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    await expect(page.locator(".shop-offer canvas.shop-ico").first()).toBeVisible();
    if (info.project.name === "desktop") await expect(page.locator(".stat-bars").first()).toBeVisible();
    await page.evaluate(() => {
      const ns = (window as unknown as { __NS: { get: () => { run: { wave: number } }; skipToShop: () => void } }).__NS;
      ns.get().run.wave = 5;
      ns.skipToShop();
    });
    await expect(page.getByRole("button", { name: /免费刷新 \(1\)/ })).toBeVisible();
    await page.getByRole("button", { name: "锁定" }).first().click();
    await expect(page.locator(".shop-offer.locked")).toBeVisible();
    await expect(page.locator(".lock-keep")).toContainText("锁定商品保留至下波");

    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "开始", exact: true }).click();
    await page.waitForTimeout(200);
    await page.evaluate(() => (window as unknown as { __NS: { stageBossCombo: () => void } }).__NS.stageBossCombo());
    await expect(page.locator(".boss-hud")).toBeVisible();
    await expect(page.locator(".boss-part").first()).toBeVisible();
    await expect(page.locator(".combo-hud")).toContainText("COMBO");
    await page.evaluate(() => (window as unknown as { __NS: { breakBossPart: () => void } }).__NS.breakBossPart());
    await expect(page.locator(".boss-part.broken").first()).toBeVisible();
    await expect(page.locator(".boss-part").first()).toContainText("已破甲");
    if (info.project.name === "desktop") await shot(page, "r8_boss_combo.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r8_mobile_boss_combo.png");

    if (info.project.name === "mobile-portrait") {
      const boxes = await page.evaluate(() => {
        const pick = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        };
        return {
          boost: pick("#boostBtn"),
          coil: pick("#coilBtn"),
          q: pick("#skillQBtn"),
          e: pick("#skillEBtn"),
          ult: pick("#ultBtn"),
          strip: pick(".segstrip"),
        };
      });
      const overlap = (a: { x: number; y: number; w: number; h: number } | null, b: { x: number; y: number; w: number; h: number } | null) => {
        if (!a || !b) return false;
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
      };
      const btns = [boxes.boost, boxes.coil, boxes.q, boxes.e, boxes.ult];
      for (const b of btns) {
        expect(b).toBeTruthy();
        expect(b!.w).toBeGreaterThanOrEqual(54);
        expect(b!.w).toBeLessThanOrEqual(58);
      }
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) expect(overlap(btns[i], btns[j])).toBeFalsy();
        expect(overlap(btns[i], boxes.strip)).toBeFalsy();
      }
    }

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBe(164);
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);

    await assertClean(page, errors, notFound);
  });

  test("R9 微引导防遮挡、战区去重、Combo HUD、结算速览与暂停确认", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await page.addInitScript(() => {
      localStorage.removeItem("neonSnakeArmed_v3");
      localStorage.removeItem("neonSnakeArmed_v2");
    });
    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(280);

    if (info.project.name === "mobile-portrait") {
      await expect(page.locator("#microGuide")).toBeVisible();
      await expect(page.locator("#microGuide")).toContainText("左侧摇杆移动");
      await expect(page.locator(".segstrip")).toBeVisible();
      await page.waitForTimeout(80);
      const guideBox = await boxOf(page, "#microGuide");
      const stripBox = await boxOf(page, ".segstrip");
      const hudBox = await boxOf(page, ".hud-tl");
      expect(guideBox).toBeTruthy();
      expect(stripBox).toBeTruthy();
      expect(hudBox).toBeTruthy();
      expect(boxesOverlap(guideBox, stripBox)).toBeFalsy();
      expect(boxesOverlap(guideBox, hudBox)).toBeFalsy();
      expect(guideBox!.y + guideBox!.height).toBeLessThanOrEqual(stripBox!.y - 12 + 0.5);
      await shot(page, "r9_mobile_micro_guide.png");
    }

    await page.evaluate(() => (window as unknown as { __NS: { openRouteSelect: () => void } }).__NS.openRouteSelect());
    await expect(page.getByRole("heading", { name: "战区二选一" })).toBeVisible();
    const routeCards = page.locator(".route-card");
    await expect(routeCards).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      const card = routeCards.nth(i);
      const title = (await card.locator(".route-banner-title").innerText()).trim();
      const text = await card.innerText();
      const hits = text.split(title).length - 1;
      expect(hits, `${title} in ${text}`).toBe(1);
      await expect(card.locator(".nm")).toHaveCount(0);
    }
    if (info.project.name === "desktop") await shot(page, "r9_route_unique_title.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r9_mobile_route_unique_title.png");
    await page.locator(".route-card").filter({ hasNotText: "异世界裂隙区" }).first().click();
    await page.waitForTimeout(80);

    await stageSynergyShop(page);
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    await openPresets(page);
    await expect(page.getByRole("button", { name: "均衡推进" })).toBeVisible();
    await page.locator('[data-act="closeBench"]').click();
    await expect(page.locator(".gold-badge").first()).toBeVisible();
    // 换波随机重抽未锁商品。锁住能触发动能羁绊的霰弹炮，再核对预览是否留存。
    const lockShotgun = page.locator('.shop-offer[data-arg="shotgun"] .lock-btn');
    if (await lockShotgun.getAttribute("aria-pressed") !== "true") await lockShotgun.click();
    await expect(lockShotgun).toHaveAttribute("aria-pressed","true");
    await page.evaluate(() => {
      const ns = (window as unknown as { __NS: { game: { run: { wave: number; shopFreeRefresh: number }; renderShop: () => void } } }).__NS;
      ns.game.run.wave = 5;
      ns.game.run.shopFreeRefresh = Math.max(ns.game.run.shopFreeRefresh, 1);
      ns.game.renderShop();
    });
    await expect(page.getByRole("button", { name: /免费刷新 \(1\)/ })).toBeVisible();
    await expect(page.locator(".gold-badge").first()).toBeVisible();
    await page.locator(".shop-panel").evaluate((el) => {
      el.scrollTop = 0;
    });
    if (info.project.name === "desktop") await shot(page, "r9_shop_panel.png");
    await page.getByRole("button", { name: /免费刷新 \(1\)/ }).scrollIntoViewIfNeeded();
    if (info.project.name === "mobile-portrait") await shot(page, "r9_mobile_shop_panel.png");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "开始", exact: true }).click();
    await page.waitForTimeout(180);

    await page.evaluate(() => (window as unknown as { __NS: { stageComboGold: (n?: number) => void } }).__NS.stageComboGold(25));
    await expect(page.locator(".combo-hud")).toBeVisible();
    await expect(page.locator(".combo-hud")).toContainText("COMBO");
    await expect(page.locator(".combo-gold")).toContainText("+10% 金币");
    if (info.project.name !== "desktop") {
      await page.evaluate(() => (window as unknown as { __NS: { openMinimap: () => void } }).__NS.openMinimap());
    }
    await expect(page.locator("#minimap")).toBeVisible();
    await expect(page.locator(".combo-hud")).toBeVisible();
    const waveBox = await boxOf(page, ".hud-tc");
    const comboBox = await boxOf(page, ".combo-hud");
    const mapBox = await boxOf(page, "#minimap");
    const pauseBox = await boxOf(page, "#pauseBtn");
    const soundBox = await boxOf(page, "#soundBtn");
    expect(waveBox).toBeTruthy();
    expect(comboBox).toBeTruthy();
    expect(mapBox).toBeTruthy();
    expect(pauseBox).toBeTruthy();
    expect(soundBox).toBeTruthy();
    expect(boxesOverlap(comboBox, waveBox)).toBeFalsy();
    const hudParts = [comboBox, mapBox, pauseBox, soundBox];
    for (let i = 0; i < hudParts.length; i++) {
      for (let j = i + 1; j < hudParts.length; j++) {
        expect(boxesOverlap(hudParts[i], hudParts[j]), `hud overlap ${i}-${j}`).toBeFalsy();
      }
    }
    if (info.project.name === "desktop") await shot(page, "r9_combo_hud_tr.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r9_mobile_combo_hud_tr.png");

    await page.keyboard.press("KeyP");
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    await expect(page.getByRole("button", { name: /继续/ })).toBeVisible();
    await page.getByRole("button", { name: "放弃本局返回机库" }).click();
    await expect(page.getByRole("button", { name: "再次点击确认放弃本局" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "暂停" })).toHaveCount(0);

    await page.evaluate(() => (window as unknown as { __NS: { stageVictoryMedals: () => void } }).__NS.stageVictoryMedals());
    await expect(page.getByRole("heading", { name: "远征胜利" })).toBeVisible();
    await expect(page.locator(".settle-banner")).toBeVisible();
    await expect(page.locator(".rank-medal")).toBeVisible();
    await expect(page.locator(".settle-build")).toBeVisible();
    await expect(page.locator(".settle-build")).toContainText("本局构筑速览");
    await expect(page.locator(".settle-build")).toContainText("霓虹零号机");
    await expect(page.locator(".settle-build")).toContainText("最高 Combo");
    await expect(page.locator(".settle-build")).toContainText("破部位");
    await page.getByRole("button", { name: "同蛇再来一局" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "同蛇再来一局" })).toBeVisible();
    await page.locator(".settle-panel").evaluate((el) => {
      el.scrollTop = 0;
    });
    if (info.project.name === "desktop") await shot(page, "r9_victory_settle.png");
    if (info.project.name === "mobile-portrait") {
      await page.getByRole("button", { name: "同蛇再来一局" }).scrollIntoViewIfNeeded();
      await shot(page, "r9_mobile_victory_settle.png");
    }

    await page.evaluate(() => (window as unknown as { __NS: { stageDefeatSettle: () => void } }).__NS.stageDefeatSettle());
    await expect(page.getByRole("heading", { name: "远征结束" })).toBeVisible();
    await expect(page.locator(".settle-banner")).toBeVisible();
    await expect(page.locator(".settle-build")).toBeVisible();
    await expect(page.locator(".settle-build")).toContainText("本局构筑速览");
    await page.getByRole("button", { name: "同蛇再来一局" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "同蛇再来一局" })).toBeVisible();
    const retry = await page.getByRole("button", { name: "同蛇再来一局" }).boundingBox();
    expect(retry).toBeTruthy();
    const vw = info.project.name === "mobile-portrait" ? 390 : info.project.name === "mobile-landscape" ? 844 : 1280;
    expect(retry!.x).toBeGreaterThanOrEqual(0);
    expect(retry!.x + retry!.width).toBeLessThanOrEqual(vw + 1);
    await page.locator(".settle-panel").evaluate((el) => {
      el.scrollTop = 0;
    });
    if (info.project.name === "desktop") await shot(page, "r9_defeat_settle.png");
    if (info.project.name === "mobile-portrait") {
      await page.getByRole("button", { name: "同蛇再来一局" }).scrollIntoViewIfNeeded();
      await shot(page, "r9_mobile_defeat_settle.png");
    }

    await assertClean(page, errors, notFound);
  });

  test("R10 每日挑战入口、地形机关、详情浮层与 V8 资源", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.getByRole("button", { name: "每日挑战" })).toBeVisible();
    await expect(page.locator(".daily-entry img")).toBeVisible();
    if (info.project.name === "desktop" || info.project.name === "mobile-portrait") {
      const overflow = await page.evaluate(() => {
        const overlay = document.getElementById("overlay")!;
        return {
          doc: document.documentElement.scrollHeight === document.documentElement.clientHeight,
          overlay: overlay.scrollHeight === overlay.clientHeight,
        };
      });
      expect(overflow.doc || overflow.overlay).toBeTruthy();
      const actionBox = await page.locator(".menu-actions").boundingBox();
      const cards = page.locator(".snake-card");
      expect(actionBox).toBeTruthy();
      for (let i = 0; i < 5; i++) {
        const cardBox = await cards.nth(i).boundingBox();
        expect(cardBox).toBeTruthy();
        const overlap = cardBox!.x < actionBox!.x + actionBox!.width && cardBox!.x + cardBox!.width > actionBox!.x && cardBox!.y < actionBox!.y + actionBox!.height && cardBox!.y + cardBox!.height > actionBox!.y;
        expect(overlap).toBeFalsy();
      }
    }
    if (info.project.name === "desktop") await shot(page, "r10_home_daily_entry.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r10_home_daily_entry_mobile.png");

    const v8 = [
      "assets/webp/props/mech_capacitor.webp",
      "assets/webp/props/mech_thermal_vent.webp",
      "assets/webp/props/mech_cryo_pylon.webp",
      "assets/webp/props/mech_gravity_anchor.webp",
      "assets/webp/medals/medal_daily.webp",
    ];
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch(p)).status;
      return out;
    }, v8);
    for (const p of v8) expect(loaded[p], p).toBe(200);

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    expect(manifest).toEqual(expect.arrayContaining([
      "webp/props/mech_capacitor.webp",
      "webp/props/mech_thermal_vent.webp",
      "webp/props/mech_cryo_pylon.webp",
      "webp/props/mech_gravity_anchor.webp",
      "webp/medals/medal_daily.webp",
    ]));

    await page.getByRole("button", { name: "每日挑战" }).click();
    await expect(page.getByRole("heading", { name: "每日远征" })).toBeVisible();
    await expect(page.getByRole("button", { name: /返回/ })).toBeVisible();
    await expect(page.locator(".daily-panel")).toContainText("今日日期");
    await expect(page.locator(".daily-affix")).toHaveCount(2);
    await expect(page.locator(".daily-medal")).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r10_daily_modal.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r10_daily_modal_mobile.png");
    await page.getByRole("button", { name: "开始今日挑战" }).click();
    await expect(page.locator(".wave-title")).toBeVisible();
    await expect(page.locator(".wave-kicker")).toContainText("今日挑战");
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(280);
    const dailyRun = await page.evaluate(() => (window as unknown as { __NS: { get: () => { state: string; run: { daily: boolean; heat: number } } } }).__NS.get());
    expect(dailyRun.state).toBe("play");
    expect(dailyRun.run.daily).toBeTruthy();
    expect(dailyRun.run.heat).toBe(0);

    await page.evaluate(() => (window as unknown as { __NS: { stageGizmos: () => void } }).__NS.stageGizmos());
    await page.waitForTimeout(220);
    const gizmos = await page.evaluate(() => (window as unknown as { __NS: { game: { gizmos: { kind: string }[] } } }).__NS.game.gizmos.length);
    expect(gizmos).toBeGreaterThanOrEqual(2);
    expect(gizmos).toBeLessThanOrEqual(3);
    if (info.project.name === "desktop") await shot(page, "r10_gizmo_combat.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r10_gizmo_combat_mobile.png");

    await page.evaluate(() => (window as unknown as { __NS: { stagePauseBuild: () => void } }).__NS.stagePauseBuild());
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    const pauseInfo = page.locator(".pause-build .inspect-btn").first();
    await pauseInfo.click();
    await expect(page.locator("#inspectLayer .inspect-card")).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r10_inspect_pause.png");
    await page.keyboard.press("Escape");
    await expect(page.locator("#inspectLayer .inspect-card")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await stageSynergyShop(page);
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    await page.locator(".shop-offer .inspect-btn").first().click();
    await expect(page.locator("#inspectLayer .inspect-card")).toBeVisible();
    await expect(page.locator("#inspectLayer .inspect-card")).toContainText("预估 DPS");
    if (info.project.name === "desktop") await shot(page, "r10_inspect_shop.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r10_inspect_shop_mobile.png");
    await page.keyboard.press("Escape");
    await expect(page.locator("#inspectLayer .inspect-card")).toHaveCount(0);

    await assertClean(page, errors, notFound);
  });

  test("R11 突变赏金擦弹融合、补给站一屏与 V9 资源", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();

    const v9 = [
      "assets/webp/vfx/mut_emp_field.webp",
      "assets/webp/vfx/mut_mirror_shield.webp",
      "assets/webp/vfx/mut_split_core.webp",
      "assets/webp/vfx/mut_berserk_overdrive.webp",
      "assets/webp/medals/medal_bounty.webp",
      "assets/webp/cutins/evo_overdrive_banner.webp",
    ];
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch(p)).status;
      return out;
    }, v9);
    for (const p of v9) expect(loaded[p], p).toBe(200);

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    expect(manifest).toEqual(expect.arrayContaining([
      "webp/vfx/mut_emp_field.webp",
      "webp/vfx/mut_mirror_shield.webp",
      "webp/vfx/mut_split_core.webp",
      "webp/vfx/mut_berserk_overdrive.webp",
      "webp/medals/medal_bounty.webp",
      "webp/cutins/evo_overdrive_banner.webp",
    ]));
    expect(manifest.filter((p) => p.endsWith(".webp")).length).toBe(164);

    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(240);

    await page.evaluate(() => (window as unknown as { __NS: { stageR11Bounty: () => void } }).__NS.stageR11Bounty());
    await expect(page.locator(".bounty-hud")).toBeVisible();
    await expect(page.locator(".bounty-hud .bounty-medal")).toBeVisible();
    if (info.project.name === "desktop" || info.project.name === "mobile-portrait") {
      const bounty = await boxOf(page, ".bounty-hud");
      const wave = await boxOf(page, ".hud-tc");
      const boss = await boxOf(page, ".boss-hud");
      const skills = await boxOf(page, ".skill-keys");
      const qBtn = await boxOf(page, "#skillQBtn");
      expect(bounty).toBeTruthy();
      expect(boxesOverlap(bounty, skills)).toBeFalsy();
      expect(boxesOverlap(bounty, qBtn)).toBeFalsy();
      expect(boxesOverlap(bounty, boss)).toBeFalsy();
      if (wave && bounty) expect(bounty.y).toBeGreaterThanOrEqual(wave.y - 1);
    }
    if (info.project.name === "desktop") await shot(page, "r11_bounty_hud.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r11_bounty_mobile.png");

    await page.evaluate(() => (window as unknown as { __NS: { stageR11Mutator: () => void } }).__NS.stageR11Mutator());
    await page.waitForTimeout(180);
    const mut = await page.evaluate(() => (window as unknown as { __NS: { r11State: () => { mutators: string[][] } } }).__NS.r11State());
    expect(mut.mutators.length).toBeGreaterThanOrEqual(4);
    if (info.project.name === "desktop") await shot(page, "r11_elite_mutator.png");

    await page.evaluate(() => (window as unknown as { __NS: { stageR11Graze: () => void } }).__NS.stageR11Graze());
    const graze = await page.evaluate(() => (window as unknown as { __NS: { get: () => { run: { grazeCount: number } } } }).__NS.get());
    expect(graze.run.grazeCount).toBeGreaterThanOrEqual(1);

    await page.evaluate(() => (window as unknown as { __NS: { stageR11Fusion: () => void } }).__NS.stageR11Fusion());
    await expect(page.locator("#fusionBanner")).toBeVisible();
    await expect(page.locator("#fusionBanner")).toContainText("超限融合");
    if (info.project.name === "desktop") await shot(page, "r11_fusion_banner.png");

    await page.evaluate(() => (window as unknown as { __NS: { skipToShop: () => void } }).__NS.skipToShop());
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    if (info.project.name === "desktop") {
      await page.setViewportSize({ width: 1280, height: 720 });
      const buy = await page.locator(".shop-offer").first().locator(".buy-btn").boundingBox();
      const lock = await page.locator(".shop-offer").first().locator(".lock-btn").boundingBox();
      const reroll = await page.getByRole("button", { name: /刷新商店/ }).boundingBox();
      const next = await page.getByRole("button", { name: /开始下一波/ }).boundingBox();
      for (const box of [buy, lock, reroll, next]) {
        expect(box).toBeTruthy();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(720);
      }
      const panel = await page.locator(".shop-panel").boundingBox();
      expect(panel).toBeTruthy();
      expect(panel!.height).toBeLessThanOrEqual(720);
      await shot(page, "r11_depot_1280x720.png");
    }

    await assertClean(page, errors, notFound);
  });

  test("R12 协议胶囊、天气预警、战报与每日暂停词条", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator("#protocolBar .protocol-cap")).toHaveCount(4);
    await expect(page.locator("#protocolBar")).toContainText("标准");
    await expect(page.locator("#protocolBar")).toContainText("突袭");
    await expect(page.locator("#protocolBar")).toContainText("火力");
    await expect(page.locator("#protocolBar")).toContainText("战术");
    const startBtn = page.locator(".start-btn");
    await expect(startBtn).toBeVisible();
    if (info.project.name === "desktop" || info.project.name === "mobile-portrait") {
      const vh = info.project.name === "mobile-portrait" ? 844 : 720;
      const overflow = await page.evaluate(() => {
        const overlay = document.getElementById("overlay")!;
        return {
          doc: document.documentElement.scrollHeight <= document.documentElement.clientHeight + 1,
          overlay: overlay.scrollHeight <= overlay.clientHeight + 1,
        };
      });
      expect(overflow.doc || overflow.overlay).toBeTruthy();
      const startBox = await startBtn.boundingBox();
      const protoBox = await page.locator("#protocolBar").boundingBox();
      expect(startBox).toBeTruthy();
      expect(protoBox).toBeTruthy();
      expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(vh + 1);
      expect(protoBox!.height).toBeLessThanOrEqual(32);
    }
    if (info.project.name === "desktop") await shot(page, "r12_home_protocol.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r12_home_mobile.png");

    await page.locator('#protocolBar [data-arg="rush"]').click();
    await expect(page.locator('#protocolBar [data-arg="rush"]')).toHaveClass(/sel/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("neonSnakeArmed_v3") || "{}"));
    expect(saved.selectedProtocol).toBe("rush");

    await page.getByRole("button", { name: "设置" }).click();
    await expect(page.getByRole("heading", { name: "设置" })).toBeVisible();
    if (info.project.name === "mobile-portrait" || info.project.name === "mobile-landscape") {
      await expect(page.locator(".kbd-hint").first()).toBeHidden();
      await expect(page.getByRole("button", { name: "返回", exact: true })).toBeVisible();
    } else {
      await expect(page.locator(".kbd-hint").first()).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "敏捷响应" })).toBeVisible();
    await page.keyboard.press("Escape");

    await startBtn.click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(240);
    await page.evaluate(() => (window as unknown as { __NS: { stageR12Weather: () => void } }).__NS.stageR12Weather());
    const weather = await page.evaluate(() => (window as unknown as { __NS: { r12State: () => { weatherAlive: number; weatherKind: string; protocol: string } } }).__NS.r12State());
    expect(weather.weatherAlive).toBeGreaterThan(0);
    expect(weather.weatherKind).toBe("rain");
    expect(weather.protocol).toBe("rush");
    if (info.project.name === "desktop") await shot(page, "r12_biome_weather.png");

    await page.evaluate(() => (window as unknown as { __NS: { stageR12LowHp: () => void } }).__NS.stageR12LowHp());
    await expect(page.locator("#lowHpWarn")).toBeVisible();
    const low = await page.evaluate(() => (window as unknown as { __NS: { r12State: () => { lowHp: boolean } } }).__NS.r12State());
    expect(low.lowHp).toBeTruthy();

    await page.evaluate(() => (window as unknown as { __NS: { stageBossCombo: () => void; breakBossPart: () => void } }).__NS.stageBossCombo());
    const beforeBreak = await page.evaluate(() => (window as unknown as { __NS: { r12State: () => { reticle: number } } }).__NS.r12State());
    expect(beforeBreak.reticle).toBeGreaterThanOrEqual(0);
    await page.evaluate(() => (window as unknown as { __NS: { breakBossPart: () => void } }).__NS.breakBossPart());
    const afterBreak = await page.evaluate(() => (window as unknown as { __NS: { game: { bossParts: { broken?: boolean; part?: string }[] }; r12State: () => { reticle: number } } }).__NS);
    const broken = await page.evaluate(() => (window as unknown as { __NS: { game: { bossParts: { broken?: boolean; part?: string }[] } } }).__NS.game.bossParts.filter((p) => p.broken || p.part === "wreck").length);
    expect(broken).toBeGreaterThanOrEqual(1);
    void afterBreak;

    await expect(page.locator(".formation-minibar .inspect-btn")).toHaveCount(0);
    const weaponChip = page.locator(".formation-minibar .segchip.inspectable").first();
    await expect(weaponChip).toBeVisible();
    await page.evaluate(() => {
      (document.querySelector(".formation-minibar .segchip.inspectable") as HTMLElement | null)?.click();
    });
    await expect(page.locator("#inspectLayer .inspect-card")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.evaluate(() => (window as unknown as { __NS: { stageVictoryMedals: () => void } }).__NS.stageVictoryMedals());
    await expect(page.getByRole("heading", { name: "远征胜利" })).toBeVisible();
    await expect(page.locator(".settle-analytics")).toContainText("伤害构成 Top 3");
    await expect(page.locator(".settle-highlights")).toContainText("最高连击");
    await expect(page.locator(".settle-highlights")).toContainText("擦弹");
    await expect(page.locator(".settle-highlights")).toContainText("赏金");
    await expect(page.locator(".settle-highlights")).toContainText("机关");
    await expect(page.locator(".dmg-share-row").first()).toBeVisible();
    await page.getByRole("button", { name: "同蛇再来一局" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "同蛇再来一局" })).toBeVisible();
    await expect(page.getByRole("button", { name: "返回机库" })).toBeVisible();
    if (info.project.name === "desktop") await shot(page, "r12_settlement_analytics.png");

    await page.getByRole("button", { name: "返回机库" }).click();
    await page.getByRole("button", { name: "每日挑战" }).click();
    await page.getByRole("button", { name: "开始今日挑战" }).click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(180);
    await page.keyboard.press("KeyP");
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    await expect(page.locator(".pause-daily .pause-daily-tag")).toHaveCount(2);
    const dailyRun = await page.evaluate(() => (window as unknown as { __NS: { r12State: () => { protocol: string }; get: () => { run: { daily: boolean } } } }).__NS);
    expect((await page.evaluate(() => (window as unknown as { __NS: { get: () => { run: { daily: boolean; protocol: string } } } }).__NS.get())).run.daily).toBeTruthy();
    expect((await page.evaluate(() => (window as unknown as { __NS: { get: () => { run: { protocol: string } } } }).__NS.get())).run.protocol).toBe("standard");
    void dailyRun;

    await assertClean(page, errors, notFound);
  });

  test("R13 Boss 深水、补给站双端、全弹窗与 164 资源", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator("#protocolBar .protocol-ico")).toHaveCount(4);
    if (info.project.name === "desktop" || info.project.name === "mobile-portrait") {
      const overflow = await page.evaluate(() => ({
        doc: document.documentElement.scrollHeight <= document.documentElement.clientHeight + 1,
        overlay: document.getElementById("overlay")!.scrollHeight <= document.getElementById("overlay")!.clientHeight + 1,
      }));
      expect(overflow.doc || overflow.overlay).toBeTruthy();
    }

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBe(164);
    expect(webps).toEqual(expect.arrayContaining([
      "webp/medals/proto_standard.webp",
      "webp/medals/proto_rush.webp",
      "webp/medals/proto_firepower.webp",
      "webp/medals/proto_tactical.webp",
      "webp/vfx/boss_weakpoint_reticle.webp",
    ]));
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);
    await waitAssets(page);
    const sources = await page.evaluate(() => (window as unknown as { __NS: { fileAssets: () => string[] } }).__NS.fileAssets());
    expect(sources).toEqual(expect.arrayContaining(["medals/proto_standard", "medals/proto_rush", "vfx/boss_weakpoint_reticle"]));

    const openClose = async (open: () => Promise<void>, heading: string) => {
      await open();
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      const box = await page.locator(".panel").first().boundingBox();
      const vp = page.viewportSize()!;
      expect(box).toBeTruthy();
      expect(box!.x).toBeGreaterThanOrEqual(-1);
      expect(box!.y).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 2);
      await page.getByRole("button", { name: /返回/ }).click();
      await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    };
    await openClose(() => page.getByRole("button", { name: "进化图鉴" }).click(), "进化图鉴");
    await openClose(() => page.getByRole("button", { name: "成就勋章" }).click(), "成就勋章");
    await page.getByRole("button", { name: "设置" }).click();
    await expect(page.getByRole("heading", { name: "设置" })).toBeVisible();
    await expect(page.getByText("平滑稳走位 / 敏捷快回转")).toBeVisible();
    if (info.project.name === "desktop") {
      await expect(page.locator(".settings-panel .ctrl-help.desk-help")).toContainText("WASD/鼠标 转向");
      await expect(page.locator(".settings-panel .ctrl-help.touch-help")).toBeHidden();
    } else {
      await expect(page.locator(".settings-panel .ctrl-help.touch-help")).toBeVisible();
      await expect(page.locator(".settings-panel .ctrl-help.touch-help")).not.toContainText("WASD");
      await expect(page.locator(".settings-panel .ctrl-help.touch-help")).not.toContainText("Space");
      await expect(page.locator(".settings-panel .ctrl-help.desk-help")).toBeHidden();
    }
    await page.getByRole("button", { name: /返回/ }).click();
    await page.getByRole("button", { name: "每日挑战" }).click();
    await expect(page.getByRole("heading", { name: "每日远征" })).toBeVisible();
    const dailyBox = await page.locator(".daily-panel, .panel").first().boundingBox();
    expect(dailyBox).toBeTruthy();
    await page.getByRole("button", { name: /返回/ }).click();

    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(220);
    await page.evaluate(() => (window as unknown as { __NS: { stageBossCombo: () => void } }).__NS.stageBossCombo());
    await expect(page.locator(".boss-hud")).toBeVisible();
    await expect(page.locator(".boss-part").first()).toBeVisible();
    const reticle = await page.evaluate(() => (window as unknown as { __NS: { r12State: () => { reticle: number } } }).__NS.r12State());
    expect(reticle.reticle).toBeGreaterThanOrEqual(0);
    const hudOverlap = await page.evaluate(() => {
      const boss = document.querySelector(".boss-hud")?.getBoundingClientRect();
      const pause = document.querySelector("#pauseBtn")?.getBoundingClientRect();
      if (!boss || !pause) return false;
      return boss.x < pause.x + pause.width && boss.x + boss.width > pause.x && boss.y < pause.y + pause.height && boss.y + boss.height > pause.y;
    });
    expect(hudOverlap).toBeFalsy();
    if (info.project.name === "desktop") await shot(page, "r13_boss_combat.png");

    await page.keyboard.press("KeyP");
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    if (info.project.name === "desktop") {
      await expect(page.locator(".pause-panel .ctrl-help.desk-help")).toContainText("Esc 暂停");
    } else {
      await expect(page.locator(".pause-panel .ctrl-help.touch-help")).toContainText("左摇杆转向");
      await expect(page.locator(".pause-panel .ctrl-help.desk-help")).toBeHidden();
    }
    await page.getByRole("button", { name: /继续/ }).click();

    await page.evaluate(() => (window as unknown as { __NS: { skipToShop: () => void } }).__NS.skipToShop());
    await expect(page.getByRole("heading", { name: "中央补给站" })).toBeVisible();
    if (info.project.name === "desktop") {
      await page.setViewportSize({ width: 1280, height: 720 });
      const next = await page.getByRole("button", { name: /开始下一波/ }).boundingBox();
      expect(next).toBeTruthy();
      expect(next!.y + next!.height).toBeLessThanOrEqual(720);
    }
    if (info.project.name === "mobile-portrait") {
      const buy = page.locator(".shop-offer .buy-btn").first();
      await expect(buy).toBeVisible();
      await buy.click({ trial: true });
      await shot(page, "r13_depot_mobile.png");
    }

    await page.evaluate(() => (window as unknown as { __NS: { forceSettle: () => void } }).__NS.forceSettle());
    await expect(page.getByRole("heading", { name: "远征结束" })).toBeVisible();
    if (info.project.name === "desktop") {
      await page.setViewportSize({ width: 1280, height: 720 });
      const retry = await page.getByRole("button", { name: /同蛇再来一局/ }).boundingBox();
      const hangar = await page.getByRole("button", { name: "返回机库" }).boundingBox();
      expect(retry).toBeTruthy();
      expect(hangar).toBeTruthy();
      expect(retry!.y + retry!.height).toBeLessThanOrEqual(720);
      expect(hangar!.y + hangar!.height).toBeLessThanOrEqual(720);
      await expect(page.locator(".settle-col-left")).toBeVisible();
      await expect(page.locator(".settle-col-right")).toBeVisible();
    }

    await assertClean(page, errors, notFound);
  });

  test("R14 切屏暂停、复制战报、协议摘要、首页零溢出与 164 资源", async ({ page }, info) => {
    const errors: string[] = [];
    const notFound: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() === 404) notFound.push(res.url());
    });
    page.on("requestfailed", (req) => {
      notFound.push(`${req.url()} ${req.failure()?.errorText || "failed"}`);
    });

    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await expect(page.locator(".snake-role").first()).toBeVisible();
    await expect(page.locator("#protocolBrief")).toBeVisible();
    await page.locator('#protocolBar [data-arg="rush"]').click();
    await expect(page.locator('#protocolBar [data-arg="rush"]')).toHaveClass(/sel/);
    await expect(page.locator("#protocolBrief")).toContainText("撞击伤+60%");
    await expect(page.locator("#protocolBrief")).toContainText("射速-10%");
    if (info.project.name === "mobile-portrait") {
      await expect(page.locator(".protocol-kicker-short")).toBeVisible();
      await expect(page.locator(".protocol-kicker-short")).toHaveText("协议");
      const capH = await page.locator("#protocolBar .protocol-cap").first().evaluate((el) => el.getBoundingClientRect().height);
      expect(capH).toBeGreaterThanOrEqual(32);
    }
    if (info.project.name === "desktop" || info.project.name === "mobile-portrait") {
      const overflow = await page.evaluate(() => ({
        doc: document.documentElement.scrollHeight <= document.documentElement.clientHeight,
        overlay: document.getElementById("overlay")!.scrollHeight <= document.getElementById("overlay")!.clientHeight,
        menu: document.querySelector(".menu-panel")!.scrollHeight <= document.querySelector(".menu-panel")!.clientHeight,
      }));
      expect(overflow.doc).toBeTruthy();
      expect(overflow.overlay || overflow.menu).toBeTruthy();
    }
    if (info.project.name === "desktop") await shot(page, "r14_home_protocol_brief.png");
    if (info.project.name === "mobile-portrait") await shot(page, "r14_home_mobile.png");

    const manifest = await page.evaluate(async () => {
      const res = await fetch("assets/present.json");
      return (await res.json()) as string[];
    });
    const webps = manifest.filter((p) => p.endsWith(".webp"));
    expect(webps.length).toBe(164);
    const loaded = await page.evaluate(async (paths) => {
      const out: Record<string, number> = {};
      for (const p of paths) out[p] = (await fetch("assets/" + p)).status;
      return out;
    }, webps);
    for (const p of webps) expect(loaded[p], p).toBe(200);

    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(220);
    await page.keyboard.down("KeyD");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    const hiddenState = await page.evaluate(() => (window as unknown as { __NS: { get: () => { state: string }; r14State: () => { pausedByHide: boolean; keys: string[]; dashing: boolean } } }).__NS);
    expect((await page.evaluate(() => (window as unknown as { __NS: { get: () => { state: string } } }).__NS.get())).state).toBe("pause");
    expect((await page.evaluate(() => (window as unknown as { __NS: { r14State: () => { pausedByHide: boolean; keys: string[]; dashing: boolean } } }).__NS.r14State())).pausedByHide).toBeTruthy();
    expect((await page.evaluate(() => (window as unknown as { __NS: { r14State: () => { keys: string[] } } }).__NS.r14State())).keys).toEqual([]);
    void hiddenState;
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.getByRole("heading", { name: "暂停" })).toBeVisible();
    expect((await page.evaluate(() => (window as unknown as { __NS: { get: () => { state: string } } }).__NS.get())).state).toBe("pause");
    await page.keyboard.up("KeyD");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "暂停" })).toHaveCount(0);
    expect((await page.evaluate(() => (window as unknown as { __NS: { get: () => { state: string } } }).__NS.get())).state).toBe("play");

    await page.evaluate(() => (window as unknown as { __NS: { forceRam: () => void } }).__NS.forceRam());
    await expect(page.locator("#r14Toast")).toContainText("冲刺撞击！");
    await page.evaluate(() => (window as unknown as { __NS: { forceGrazeToast: () => void; forceGizmoToast: () => void } }).__NS.forceGrazeToast());
    await page.evaluate(() => (window as unknown as { __NS: { stageBossCombo: () => void; forceBossWarn: (k?: number) => void } }).__NS.forceBossWarn(0));
    const warn = await page.evaluate(() => (window as unknown as { __NS: { r14State: () => { toast: string; toastKind: string } } }).__NS.r14State());
    expect(warn.toast.includes("撞击") || warn.toast.includes("WARNING") || warn.toast.includes("擦弹") || warn.toast.includes("机关")).toBeTruthy();
    await page.evaluate(() => (window as unknown as { __NS: { stageBossP2: () => void } }).__NS.stageBossP2());
    const p2 = await page.evaluate(() => (window as unknown as { __NS: { r14State: () => { p2CueShown: boolean } } }).__NS.r14State());
    expect(p2.p2CueShown).toBeTruthy();
    await page.evaluate(() => (window as unknown as { __NS: { stageBossP2: () => void } }).__NS.stageBossP2());
    expect((await page.evaluate(() => (window as unknown as { __NS: { r14State: () => { p2CueShown: boolean } } }).__NS.r14State())).p2CueShown).toBeTruthy();

    await page.setViewportSize({
      width: info.project.name === "mobile-portrait" ? 390 : info.project.name === "mobile-landscape" ? 844 : 1280,
      height: info.project.name === "mobile-portrait" ? 844 : info.project.name === "mobile-landscape" ? 390 : 720,
    });
    const view = await page.evaluate(() => (window as unknown as { __NS: { r14State: () => { viewW: number; viewH: number } } }).__NS.r14State());
    expect(view.viewW).toBeGreaterThan(0);
    expect(view.viewH).toBeGreaterThan(0);

    await page.evaluate(() => (window as unknown as { __NS: { forceSettle: () => void } }).__NS.forceSettle());
    await expect(page.getByRole("heading", { name: "远征结束" })).toBeVisible();
    await expect(page.getByRole("button", { name: "复制战报" })).toBeVisible();
    if (info.project.name === "desktop") {
      const copyBox = await page.getByRole("button", { name: "复制战报" }).boundingBox();
      expect(copyBox).toBeTruthy();
      expect(copyBox!.y + copyBox!.height).toBeLessThanOrEqual(720);
      await shot(page, "r14_settlement_copy.png");
    }
    await page.getByRole("button", { name: "复制战报" }).click();
    await expect(page.getByRole("button", { name: "已复制" })).toBeVisible();
    const report = await page.evaluate(() => (window as unknown as { __NS: { r14State: () => { report: string } } }).__NS.r14State().report);
    expect(report).toContain("模式 ");
    expect(report).toContain("机甲蛇 ");
    expect(report).toContain("核心协议 ");
    expect(report).toContain("Top 3 武器占比 ");
    expect(/\p{Extended_Pictographic}/u.test(report)).toBeFalsy();

    await assertClean(page, errors, notFound);
  });

  test("R16 触屏点选升级卡生效", async ({ page }, info) => {
    test.skip(info.project.name === "desktop", "仅竖屏与横屏触屏项目");
    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await page.locator(".start-btn").tap();
    await page.getByRole("button", { name: "开始" }).tap();
    await page.waitForTimeout(280);
    await page.evaluate(() => (window as unknown as { __NS: { openLevelUp: () => void } }).__NS.openLevelUp());
    await expect(page.getByRole("heading", { name: "升级" })).toBeVisible();
    await expect(page.locator("#touch")).toBeHidden();
    const before = await page.evaluate(() => {
      const run = (window as unknown as { __NS: { get: () => { run: { segs: { weaponId: string | null; weaponLv: number }[]; perks: Record<string, number> } } } }).__NS.get().run;
      return JSON.stringify({ segs: run.segs.map((s) => [s.weaponId, s.weaponLv]), perks: run.perks });
    });
    const card = page.locator(".lv-card").first();
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    expect(box).toBeTruthy();
    await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.waitForTimeout(220);
    const after = await page.evaluate(() => {
      const snap = (window as unknown as { __NS: { get: () => { state: string; run: { segs: { weaponId: string | null; weaponLv: number }[]; perks: Record<string, number> } } } }).__NS.get();
      return {
        state: snap.state,
        overlayHidden: document.getElementById("overlay")!.classList.contains("hidden"),
        heading: document.querySelector("#overlay h2")?.textContent || "",
        snap: JSON.stringify({ segs: snap.run.segs.map((s) => [s.weaponId, s.weaponLv]), perks: snap.run.perks }),
      };
    });
    expect(after.snap).not.toBe(before);
    expect(after.heading === "升级" && !after.overlayHidden).toBeFalsy();
    if (info.project.name === "mobile-portrait") await shot(page, "r16_portrait_levelup_tapped.png");
    if (info.project.name === "mobile-landscape") await shot(page, "r16_landscape_levelup_tapped.png");
  });

  test("R16.1 拖动摇杆保持时第二指可点选升级卡", async ({ page }, info) => {
    test.skip(info.project.name === "desktop", "仅竖屏与横屏触屏项目");
    await startTouchFight(page);
    const stick = await centerOf(page, "#stick");
    const hold = { id: 1, x: stick.x, y: stick.y };
    await cdpTouch(page, "touchStart", [hold]);
    const dragged = { id: 1, x: stick.x + 28, y: stick.y - 18 };
    await cdpTouch(page, "touchMove", [dragged]);
    await page.evaluate(() => (window as unknown as { __NS: { openLevelUp: () => void } }).__NS.openLevelUp());
    await expect(page.getByRole("heading", { name: "升级" })).toBeVisible();
    const before = await choiceSnapshot(page);
    const card = await centerOf(page, ".lv-card");
    const tap = { id: 2, x: card.x, y: card.y };
    await cdpTouch(page, "touchStart", [dragged, tap]);
    await cdpTouch(page, "touchEnd", [tap]);
    await page.waitForTimeout(220);
    const after = await choiceSnapshot(page);
    expect(after.heading === "升级" && !after.overlayHidden, "升级弹窗应关闭").toBeFalsy();
    expect(after.build).not.toBe(before.build);
    await cdpTouch(page, "touchEnd", [dragged]);
    if (info.project.name === "mobile-portrait") await shot(page, "r16_portrait_stick_hold_choice.png");
    if (info.project.name === "mobile-landscape") await shot(page, "r16_landscape_stick_hold_choice.png");
  });

  test("R16.1 触屏点选回归：单指、抖动、旁路按住、滑动不选", async ({ page }, info) => {
    test.skip(info.project.name === "desktop", "仅竖屏与横屏触屏项目");

    async function openLevel() {
      await page.evaluate(() => (window as unknown as { __NS: { openLevelUp: () => void } }).__NS.openLevelUp());
      await expect(page.getByRole("heading", { name: "升级" })).toBeVisible();
    }

    async function expectLevelPicked(before: Awaited<ReturnType<typeof choiceSnapshot>>) {
      await page.waitForTimeout(220);
      const after = await choiceSnapshot(page);
      expect(after.build).not.toBe(before.build);
      expect(after.heading === "升级" && !after.overlayHidden).toBeFalsy();
    }

    await startTouchFight(page);
    await openLevel();
    let before = await choiceSnapshot(page);
    let card = await centerOf(page, ".lv-card");
    await cdpTouch(page, "touchStart", [{ id: 2, x: card.x, y: card.y }]);
    await cdpTouch(page, "touchEnd", [{ id: 2, x: card.x, y: card.y }]);
    await expectLevelPicked(before);

    await startTouchFight(page);
    await openLevel();
    before = await choiceSnapshot(page);
    card = await centerOf(page, ".lv-card");
    await cdpTouch(page, "touchStart", [{ id: 2, x: card.x, y: card.y }]);
    await cdpTouch(page, "touchMove", [{ id: 2, x: card.x + 6, y: card.y }]);
    await cdpTouch(page, "touchEnd", [{ id: 2, x: card.x + 6, y: card.y }]);
    await expectLevelPicked(before);

    await startTouchFight(page);
    await openLevel();
    before = await choiceSnapshot(page);
    card = await centerOf(page, ".lv-card");
    await cdpTouch(page, "touchStart", [{ id: 2, x: card.x, y: card.y }]);
    await cdpTouch(page, "touchMove", [{ id: 2, x: card.x + 14, y: card.y }]);
    await cdpTouch(page, "touchEnd", [{ id: 2, x: card.x + 14, y: card.y }]);
    await expectLevelPicked(before);

    await startTouchFight(page);
    const stick = await centerOf(page, "#stick");
    await cdpTouch(page, "touchStart", [{ id: 1, x: stick.x, y: stick.y }]);
    await openLevel();
    before = await choiceSnapshot(page);
    card = await centerOf(page, ".lv-card");
    await cdpTouch(page, "touchStart", [
      { id: 1, x: stick.x, y: stick.y },
      { id: 2, x: card.x, y: card.y },
    ]);
    await cdpTouch(page, "touchEnd", [{ id: 2, x: card.x, y: card.y }]);
    await expectLevelPicked(before);
    await cdpTouch(page, "touchEnd", [{ id: 1, x: stick.x, y: stick.y }]);

    await startTouchFight(page);
    const boost = await centerOf(page, "#boostBtn");
    await cdpTouch(page, "touchStart", [{ id: 1, x: boost.x, y: boost.y }]);
    await openLevel();
    before = await choiceSnapshot(page);
    card = await centerOf(page, ".lv-card");
    await cdpTouch(page, "touchStart", [
      { id: 1, x: boost.x, y: boost.y },
      { id: 2, x: card.x, y: card.y },
    ]);
    await cdpTouch(page, "touchEnd", [{ id: 2, x: card.x, y: card.y }]);
    await expectLevelPicked(before);
    await cdpTouch(page, "touchEnd", [{ id: 1, x: boost.x, y: boost.y }]);

    await startTouchFight(page);
    const empty = { id: 1, x: 195, y: 280 };
    await cdpTouch(page, "touchStart", [empty]);
    await openLevel();
    before = await choiceSnapshot(page);
    card = await centerOf(page, ".lv-card");
    await cdpTouch(page, "touchStart", [empty, { id: 2, x: card.x, y: card.y }]);
    await cdpTouch(page, "touchEnd", [{ id: 2, x: card.x, y: card.y }]);
    await expectLevelPicked(before);
    await cdpTouch(page, "touchEnd", [empty]);

    await startTouchFight(page);
    await openLevel();
    before = await choiceSnapshot(page);
    card = await centerOf(page, ".lv-card");
    await cdpTouch(page, "touchStart", [{ id: 2, x: card.x, y: card.y }]);
    await cdpTouch(page, "touchMove", [{ id: 2, x: card.x + 28, y: card.y + 8 }]);
    await cdpTouch(page, "touchEnd", [{ id: 2, x: card.x + 28, y: card.y + 8 }]);
    await page.waitForTimeout(220);
    const swiped = await choiceSnapshot(page);
    expect(swiped.heading).toBe("升级");
    expect(swiped.overlayHidden).toBeFalsy();
    expect(swiped.build).toBe(before.build);
  });

  test("盘踞挡弹、松开出击，破盾后要重新按", async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const touch = info.project.name !== "desktop";
    type Rig = {
      state: string;
      waveDur: number;
      bullets: { enemy?: boolean }[];
      enemies: unknown[];
      input: { mouseX: number };
      coil: { s: { phase: string; hp: number; charge: number; blocked: number }; aim: number };
      run: { segs: { x: number; y: number; hp: number }[] };
      spawnBullet: (x: number, y: number, a: number, o: object) => void;
    };
    const rig = <T>(fn: (g: Rig) => T) => page.evaluate(`(${fn.toString()})(window.__NS.game)`) as Promise<T>;
    const phase = () => rig((g) => g.coil.s.phase);
    if (touch) await startTouchFight(page);
    else {
      await openGame(page);
      await page.locator(".start-btn").click();
      await page.getByRole("button", { name: "开始" }).click();
      await page.waitForTimeout(280);
    }
    await rig((g) => {
      g.waveDur = 9999;
      g.enemies = [];
    });
    const btn = touch ? await centerOf(page, "#coilBtn") : { x: 0, y: 0 };
    const stick = touch ? await centerOf(page, "#stick") : { x: 0, y: 0 };
    const press = async () => {
      if (!touch) return page.mouse.down();
      await cdpTouch(page, "touchStart", [{ id: 2, x: btn.x, y: btn.y }]);
    };
    const release = async () => {
      if (!touch) return page.mouse.up();
      await cdpTouch(page, "touchEnd", [{ id: 2, x: btn.x, y: btn.y }]);
    };
    if (!touch) await page.mouse.move(1100, 360);
    await press();
    await expect.poll(phase).toBe("hold");
    if (touch) {
      const both = (dx: number) => [
        { id: 2, x: btn.x, y: btn.y },
        { id: 1, x: stick.x + dx, y: stick.y },
      ];
      await cdpTouch(page, "touchStart", both(0));
      await cdpTouch(page, "touchMove", both(40));
    }
    await rig((g) => {
      g.enemies = [];
      const h = g.run.segs[0];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.spawnBullet(h.x + Math.cos(a) * 200, h.y + Math.sin(a) * 200, a + Math.PI, { spd: 260, dmg: 4, r: 6, color: "#ff4d9a", alpha: 1, life: 3, enemy: true });
      }
    });
    await expect.poll(() => rig((g) => g.coil.s.blocked)).toBeGreaterThanOrEqual(6);
    await expect.poll(() => rig((g) => Math.abs(g.coil.aim))).toBeLessThan(0.35);
    const from = await rig((g) => g.run.segs[0].x);
    await release();
    await expect.poll(phase).toBe("idle");
    expect((await rig((g) => g.run.segs[0].x)) - from).toBeGreaterThan(150);

    await expect.poll(() => rig((g) => ((g.coil.s.hp = 1), (g.enemies = []), g.coil.s.phase))).toBe("idle");
    await page.waitForTimeout(700);
    await press();
    await expect.poll(phase).toBe("hold");
    await rig((g) => {
      g.coil.s.hp = 0.01;
    });
    await expect.poll(phase).toBe("broken");
    await expect.poll(phase).toBe("idle");
    await rig((g) => {
      g.coil.s.hp = 1;
    });
    await page.waitForTimeout(700);
    expect(await phase()).toBe("idle");
    await release();
    await press();
    await expect.poll(phase).toBe("hold");
    await release();
    expect(errors).toEqual([]);
  });

  test("山洞挡弹，久留会被炸口放烟，岩体冲不碎", async ({ page }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (info.project.name !== "desktop") await startTouchFight(page);
    else {
      await page.goto("/");
      await page.locator(".start-btn").click();
      await page.getByRole("button", { name: "开始" }).click();
      await page.waitForTimeout(280);
    }
    const got = (await page.evaluate(`(() => {
      const g = window.__NS.game;
      g.app.ticker.stop();
      g.waveDur = 9999;
      let want = 0;
      g.input.desiredHeading = () => want;
      const step = (sec, each) => {
        for (let i = 0; i < sec * 60; i++) {
          g.enemies = [];
          each?.();
          g.updatePlay(1 / 60);
        }
      };
      const h = g.run.segs[0];
      const put = (x, y, a) => {
        h.x = x;
        h.y = y;
        g.run.heading = want = a;
        g.resetTrail();
      };
      const c = g.terrain.caves[0];
      const room = c.nodes.reduce((a, b) => (b.r > a.r ? b : a));
      put(room.x, room.y, 0);
      g.run.segs.forEach((s) => (s.hp = s.maxHp = 9999));
      const hp = () => g.run.segs.reduce((n, s) => n + s.hp, 0);
      const circle = () => { want = g.run.heading + 0.6; };
      const before = hp();
      step(2, () => {
        circle();
        if (g.bullets.length < 20) g.spawnBullet(room.x + 300, room.y, Math.PI, { spd: 300, dmg: 9, r: 6, color: "#f49", alpha: 1, life: 3, enemy: true });
      });
      const shot = before - hp();
      g.bullets = [];
      step(4.2, circle);
      const plugged = c.mouths.filter((m) => m.plugged).length;
      const open = c.mouths.length - plugged;
      const early = c.gasT;
      step(2.5, circle);
      const gas = c.gasT;
      const inside = !!g.tactics.cave;
      const rock = g.terrain.rocks.find((r) => r.kind === "cover");
      const w = rock.walls[0];
      const n = g.terrain.walls.filter((q) => q.indestructible).length;
      put(w.x - 120, w.y + w.h / 2, 0);
      g.input.dashing = true;
      let deep = 1e9;
      step(1, () => { want = 0; g.run.energy = 100; const q = Math.min(w.round || 0, w.w / 2); deep = Math.min(deep, Math.hypot(h.x - Math.max(w.x + q, Math.min(w.x + w.w - q, h.x)), h.y - Math.max(w.y + q, Math.min(w.y + w.h - q, h.y))) - q); });
      g.input.dashing = false;
      return { shot, plugged, open, early, gas, inside, deep, kept: g.terrain.walls.filter((q) => q.indestructible).length === n };
    })()`)) as { shot: number; plugged: number; open: number; early: number; gas: number; inside: boolean; deep: number; kept: boolean };
    expect(got.shot).toBe(0);
    expect(got.plugged).toBe(1);
    expect(got.open).toBeGreaterThanOrEqual(1);
    expect(got.early).toBe(0);
    expect(got.inside).toBe(true);
    expect(got.gas).toBeGreaterThan(1);
    expect(got.deep).toBeGreaterThan(15);
    expect(got.kept).toBe(true);
    expect(errors).toEqual([]);
  });

  test("场地下沿盘踞时，蛇头和整个护盾不被控件挡住", async ({ page }, info) => {
    const touch = info.project.name !== "desktop";
    if (touch) await startTouchFight(page);
    else {
      await openGame(page);
      await page.locator(".start-btn").click();
      await page.getByRole("button", { name: "开始" }).click();
      await page.waitForTimeout(280);
    }
    await expect.poll(() => page.evaluate(() => (window as unknown as { __NS: { game: { camPadStale: boolean } } }).__NS.game.camPadStale)).toBe(false);
    for (const x of [48, 1800, 3552]) {
      const seen = await page.evaluate((x) => {
        type Seg = { x: number; y: number; hp: number; maxHp: number };
        const g = (window as unknown as { __NS: { game: Record<string, unknown> } }).__NS.game as unknown as {
          run: { segs: Seg[]; heading: number };
          trail: { reset: (x: number, y: number) => void };
          terrain: { walls: object[] };
          hazards: object[];
          enemies: object[];
          bullets: object[];
          cam: { x: number; y: number };
          camPad: { left: number; right: number; bottom: number };
          coil: { r: number; s: { phase: string; hp: number; cd: number } };
          input: { coiling: boolean; coilBy: string };
          viewW: number;
          viewH: number;
          zoom: number;
          syncBody: () => void;
          updatePlay: (dt: number) => void;
        };
        // 旧版长蛇超出当前容量，也应完整显示。
        for (let id = g.run.segs.length; id < 28; id++) {
          const seg = { ...g.run.segs[2], id: 500 + id };
          g.run.segs.push(seg);
        }
        g.terrain.walls = [];
        g.hazards = [];
        const h = g.run.segs[0];
        h.x = x;
        h.y = 2352;
        g.run.heading = Math.PI / 2;
        g.trail.reset(h.x, h.y);
        g.syncBody();
        g.coil.s.hp = 1;
        g.coil.s.cd = 0;
        g.input.coilBy = "key";
        g.input.coiling = true;
        for (let i = 0; i < 100; i++) {
          g.enemies = [];
          g.bullets = [];
          g.updatePlay(1 / 60);
        }
        const phase = g.coil.s.phase;
        const cx = (h.x - g.cam.x) * g.zoom + g.viewW / 2;
        const cy = (h.y - g.cam.y) * g.zoom + g.viewH / 2;
        const r = g.coil.r * g.zoom;
        const covered = [...document.querySelectorAll("#stick, #skillArc button, .segstrip")]
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return b.width > 0 && Math.hypot(Math.max(b.left - cx, 0, cx - b.right), Math.max(b.top - cy, 0, cy - b.bottom)) < r;
          })
          .map((el) => el.id || el.className);
        g.input.coiling = false;
        for (let i = 0; i < 60; i++) g.updatePlay(1 / 60);
        return { phase, covered, onScreen: cx - r >= 0 && cx + r <= g.viewW && cy - r >= 0 && cy + r <= g.viewH, pad: g.camPad };
      }, x);
      expect(seen.phase).toBe("hold");
      expect(seen.onScreen).toBe(true);
      if (touch) expect(seen.covered, `x=${x}`).toEqual([]);
      else expect(seen.pad).toEqual({ left: 0, right: 0, bottom: 0 });
    }
  });

  test("操作提示和短提示让开蛇和护盾，互不重叠，也不盖住控件", async ({ page }, info) => {
    const touch = info.project.name !== "desktop";
    if (touch) await startTouchFight(page);
    else {
      await openGame(page);
      await page.locator(".start-btn").click();
      await page.getByRole("button", { name: "开始" }).click();
      await page.waitForTimeout(280);
    }
    await expect.poll(() => page.evaluate(() => (window as unknown as { __NS: { game: { camPadStale: boolean } } }).__NS.game.camPadStale)).toBe(false);
    const spots = [48, 1800, 3552].flatMap((x) => [48, 1200, 2352].flatMap((y) => [false, true].map((coil) => ({ x, y, coil }))));
    for (const spot of spots) {
      const seen = await page.evaluate(({ x, y, coil }) => {
        type Seg = { x: number; y: number; radius: number };
        type Box = { left: number; right: number; top: number; bottom: number };
        const g = (window as unknown as { __NS: { game: Record<string, unknown> } }).__NS.game as unknown as {
          run: { segs: Seg[]; heading: number };
          trail: { reset: (x: number, y: number) => void };
          terrain: { walls: object[]; caves: object[] };
          hazards: object[];
          enemies: object[];
          bullets: object[];
          cam: { x: number; y: number };
          coil: { r: number; s: { phase: string; hp: number; cd: number } };
          input: { coiling: boolean; coilBy: string };
          combatToasts: object;
          minimapOpen: boolean;
          viewW: number;
          viewH: number;
          zoom: number;
          syncBody: () => void;
          updatePlay: (dt: number) => void;
          tickGuideBar: () => void;
          tickR14: () => void;
          syncMicroGuide: () => void;
          syncCombatToastDom: () => void;
          pushCombatToast: (kind: string, text: string) => void;
          showBanner: (text: string) => void;
          renderHud: () => void;
        };
        g.tickGuideBar = () => g.syncMicroGuide();
        g.tickR14 = () => g.syncCombatToastDom();
        g.minimapOpen = true;
        // 旧版长蛇超出当前容量，也应完整显示。
        for (let id = g.run.segs.length; id < 28; id++) {
          const seg = { ...g.run.segs[2], id: 500 + id };
          g.run.segs.push(seg);
        }
        g.terrain.walls = [];
        g.terrain.caves = [];
        const step = (n: number) => {
          for (let i = 0; i < n; i++) {
            g.enemies = [];
            g.bullets = [];
            g.hazards = [];
            g.updatePlay(1 / 60);
          }
        };
        const h = g.run.segs[0];
        h.x = x;
        h.y = y;
        g.run.heading = y < 1200 ? -Math.PI / 2 : Math.PI / 2;
        g.trail.reset(h.x, h.y);
        g.syncBody();
        g.coil.s.hp = 1;
        g.coil.s.cd = 0;
        g.input.coilBy = "key";
        g.input.coiling = coil;
        step(coil ? 100 : 30);
        g.combatToasts = { current: null, pending: [] };
        g.syncCombatToastDom();
        g.pushCombatToast("cave", "洞里打不着；圈满之前从另一头出去，待久了洞口会被炸");
        g.showBanner("毒烟灌进来了，从另一头出去");
        g.renderHud();
        const cx = (h.x - g.cam.x) * g.zoom + g.viewW / 2;
        const cy = (h.y - g.cam.y) * g.zoom + g.viewH / 2;
        const r = (coil ? g.coil.r : h.radius) * g.zoom;
        const rect = (el: Element): Box => el.getBoundingClientRect();
        const hints = ["microGuide", "r14Toast"].map((id) => document.getElementById(id)!);
        const [a, b] = hints.map(rect);
        const hit = (p: Box, q: Box) => p.left < q.right && p.right > q.left && p.top < q.bottom && p.bottom > q.top;
        const chrome = [...document.querySelectorAll(".hud-tl, .hud-tc, .banner-line, .minimap, .hud-tr, .segstrip, #stick, #skillArc button")];
        const out = {
          phase: g.coil.s.phase,
          shown: hints.every((el) => !el.classList.contains("hidden")),
          inView: [a, b].every((q) => q.left >= 0 && q.top >= 0 && q.right <= g.viewW && q.bottom <= g.viewH),
          stacked: hit(a, b),
          onSnake: [a, b].map((q) => Math.hypot(Math.max(q.left - cx, 0, cx - q.right), Math.max(q.top - cy, 0, cy - q.bottom)) < r),
          onChrome: chrome.filter((el) => rect(el).right > rect(el).left && [a, b].some((q) => hit(q, rect(el)))).map((el) => el.id || el.className),
          inline: hints.map((el) => el.style.left + el.style.top + el.style.bottom + el.style.transform + el.style.width + el.style.maxWidth),
        };
        g.input.coiling = false;
        step(60);
        return out;
      }, spot);
      const at = JSON.stringify(spot);
      expect(seen.shown, at).toBe(true);
      if (spot.coil) expect(seen.phase, at).toBe("hold");
      if (touch) expect(seen, at).toMatchObject({ inView: true, stacked: false, onSnake: [false, false], onChrome: [] });
      else expect(seen.inline, at).toEqual(["", ""]);
    }
  });

  test("芯片背包装满后地雷击杀首领，画面不会卡死", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "仅桌面项目");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await openGame(page);
    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(280);
    await page.evaluate(() => {
      type Foe = { boss?: boolean; x: number; y: number; hp: number; armT?: number };
      const g = (window as unknown as { __NS: { game: Record<string, unknown> } }).__NS.game as {
        run: { wave: number; chips: string[]; chipBag: Record<string, number>; runT: number };
        enemies: Foe[];
        zones: object[];
        state: string;
        phase: string;
        spawnBoss: (n: number) => void;
        skipBossCutin?: () => void;
      };
      const all = ["ram_volley", "ram_breaker", "ram_siphon", "ram_shock", "last_stand", "heavy_shield", "auto_nanobot", "explode_normal", "quick_reboot", "subgun_pierce", "early_fuse", "overclock_amp", "tail_blade", "bounty_magnet", "dash_emp", "apple_surge", "synergy_boost", "ult_refund", "blast_core", "cryo_core", "heat_core", "arc_core", "kinetic_core", "edge_core"];
      g.run.chipBag = Object.fromEntries(all.map(id => [id, 3]));
      g.run.chips = all.slice(0, 1);
      g.run.wave = 4;
      g.enemies = [];
      g.spawnBoss(0);
      g.skipBossCutin?.();
      g.state = "play";
      const boss = g.enemies.find((e) => e.boss)!;
      boss.hp = 1;
      boss.armT = 0;
      for (let k = 0; k < 4; k++) g.zones.push({ x: boss.x, y: boss.y, r: 60, t: 5, dps: 0, color: "#fff", kind: "mine:99999" });
    });
    const game = (key: "phase" | "time") => page.evaluate((k) => (window as unknown as { __NS: { game: Record<string, unknown> } }).__NS.game[k], key);
    await expect.poll(() => game("phase")).toBe("rest");
    const t0 = (await game("time")) as number;
    await expect.poll(async () => ((await game("time")) as number) > t0).toBe(true);
    expect(errors).toEqual([]);
  });

  test("R16.1 桌面鼠标点击与键盘 1/2/3 仍可选卡", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "仅桌面项目");
    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(280);
    await page.evaluate(() => (window as unknown as { __NS: { openLevelUp: () => void } }).__NS.openLevelUp());
    await expect(page.getByRole("heading", { name: "升级" })).toBeVisible();
    const before = await choiceSnapshot(page);
    await page.locator(".lv-card").first().click();
    await page.waitForTimeout(180);
    let after = await choiceSnapshot(page);
    expect(after.build).not.toBe(before.build);
    expect(after.heading === "升级" && !after.overlayHidden).toBeFalsy();

    await page.evaluate(() => (window as unknown as { __NS: { openLevelUp: () => void } }).__NS.openLevelUp());
    await expect(page.getByRole("heading", { name: "升级" })).toBeVisible();
    const beforeKey = await choiceSnapshot(page);
    await page.keyboard.press("Digit2");
    await page.waitForTimeout(180);
    after = await choiceSnapshot(page);
    expect(after.build).not.toBe(beforeKey.build);
    expect(after.heading === "升级" && !after.overlayHidden).toBeFalsy();
  });

  test("竖屏结算页滑到底后构筑速览最后一行不被吸底按钮遮挡", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile-portrait", "仅竖屏 390×844");
    await page.setViewportSize({ width: 390, height: 844 });
    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(200);
    await page.evaluate(() => (window as unknown as { __NS: { stageDefeatSettle: () => void } }).__NS.stageDefeatSettle());
    await expect(page.getByRole("heading", { name: "远征结束" })).toBeVisible();
    await expect(page.locator(".settle-build")).toContainText("本局构筑速览");
    await page.locator(".settle-panel").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page.waitForTimeout(80);
    const comboRow = page.locator(".settle-build-row").filter({ hasText: "最高 Combo" });
    const lastRow = page.locator(".settle-build-row").last();
    await expect(comboRow).toBeVisible();
    await expect(lastRow).toBeVisible();
    await expect(lastRow).toContainText("赏金合约");
    const comboBox = await comboRow.boundingBox();
    const lastBox = await lastRow.boundingBox();
    const actionsBox = await page.locator(".settle-actions").boundingBox();
    expect(comboBox).toBeTruthy();
    expect(lastBox).toBeTruthy();
    expect(actionsBox).toBeTruthy();
    expect(comboBox!.y + comboBox!.height).toBeLessThanOrEqual(actionsBox!.y + 1);
    expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(actionsBox!.y + 1);
    await shot(page, "p2_portrait_settle_build_bottom.png");
  });

  test("战斗底栏变种角标显示中文简称而不是内部 ID 残片", async ({ page }, info) => {
    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    await page.locator(".start-btn").click();
    await page.getByRole("button", { name: "开始" }).click();
    await page.waitForTimeout(200);
    await page.evaluate(() => (window as unknown as { __NS: { stageBranchHud: () => void } }).__NS.stageBranchHud());
    const badge = page.locator(".segchip .br").first();
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText("跳弹");
    await expect(page.locator(".segstrip")).not.toContainText("Lv.3ce");
    await expect(badge).not.toHaveText(/[A-Za-z]/);
    if (info.project.name === "mobile-portrait") await shot(page, "p2_portrait_branch_hud_zh.png");
    if (info.project.name === "desktop") await shot(page, "p2_desktop_branch_hud_zh.png");
  });

  test("标题页操作提示：桌面键鼠与手机摇杆分流", async ({ page }, info) => {
    await openGame(page);
    await expect(page.getByRole("heading", { name: "霓虹蛇 · 武装远征" })).toBeVisible();
    const help = page.locator(".menu-help").filter({ visible: true });
    if (info.project.name === "desktop") {
      await page.setViewportSize({ width: 1280, height: 720 });
      await expect(help).toContainText("WASD");
      await expect(help).not.toContainText("摇杆");
    } else if (info.project.name === "mobile-portrait") {
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(help).toContainText("摇杆");
      await expect(help).not.toContainText("WASD");
    }
  });
});

