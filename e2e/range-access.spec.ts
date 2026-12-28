import { test, expect, type Page } from "@playwright/test";
import { defaultSave, SAVE_KEY_V3 } from "../src/save/migrate";
import { unlockFromMenu } from "./developer-session";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

async function openRange(page: Page) {
  await page.goto("/?range=1");
  await expect(page.locator("#rangeWeapon")).toBeVisible();
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
}

test("新档仅显示初始主武与尾武，非法选项、快捷键和实装改写不能越过解锁", async ({page}) => {
  await openRange(page);
  await expect(page.locator(".rg-safe")).toContainText("仅已解锁");
  await expect(page.locator("#rangeFusion")).toBeHidden();
  await expect(page.locator("#rangeWeapon")).toHaveValue("blaster");
  const weapons = page.locator("#rangeWeapon option");
  expect(await weapons.evaluateAll(options => options.map(el => (el as HTMLOptionElement).value))).toEqual(["blaster","shotgun","tesla"]);
  await page.selectOption("#rangeWeapon","shotgun");
  const installed = await page.evaluate(() => {
    const g = window.__NS.game;
    const weapon = document.querySelector<HTMLSelectElement>("#rangeWeapon")!;
    weapon.add(new Option("未解锁", "stormgun"));
    weapon.value = "stormgun";
    weapon.dispatchEvent(new Event("change"));
    const gun = g.run!.segs[1];
    const before = gun.weaponId;
    gun.weaponId = "laser";
    g.range!.frame(g, 1/60);
    return [before,gun.weaponId,g.range!.weapon];
  });
  expect(installed).toEqual(["shotgun","shotgun","shotgun"]);
  await expect(weapons).toHaveCount(3);
  await page.click("#rangeTailMode");
  await expect(page.locator("#rangePicks button")).toHaveCount(1);
  await page.keyboard.press("8");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    const tail = document.querySelector<HTMLSelectElement>("#rangeTail")!;
    tail.add(new Option("未研发","hook"));
    tail.value = "hook";
    tail.dispatchEvent(new Event("change"));
    return g.run!.tail;
  })).toMatchObject({id:"blade",unlocked:["blade"]});
  await expect(page.locator("#rangeTail option")).toHaveCount(1);
  await page.click("#rangeTailMode");
  await expect(page.locator("#rangeWeapon")).toHaveValue("shotgun");
});

test("永久解锁、合体品质、存档天赋和御刃天枢复制按同一份试用清单重测", async ({page}) => {
  const save = defaultSave();
  save.stats.bestWave=18;
  save.unlockedWeapons=["laser"];
  save.weaponPoints=1;
  save.evos = {stormgun:true,valkyrie:true};
  save.tailResearch = ["hook"];
  save.meta = {dmg:3,hp:2,slots:2,headShield:1};
  await page.goto("/");
  await page.evaluate(([key,raw]) => localStorage.setItem(key,raw), [SAVE_KEY_V3,JSON.stringify(save)]);
  await openRange(page);
  await expect(page.locator("#rangeWeapon optgroup[label='终极武器'] option")).toHaveCount(2);
  await expect(page.locator("#rangeWeapon [value='laser']")).toHaveCount(1);
  await expect(page.locator("#rangeWeapon [value='frost']")).toHaveCount(0);
  await expect(page.locator("#rangeWeapon [value='zero']")).toHaveCount(0);
  await page.selectOption("#rangeWeapon","stormgun");
  await expect(page.locator("#rangeFusion")).toBeVisible();
  await expect(page.locator("#rangeFusion option")).toHaveCount(10);
  await expect(page.locator("#rangeFusion")).toHaveValue("0");
  const values = () => page.evaluate(() => {
    const g=window.__NS.game, [head,gun]=g.run!.segs;
    return {points:gun.fusionPoints,damage:g.dmgMul(),hp:head.maxHp,shield:head.shieldMax,targets:g.enemies.length};
  });
  const baseline = await values();
  expect(baseline).toMatchObject({points:0,damage:1,hp:30,shield:10,targets:1});
  const shots = await page.evaluate(() => {
    const g = window.__NS.game;
    const fusion = document.querySelector<HTMLSelectElement>("#rangeFusion")!;
    return Array.from(fusion.options, option => {
      fusion.value = option.value;
      fusion.dispatchEvent(new Event("change"));
      g.updateWeapons(1/60);
      return {dmg:g.bullets[0].dmg,pct:option.text};
    });
  });
  shots.forEach(({dmg,pct},i) => {
    expect(dmg).toBeCloseTo(shots[0].dmg*(1+i/9));
    expect(pct).toContain("+"+Number((i*100/9).toFixed(1))+"%");
  });
  await page.selectOption("#rangeFusion","0");
  const base = Number((await page.locator("#rangeFusionStats").innerText()).split(" ").at(-1));
  await page.selectOption("#rangeFusion","9");
  expect((await values()).points).toBe(9);
  await expect(page.locator("#rangeFusionStats")).toContainText("基础伤害 "+2*base);
  await page.click("#rangeTalents");
  await expect(page.locator("#rangeTalents")).toHaveAttribute("aria-pressed","true");
  const boosted = await values();
  expect(boosted.damage).toBeCloseTo(1.18);
  expect(boosted).toMatchObject({hp:60,shield:15});
  expect(boosted.points).toBe(9);
  await page.selectOption("#rangeWeapon","valkyrie");
  await expect(page.locator("#rangeFusion")).toHaveValue("0");
  await expect(page.locator("#rangeTail option")).toHaveCount(2);
  await page.selectOption("#rangeTail","hook");
  expect(await page.evaluate(() => window.__NS.game.run!.tail!.id)).toBe("hook");
  await page.click("#rangeTailMode");
  await expect(page.locator("#rangeFusion")).toBeHidden();
  await expect(page.locator("#rangePicks button")).toHaveCount(2);
  await expect(page.locator("#rangePicks button").nth(1)).toHaveText("磁钩");
  await page.keyboard.press("0");
  await expect(page.locator("#rangeTail")).toHaveValue("blade");
  await page.keyboard.press("1");
  await expect(page.locator("#rangeTail")).toHaveValue("hook");
  await page.click("#rangeBaseline");
  await page.click("#rangeTailMode");
  expect(await values()).toEqual(baseline);
  await page.selectOption("#rangeWeapon","shotgun");
  await expect(page.locator("#rangeFusion")).toBeHidden();
  expect((await values()).points).toBeUndefined();
  expect(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY_V3)).toBe(JSON.stringify(save));
});

test("开发者默认标准基准，切换满级天赋不改变装备、品质与布阵",async ({page}) => {
  await page.goto("/");
  await unlockFromMenu(page);
  await openRange(page);
  await expect(page.locator("#rangeWeapon")).toHaveValue("stormgun");
  await expect(page.locator("#rangeTalents")).toHaveText("满级天赋");
  await expect(page.locator("#rangeBaseline")).toHaveAttribute("aria-pressed","true");
  await page.selectOption("#rangeFusion","3");
  await page.selectOption("#rangeTrait","storm_triple");
  await page.click("#rangeTalents");
  expect(await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs[1];
    return [g.dmgMul(),s.fusionPoints,s.superTrait,g.enemies.length];
  })).toEqual([1.3,3,"storm_triple",1]);
  await page.click("#rangeBaseline");
  expect(await page.evaluate(() => window.__NS.game.dmgMul())).toBe(1);
});
