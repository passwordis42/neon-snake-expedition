import { test, expect } from "@playwright/test";
import { BASE_WEAPON_IDS } from "../src/config/weapons";
import { TAIL_IDS } from "../src/gameplay/tail";

declare const process: { env: { NS_RECIPE_SAMPLE?: string } };

// 调用完整货架逻辑，计入偏好已有型号、双同款、主武器与非主武器混排。只统计看到，未模拟购买。
test("开局脉冲枪追踪风暴加特林的首次付费刷新对照", async ({page},info)=>{
  test.skip(info.project.name!=="desktop" || process.env.NS_RECIPE_SAMPLE!=="1");
  test.setTimeout(180000);
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const rows = await page.evaluate(({guns,tails})=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.addNormal();
    const r=g.run!;
    r.arsenal=guns;
    r.tail!.unlocked=tails;
    g.save.data.stats.bestWave=20;
    if (r.segs.length!==3 || r.segs[1].weaponId!=="blaster" || r.segs[2].kind!=="normal") throw Error("装备基准不符");
    const hit = () => r.shopOffers.some(c=>c.kind==="weapon" && (c.id==="shotgun" || c.id==="tesla"));
    // 两组付费刷新共用一个子序列，不把它再用作下一站的首批。
    const seed = (n:number)=>()=>{
      let z=n=(n+0x6d2b79f5)>>>0;
      z=Math.imul(z^(z>>>15),z|1);
      z^=z+Math.imul(z^(z>>>7),z|61);
      return ((z^(z>>>14))>>>0)/4294967296;
    };
    const random=seed(929);
    const rows=[];
    for(const size of [3,5]){
      r.supplySize=size;
      const samples=30000, seen=[0,0], byFourth=[0,0];
      let missed=0;
      for(let n=0;n<samples;n++){
        const found=[false,false];
        for(let wave=1;wave<=4 && !found.every(Boolean);wave++){
          r.wave=wave;
          r.shopWave=-1;
          r.shopOffers=[];
          g.shopRng=random;
          g.ensureShopOffers();
          if(hit()){ found.fill(true); break; }
          if(wave===1)missed++;
          const first=r.shopOffers;
          const key=Math.floor(random()*4294967296);
          for(const k of [0,1]){
            if(found[k]) continue;
            g.shopRng=seed(key);
            r.shopOffers=first;
            g.ensureShopOffers(true,k ? ["shotgun","tesla"] : []);
            found[k]=hit();
            if(wave===1 && found[k])seen[k]++;
          }
        }
        for (const k of [0,1]) if(found[k])byFourth[k]++;
      }
      rows.push({size,samples,missed,seen,byFourth});
    }
    return rows;
  }, {guns:BASE_WEAPON_IDS,tails:TAIL_IDS});
  console.log(JSON.stringify(rows));
  for (const row of rows) {
    expect(row.seen[1]).toBeGreaterThan(row.seen[0]);
    expect(row.byFourth[1]).toBeGreaterThan(row.byFourth[0]);
    expect(row.byFourth[1]).toBeLessThan(row.samples);
  }
});
