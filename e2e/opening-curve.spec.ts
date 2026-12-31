import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test("新主线、重载、旧断点和无尽按各自门槛选卡，同样数值不会随出击次数改变", async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    const check=(runs:number,legacy=false,endless=false)=>{
      g.save.data.stats.runs=runs;
      g.startRun();
      g.startWave();
      const point=g.save.resume(false)!;
      const fresh=point.run.campaignCurve;
      if(legacy)delete point.run.campaignCurve;
      g.startRun(point);
      g.startWave();
      const r=g.run!;
      r.endless=endless;
      const head=r.segs[0];
      head.invuln=0;
      g.hurtSeg(head,9.84);
      const hit=10-head.shield!;
      r.level=28;
      r.xp=0;
      g.addWeaponXp(102);
      const partial=[r.level,r.xp];
      if(!legacy && !endless)g.addWeaponXp(115);
      return {fresh,partial,final:[r.level,r.xp],hit};
    };
    return [check(0),check(9),check(49),check(0,true),check(0,false,true)];
  });
  const [first,tenth,later,legacy,endless]=result;
  expect(first).toEqual(tenth);
  expect(first).toEqual(later);
  expect(first).toMatchObject({fresh:true,partial:[28,102],final:[29,0]});
  expect(first.hit).toBeCloseTo(7.38**2/14.92);
  for(const old of [legacy,endless])expect(old).toMatchObject({partial:[29,0],final:[29,0],hit:1});
});
