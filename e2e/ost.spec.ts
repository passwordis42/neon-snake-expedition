import { expect, test, type Page } from "@playwright/test";
import { SETTINGS_KEY } from "../src/config/r5";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

async function open(page: Page, mobile: boolean) {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
  const entry = page.locator("button[data-act=ost]");
  if (mobile) await entry.tap();
  else await entry.click();
  const player = page.locator("dialog.ost-player");
  await expect(player).toBeVisible();
  return player;
}

async function playing(page: Page, id: string) {
  await page.waitForFunction(key => {
    const el = document.querySelector<HTMLAudioElement>("dialog.ost-player audio");
    return el?.currentSrc && new URL(el.currentSrc).pathname.endsWith("/audio/ost/" + key + ".mp3")
      && !el.paused && !el.error && el.currentTime > .08;
  }, id);
}

function backgroundTracks(page: Page) {
  return page.evaluate(() => {
    type Playback = { music: { decks: { audio: HTMLAudioElement }[] } };
    const { music } = window.__NS.game.audio as unknown as Playback;
    return music.decks.filter(d => !d.audio.paused && d.audio.currentTime > 0).length;
  });
}

test("首次进入使用音乐 50%、音效 20%，原声试听与机库音乐互斥", async ({page, isMobile}) => {
  const player = await open(page, isMobile);
  await playing(page, "T00");
  expect(await backgroundTracks(page)).toBe(0);
  await expect(player.locator(".ost-volume")).toHaveValue("50");
  await player.locator(".ost-toggle").click();
  const audio = player.locator("audio");
  await expect(audio).toHaveJSProperty("paused", true);
  await player.locator(".ost-seek").fill("3");
  await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeCloseTo(3, 1);
  await player.locator(".ost-volume").fill("17");
  await player.locator(".ost-toggle").click();
  await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeGreaterThan(3);
  expect(await backgroundTracks(page)).toBe(0);
  await player.locator(".ost-back").click();
  await expect(player).toBeHidden();
  await expect.poll(() => backgroundTracks(page)).toBe(1);
  expect(await page.evaluate(() => window.__NS.game.settings)).toMatchObject({ musicVolume: .5, effectsVolume: .2 });
});

test("原声带可按场景查找、切换首领阶段和单曲循环，Esc 退出", async ({page, isMobile}) => {
  const player = await open(page, isMobile);
  const tracks = player.locator(".ost-track:visible");
  await expect(tracks).toHaveCount(25);
  await player.locator(".ost-tabs button").filter({hasText: "首领"}).click();
  await expect(tracks).toHaveCount(10);
  await player.locator('.ost-track[data-id="B01-2"]').click();
  await playing(page, "B01-2");
  await player.locator(".ost-prev").click();
  await playing(page, "B01-1");
  await player.locator(".ost-next").click();
  await playing(page, "B01-2");
  const loop = player.locator(".ost-loop");
  for (const state of [true, false]) {
    await loop.click();
    await expect(loop).toHaveAttribute("aria-pressed", String(state));
    await expect(player.locator("audio")).toHaveJSProperty("loop", state);
  }
  await page.keyboard.press("Escape");
  await expect(player).toBeHidden();
  await expect.poll(() => backgroundTracks(page)).toBe(1);
});

test("已关闭配乐时需手动试听，返回后仍关闭并保留原音量", async ({page, isMobile}) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({
    bgm: false, musicVolume: .36, effectsVolume: .3,
  })), SETTINGS_KEY);
  const player = await open(page, isMobile);
  await expect(player.locator("audio")).toHaveJSProperty("paused", true);
  await player.locator(".ost-toggle").click();
  await playing(page, "T00");
  await player.locator(".ost-back").click();
  await expect(player).toBeHidden();
  expect(await backgroundTracks(page)).toBe(0);
  expect(await page.evaluate(() => window.__NS.game.audio.bgmOn)).toBe(false);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), SETTINGS_KEY))
    .toMatchObject({ bgm: false, musicVolume: .36, effectsVolume: .3 });
});

test("曲目载入失败可重试，播放到分组末尾自动回到该组第一首", async ({ page, isMobile }) => {
  await page.route("**/audio/ost/R04.mp3", route => route.fulfill({ status: 404, body: "" }), { times: 1 });
  const player = await open(page, isMobile);
  await player.locator(".ost-tabs button").filter({ hasText: "异界" }).click();
  await player.locator('.ost-track[data-id="R04"]').click();
  await expect(player.getByRole("status").filter({ hasText: "重试" })).toBeVisible();
  await player.locator(".ost-toggle").click();
  await playing(page, "R04");
  await player.locator("audio").evaluate((audio: HTMLAudioElement) => { audio.currentTime = audio.duration - .25; });
  await playing(page, "R01");
  await expect(player.locator('.ost-track[aria-current="true"]')).toHaveAttribute("data-id", "R01");
});
