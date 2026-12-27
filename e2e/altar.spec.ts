import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(learnedControls);
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.pickups = [];
    g.gizmos = [];
    g.hazards = [];
    g.terrain.walls = [];
    g.terrain.caves = [];
    g.lootRng = () => .99;
    const h = g.run!.segs[0];
    Object.assign(g.cam, { x: h.x, y: h.y });
  });
});

test("神秘祭坛有方向、风险、场内与小地图标识，靠近仅触发一次，祝福在提示消失后仍生效", async ({page}) => {
  const shown = await page.evaluate(() => {
    const g = window.__NS.game, h = g.run!.segs[0];
    g.minimapOpen = true;
    g.altars = [{x:h.x+112/g.zoom, y:h.y+24/g.zoom, life:30}];
    g.renderHud();
    g.renderWorld();
    g.app.render();
    const label = g.fieldMarkers.root.children.some(s => s.visible && s.label === "altar");
    const map = document.querySelector<HTMLCanvasElement>("#minimap")!;
    const pixels = map.getContext("2d")!.getImageData(0, 0, map.width, map.height).data;
    const star = pixels.some((n,i,a) => i%4===0 && n===255 && a[i+1]===207 && a[i+2]===84);
    const note = document.querySelector<HTMLElement>(".altar-note")!;
    const rect = note.getBoundingClientRect();
    const fits = rect.left >= 0 && rect.right <= innerWidth && rect.bottom < innerHeight / 2 && note.scrollWidth <= note.clientWidth;
    return { label, star, fits, text:note.textContent };
  });
  expect(shown).toMatchObject({label:true,star:true,fits:true});
  for (const text of ["神秘祭坛 → 30秒","靠近随机触发","50% 祝福","25% 修复充能","25% 诅咒增敌"]) expect(shown.text).toContain(text);
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, h = r.segs[0];
    const base = g.dmgMul();
    g.runRng = () => 0;
    h.x = g.altars[0].x;
    h.y = g.altars[0].y;
    g.updatePickups(0);
    g.updatePickups(0);
    g.renderHud();
    const text = document.querySelector(".altar-note.blessing")?.textContent;
    r.runT += 4.1;
    g.renderHud();
    return { text, shown:!!document.querySelector(".altar-note"), power:r.perks.power, damage:g.dmgMul()/base, count:g.altars.length };
  });
  expect(result).toMatchObject({shown:false,power:1,count:0});
  expect(result.damage).toBeCloseTo(1.12);
  expect(result.text).toContain("本局有效 · 全部伤害 +12%");
});

test("神秘祭坛治愈修满全身、大招按上限充能且不回盾，诅咒生成增援，超时消失", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, h = r.segs[0];
    g.settings.reduceMotion = true;
    h.hp = 1;
    h.shield = 9;
    Object.assign(r.segs[1], {hp:0, paralyzed:true});
    r.ult = 80;
    const trigger = (roll:number,dt:number) => {
      g.runRng = () => roll;
      g.altars = [{x:h.x,y:h.y,life:1}];
      g.updatePickups(dt);
      g.renderHud();
      g.renderWorld();
      g.app.render();
      return document.querySelector(".altar-note")?.textContent;
    };
    const restore = trigger(.5,0);
    g.rollEnemy = () => "grunt";
    const curse = trigger(.75,0);
    r.runT += 5;
    const expired = trigger(.75,1);
    return {restore,curse,expired,active:g.altars.length,shield:h.shield,ult:r.ult,healed:r.segs.every(s=>s.hp===s.maxHp && !s.paralyzed),
      elite:g.enemies.filter(e=>e.elite).length};
  });
  expect(result).toMatchObject({active:0,shield:9,ult:100,healed:true,elite:3});
  expect(result.restore).toContain("全身修满 · 大招 +20% · 不回盾");
  expect(result.curse).toContain("增援 3 名敌人 · 精英 3 名");
  expect(result.expired).toBeUndefined();
});
