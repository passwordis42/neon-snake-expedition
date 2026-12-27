import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { TAILS } from "../src/gameplay/tail";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

async function ready(page: Page) {
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await ready(page);
});

const lab = '.menu-panel [data-act="labTab"][data-arg="tails"]';
const equip = '[data-act="equipTail"]';
const buy = '[data-act="researchTail"]';
const supply = '[data-act="buyMeta"][data-arg="supply"]';

test("机库可预览九把尾武，波次与蛇魂双重限制。过关不会免费开放，研发只扣一次", async ({ page, isMobile }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.bestWave = 9;
    g.save.data.souls = 60;
    g.save.persist();
    g.showMenu();
  });
  await page.locator(lab).click();
  await expect(page.locator(".tail-model")).toHaveCount(9);
  await expect(page.locator(".tail-model.known")).toHaveCount(1);
  await expect(page.locator(".tail-lab-intro")).toContainText("只抽这把的改装卡");
  await expect(page.locator(".tail-design")).toContainText("右键 / E");
  for (const [id, weapon] of Object.entries(TAILS)) {
    const tile = page.locator(`.tail-model[data-arg="${id}"]`);
    await tile.click();
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await expect(tile.locator("svg")).toHaveCount(1);
    await expect(page.locator(".tail-design")).toContainText(`间隔 ${+(weapon.period / .85).toFixed(3)} 秒`);
    await expect(page.locator(".tail-design")).toContainText(`${weapon.skill} · ${+(weapon.cooldown / .85).toFixed(2)} 秒`);
    await expect(page.locator(".tail-design")).toContainText(weapon.effect);
    if (id === "blade") await expect(page.locator(equip)).toBeDisabled();
    else if (weapon.wave > 9) await expect(page.locator(buy)).toBeDisabled();
    else await expect(page.locator(buy)).toBeEnabled();
  }
  await page.evaluate(() => window.__NS.game.dispatchAct("researchTail","aegis"));
  await page.locator('.tail-model[data-arg="hook"]').click();
  await page.evaluate(() => window.__NS.game.dispatchAct("researchTail","saber"));
  expect(await page.evaluate(() => window.__NS.game.save.data.souls)).toBe(60);
  await expect(page.locator(buy)).toContainText("45 蛇魂");
  await page.locator(buy).click();
  await expect(page.locator(equip)).toContainText("装配 磁锁钩");
  await expect(page.locator(".tail-model.equipped")).toContainText("双月尾刃");
  await page.evaluate(() => window.__NS.game.dispatchAct("researchTail","hook"));
  await page.reload();
  await ready(page);
  await page.locator('.menu-panel [data-act="meta"]').click();
  await page.locator('.lab-tabs [data-arg="tails"]').click();
  await expect(page.locator(".tail-model.known")).toHaveCount(2);
  await expect(page.locator(".tail-model.known[data-arg=hook]")).toBeVisible();
  await page.locator('.tail-model[data-arg="saber"]').click();
  await expect(page.locator(buy)).toBeDisabled();
  await expect(page.locator(buy)).toContainText("还差 10 蛇魂");
  const data = await page.evaluate(() => {
    const d = window.__NS.game.save.data;
    return [d.tailResearch, d.souls];
  });
  expect(data).toEqual([["hook"], 15]);
  const geometry = await page.locator(".lab-panel").evaluate(panel => {
    const box = panel.getBoundingClientRect();
    const btn = panel.querySelector("[data-act=researchTail]")!.getBoundingClientRect();
    return [panel.scrollWidth <= panel.clientWidth + 1, btn.bottom <= box.bottom + 1];
  });
  expect(geometry).toEqual([true, true]);
});

test("补给扩容局外升级两次，卡位 3 → 4 → 5，刷新页面后仍保留", async ({ page }) => {
  await page.evaluate(() => { window.__NS.game.save.data.souls = 160; });
  await page.locator('.menu-panel [data-act="meta"]').click();
  const node = page.locator(".evo-node").filter({ has:page.locator(supply) });
  for (const count of [3,4,5]) {
    await expect(node).toContainText(`${count}/5 张`);
    if (count < 5) await page.locator(supply).click();
  }
  await expect(page.locator(supply)).toBeDisabled();
  await page.reload();
  await ready(page);
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    return [g.save.meta("supply"),g.save.data.souls];
  });
  expect(data).toEqual([2,10]);
});

test("装配尾武可持久保存，新局只带该型号，选回双月尾刃免费", async ({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.stats.bestWave=20;
    g.save.data.tailResearch=["hook","aegis","saber"];
    g.save.persist();
    g.showMenu();
  });
  await expect(page.locator(lab)).toContainText("双月尾刃");
  await page.locator(lab).click();
  await page.locator('.tail-model[data-arg="saber"]').click();
  await page.evaluate(()=>window.__NS.game.dispatchAct("equipTail","hook"));
  await expect(page.locator(".tail-model.equipped")).toContainText("双月尾刃");
  await page.locator(equip).click();
  await expect(page.locator(".tail-model.equipped")).toContainText("流光长刀");
  await expect(page.locator(equip)).toBeDisabled();
  await page.reload();
  await ready(page);
  await expect(page.locator(lab)).toContainText("流光长刀");
  const start = await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    const tail=g.run!.tail;
    g.showMenu();
    return tail;
  });
  expect(start).toMatchObject({id:"saber",unlocked:["saber"],power:0,reach:0});
  await page.locator(lab).click();
  await expect(page.locator(".tail-design h3")).toHaveText("流光长刀");
  await page.locator('.tail-model[data-arg="blade"]').click();
  await page.locator(equip).click();
  expect(await page.evaluate(()=>window.__NS.game.save.data.equippedTail)).toBe("blade");
});

test("局外装配和扩容只进入新开远征，继续游戏沿用出发时的尾武、改装和卡位", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.save.data.stats.bestWave = 16;
    g.save.data.souls = 200;
    g.save.data.tailResearch=["hammer"];
    g.save.data.equippedTail="hammer";
    g.startRun();
    Object.assign(g.run!.tail!, {unlocked:["blade","hammer"],power:2,speed:1});
    g.save.checkpoint({stage:"wave",run:g.run!});
    g.showMenu();
  });
  await page.locator(lab).click();
  await page.locator('.tail-model[data-arg="aegis"]').click();
  await page.locator(buy).click();
  await page.locator(equip).click();
  await page.locator('.lab-tabs [data-arg="tree"]').click();
  await page.locator(supply).click();
  await page.reload();
  await ready(page);
  await expect(page.locator(lab)).toContainText("下局 棱镜盾");
  await page.locator('.menu-panel [data-act="start"]').click();
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const resumed = [g.run!.tail, g.run!.supplySize, g.save.data.souls];
    g.startRun();
    return [resumed, [g.run!.tail, g.run!.supplySize, g.save.data.souls]];
  });
  expect(result).toMatchObject([
    [{id:"hammer",unlocked:["hammer"],power:2,speed:1},3,55],
    [{id:"aegis",unlocked:["aegis"],power:0,speed:0},4,55],
  ]);
});
