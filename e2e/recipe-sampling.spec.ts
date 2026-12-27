import { test, expect } from "@playwright/test";
import { BASE_WEAPON_IDS } from "../src/config/weapons";

declare const process: { env: { NS_RECIPE_SAMPLE?: string } };

// 调用完整货架逻辑，计入主动刷新降权、主武器与非主武器混排。只统计看到，未模拟购买。
test("开局脉冲枪追踪风暴加特林的首次付费刷新对照", async ({page},info)=>{
  test.skip(info.project.name!=="desktop" || process.env.NS_RECIPE_SAMPLE!=="1");
  test.setTimeout(180000);
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const rows = await page.evaluate(guns=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.addNormal();
    const r=g.run!;
    r.arsenal=guns;
    g.save.data.stats.bestWave=20;
    if (r.segs.length!==3 || r.segs[1].weaponId!=="blaster" || r.segs[2].kind!=="normal") throw Error("装备基准不符");
    const hit = () => r.shopOffers.some(c=>c.kind==="weapon" && (c.id==="shotgun" || c.id==="tesla"));
    // 各组付费刷新共用一个子序列，不把它再用作下一站的首批。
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
      // 未追踪和缺件追踪 Lv0 至 Lv3 同时对照。
      const groups=[0,1,2,3,4];
      const samples=30000, seen=groups.map(()=>0), byFourth=groups.map(()=>0);
      let missed=0;
      for(let n=0;n<samples;n++){
        const found=groups.map(()=>false);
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
          for(const k of groups){
            if(found[k]) continue;
            g.shopRng=seed(key);
            g.save.data.meta.tracking=Math.max(0,k-1);
            r.shopSkips={};
            r.shopOffers=first;
            g.ensureShopOffers(true,k ? ["shotgun","tesla"] : []);
            found[k]=hit();
            if(wave===1 && found[k])seen[k]++;
          }
        }
        for (const k of groups) if(found[k])byFourth[k]++;
      }
      rows.push({size,samples,missed,seen,byFourth});
    }
    return rows;
  }, BASE_WEAPON_IDS);
  console.log(JSON.stringify(rows));
  for (const row of rows) {
    for (let k=1;k<row.seen.length;k++) {
      expect(row.seen[k]).toBeGreaterThan(row.seen[k-1]);
      expect(row.byFourth[k]).toBeGreaterThan(row.byFourth[0]);
    }
    expect(row.seen.at(-1)).toBeLessThan(row.missed);
  }
});
