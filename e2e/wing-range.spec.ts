import { expect, test } from "@playwright/test";
import { unlockFromMenu } from "./developer-session";

test("测试场边缘出击、暂停、重设与切换特性时不残留上一次航迹", async ({ page }) => {
  await page.goto("/");
  await unlockFromMenu(page);
  await page.goto("/?range=1");
  await expect(page.locator("#rangeWeapon")).toBeVisible();
  await page.selectOption("#rangeWeapon","carrier");
  await expect(page.locator("#rangeSpec")).toContainText("追击半径");
  const result = await page.evaluate(() => {
    const g = window.__NS.game, range = g.range!, s = g.run!.segs[1];
    g.app.ticker.stop();
    g.settings.reduceMotion = true;
    const put = g.sprites.put.bind(g.sprites);
    let plane = {x:0,y:0};
    g.sprites.put = (...args) => {
      if (args[0] === "t"+s.id) plane = {x:args[2],y:args[3]};
      put(...args);
    };
    const field = range.flightBounds();
    const launch = () => {
      range.pause(false);
      Object.assign(g.enemies[0], { x:field.right, y:field.top });
      for (let i = 0; i < 60; i++) range.frame(g, 1/30);
      range.pause(true);
      return plane;
    };
    const atHome = () => {
      range.frame(g,1/30);
      return plane.x === s.x && plane.y === s.y - 42 && !g.bullets.length && !g.zones.length && !range.meter.total;
    };
    const p = launch();
    const airborne = p.x > s.x + 140 && p.x <= field.right && p.y >= field.top;
    const damaging = range.meter.total > 0;
    range.frame(g, 1/30);
    const frozen = plane.x === p.x && plane.y === p.y;
    document.querySelector<HTMLButtonElement>("#rangePicks button[data-index='1']")!.click();
    const changed = atHome();
    launch();
    document.getElementById("rangeReset")!.click();
    return {airborne, damaging, frozen, changed, reset:atHome()};
  });
  expect(result).toEqual({airborne:true, damaging:true, frozen:true, changed:true, reset:true});
});
