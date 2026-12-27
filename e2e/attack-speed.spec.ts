import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

test("实装主炮按新间隔开火，品质、单件、全体各施加一次，扩径不加快公转", async ({page}) => {
  await page.goto("/?range=1&previewWeapon=blaster");
  await expect(page.locator("#rangeWeapon")).toHaveValue("blaster");
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    const r=g.run!, s=r.segs[1];
    const volley=(upgraded:boolean)=>{
      g.bullets=[];
      r.perks.allRate=upgraded ? 6.4 : 0;
      s.cd=0;
      s.grade=upgraded ? 3 : 0;
      s.mods={damage:0,range:0,rate:upgraded ? 14.4 : 0};
      g.updateWeapons(.001);
      const first=g.bullets.length;
      const seconds=.52/.85/(upgraded?1.144*1.144*1.064:1);
      g.updateWeapons(seconds-.001);
      const before=g.bullets.length;
      g.updateWeapons(.002);
      return [first,before,g.bullets.length];
    };
    const plain=volley(false), boosted=volley(true);
    const orbit=(expanded:boolean)=>{
      s.weaponId="blade";
      s.bladeClockT=0;
      s.mods!.orbit=expanded?100:0;
      g.updateWeapons(.1);
      const blade=s.bladePose![0];
      return [Math.hypot(blade.x-s.x,blade.y-s.y),blade.ang];
    };
    return {plain,boosted,small:orbit(false),wide:orbit(true)};
  });
  expect(result.plain).toEqual([1,1,2]);
  expect(result.boosted).toEqual([1,1,2]);
  expect(result.small[0]).toBeCloseTo(78);
  expect(result.wide[0]).toBeCloseTo(156);
  expect(result.small[1]).toBeCloseTo(.1*5*.85*1.144*1.144*1.064,7);
  expect(result.wide[1]).toBeCloseTo(result.small[1],7);
});
