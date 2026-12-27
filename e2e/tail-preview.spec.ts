import { test, expect } from "@playwright/test";
import { TAIL_IDS } from "../src/gameplay/tail";
import { defaultSave, SAVE_KEY_V3 } from "../src/save/migrate";
import { unlockFromMenu } from "./developer-session";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

test("尾武测试手动释放，九件武器独立计伤，退出还原原装备，天枢能换复制对象", async ({page, isMobile}) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/");
  await unlockFromMenu(page);
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  await page.goto("/?range=1");
  await expect(page.locator("#rangeTailMode")).toBeInViewport();
  await page.evaluate(() => window.__NS.game.app.ticker.stop());
  await page.selectOption("#rangeWeapon", "shotgun");
  await page.selectOption("#rangeTrait", "4");
  await page.selectOption("#rangeSpecial", "2");
  const before = await page.evaluate(() => window.__NS.game.run!.segs.map(s => [s.id,s.kind,s.weaponId,s.mods]));
  await page.click("#rangeTailMode");
  await expect(page.locator("#rangeTail")).toBeInViewport();
  await expect(page.locator("#rangeWave")).toBeInViewport();
  await expect(page.locator("#rangePicks button")).toHaveCount(9);
  // 同一张战场贴图缩小并旋转成卡片后，九件尾武都应完整落在可见区内。
  const icons = await page.locator("#rangePicks svg[data-tail-icon] image").evaluateAll(async nodes => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 300;
    const c = cv.getContext("2d", { willReadFrequently:true })!;
    const results = [];
    for (const node of nodes) {
      const sprite = node as SVGImageElement;
      const image = new Image();
      image.src = sprite.href.baseVal;
      await image.decode();
      c.resetTransform();
      c.clearRect(0,0,300,300);
      c.translate(50,50);
      c.scale(2,2);
      const m = sprite.transform.baseVal.consolidate()?.matrix;
      if (m) c.transform(m.a,m.b,m.c,m.d,m.e,m.f);
      c.drawImage(image,0,0,100,100);
      const data = c.getImageData(0,0,300,300).data;
      let area=0, clipped=0;
      for (let i=0; i<300*300; i++) {
        if (data[i*4+3]<128) continue;
        area++;
        const x=i%300,y=Math.floor(i/300);
        if (x<50 || x>=250 || y<50 || y>=250) clipped++;
      }
      results.push({id:sprite.ownerSVGElement?.dataset.tailIcon,area,clipped});
    }
    return results;
  });
  expect(icons).toHaveLength(9);
  for (const icon of icons) {
    expect(icon.area,icon.id).toBeGreaterThan(0);
    expect(icon.clipped,icon.id).toBe(0);
  }
  const cast = page.locator("#rangeTailCast");
  await expect(cast).toBeInViewport();
  if (isMobile) await cast.tap();
  else await page.keyboard.press("KeyE");
  await expect(cast).toBeDisabled();
  await page.click("#rangeReset");
  await expect(cast).toBeEnabled();
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, range = g.range!;
    range.pause(false);
    const draw = g.renderWorld.bind(g);
    g.renderWorld = () => {};
    const cast = document.querySelector<HTMLButtonElement>("#rangeTailCast")!;
    const all = Array.from({ length: 9 }, (_, i) => {
      document.querySelector<HTMLButtonElement>(`#rangePicks [data-index="${i}"]`)!.click();
      const id = r.tail!.id;
      for (let n = 0; n < 15; n++) range.frame(g, 1/30);
      range.hit(12345, "shotgun");
      const start = range.meter.total;
      cast.click();
      const locked = cast.disabled;
      for (let n = 0; n < 100; n++) range.frame(g, 1/30);
      draw();
      const total = range.meter.total;
      document.getElementById("rangeReset")!.click();
      return { id, start, total, locked, segs: r.segs.length, reset: range.meter.total };
    });
    g.renderWorld = draw;
    return all;
  });
  expect(result.map(v => v.id)).toEqual(["blade", "saber", "axe", "saw", "hammer","lance","hook","disc","aegis"]);
  for (const v of result) {
    expect(v, v.id).toMatchObject({start:0,reset:0,segs:13,locked:true});
    expect(v.total, v.id).toBeGreaterThan(0);
  }
  await page.selectOption("#rangeMeleeReach","3");
  await page.selectOption("#rangeMeleeArc","2");
  expect(await page.evaluate(()=>window.__NS.game.run!.tail)).toMatchObject({reach:3,arc:2});
  await page.click("#rangeTailMode");
  await expect(page.locator("#rangeMeleeReach")).toBeHidden();
  await expect(cast).toBeHidden();
  expect(await page.evaluate(() => window.__NS.game.run!.segs.map(s => [s.id,s.kind,s.weaponId,s.mods]))).toEqual(before);
  await page.selectOption("#rangeWeapon", "valkyrie");
  await expect(page.locator("#rangeTail")).toBeInViewport();
  await page.selectOption("#rangeTail", "saw");
  expect(await page.evaluate(() => window.__NS.game.run!.tail)).toMatchObject({id:"saw",reach:0,arc:0});
  await page.selectOption("#rangeWeapon", "stormgun");
  await expect(page.locator("#rangeTail")).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(saved);
  expect(errors).toEqual([]);
});

test("普通测试场仍开放全部已研发型号，轮流试用不更换新局装配", async ({page}) => {
  const save = defaultSave();
  save.stats.bestWave = 16;
  save.tailResearch = TAIL_IDS.filter(id => id !== "blade");
  save.equippedTail = "hammer";
  await page.addInitScript(([key,raw])=>localStorage.setItem(key,raw), [SAVE_KEY_V3, JSON.stringify(save)]);
  await page.goto("/?range=1");
  await page.locator("#rangeTailMode").click();
  await expect(page.locator("#rangePicks button")).toHaveCount(TAIL_IDS.length);
  for (const id of TAIL_IDS) {
    await page.selectOption("#rangeTail",id);
    expect(await page.evaluate(()=>window.__NS.game.run!.tail?.id)).toBe(id);
  }
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).equippedTail,SAVE_KEY_V3)).toBe("hammer");
});

test("标准与存档天赋可来回切换，接触与尾技按各自速率叠加，切换时不重复加成",async({page})=>{
  const save=defaultSave();
  Object.assign(save.meta,{tailRate:5,tailHaste:6});
  await page.addInitScript(([key,raw])=>localStorage.setItem(key,raw),[SAVE_KEY_V3,JSON.stringify(save)]);
  await page.goto("/?range=1");
  await page.locator("#rangeTailMode").click();
  const timing=async(rate:number,haste:number)=>{
    const period=+(.4/(1+rate)).toFixed(3);
    const cooldown=+(2.8/.85/(1+haste)).toFixed(2);
    await expect(page.locator("#rangeDesc")).toContainText(`接触间隔 ${period} 秒 · 尾技冷却 ${cooldown} 秒`);
  };
  await timing(0,0);
  await page.locator("#rangeTalents").click();
  await timing(.30,.30);
  await page.selectOption("#rangeMeleeSpeed","4");
  await timing(.62,.50);
  await page.locator("#rangeBaseline").click();
  await timing(.32,.20);
  await page.locator("#rangeTalents").click();
  await timing(.62,.50);
});
