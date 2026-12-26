import { expect, test } from "@playwright/test";
import { learnedControls } from "./learned-controls";
test.beforeEach(learnedControls);
test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies=[];
  });
});

test("巡航调校从首波进池，实测每帧位移，冲刺不吃巡航增幅",async({page,isMobile})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.pendingLv=1;
    // 选一手包含传奇巡航的真实选项，避免绑定候选顺序。
    for(let i=0;i<100;i++){
      const rolls=[(i+.5)/100,.999];
      g.runRng=()=>rolls.shift()??0;
      const [card]=g.rollLevelOpts(3);
      if(card.stat==="cruise"){
        rolls.push((i+.5)/100,.999);
        g.openLevelUp();
        return;
      }
    }
    throw Error("首波未找到巡航调校");
  });
  const card=page.locator('[data-key="utility:cruise"]');
  await expect(card).toContainText("巡航移速 +5%");
  await expect(page.locator(".xp-reward .sub")).toContainText("单卡史诗及以上 4%");
  if(isMobile)await card.tap();
  else await card.click();
  const moves=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,h=r.segs[0];
    g.runRng=Math.random;
    const step=()=>{
      const {x,y}=h;
      g.updatePlay(1/60);
      return 60*Math.hypot(h.x-x,h.y-y);
    };
    const cruise=step();
    r.perks.agile=4;
    const cap=step();
    g.input.dashPressedAt=performance.now()/1000;
    return {cruise,cap,dash:step()};
  });
  expect(moves.cruise).toBeCloseTo(226.8,4);
  expect(moves.cap).toBeCloseTo(248.4,4);
  expect(moves.dash).toBeCloseTo(450,4);
});

test("蛇头与蛇身同时回盾，清场保底只生效一次，跨章按刚完成的关卡显示概率",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,[h,s]=r.segs;
    Object.assign(r.perks,{recharge:60,safety:25,nanoflow:35});
    h.hp=2;
    h.shield=s.shield=0;
    h.shieldDelay=s.shieldDelay=0;
    g.updatePlay(1/60);
    const regen=[h.hp,h.shield,s.shield];
    g.phase="cleanup";
    g.pickupT=2;
    g.updatePassives(1);
    const pickup=h.hp;
    r.wave=4;
    g.enemies=[];
    g.endWave(true);
    const after=h.hp;
    g.endWave(true);
    return {regen,pickup,after,final:h.hp,wave:r.wave};
  });
  expect(result.regen[0]).toBeCloseTo(2+.35/60,5);
  expect(result.regen[1]).toBeCloseTo(45*1.6/360,5);
  expect(result.regen[2]).toBeCloseTo(15*1.6/360,5);
  expect(result.pickup).toBe(result.regen[0]);
  // 先补到 25%，再叠加原有首领结算的 30% 维修。重复触发不再治疗。
  expect(result.after).toBeCloseTo(48*(.25+.30),5);
  expect(result.final).toBe(result.after);
  expect(result.wave).toBe(5);
  await expect(page.locator(".wave-reward .sub")).toContainText("单卡史诗及以上 10%");
});

test("武器箱尝试同型号失败，转交新型号也沿用原品质",async({page})=>{
  const mounted=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.addNormal();
    // 进入同型分支，先抽到已有的普通脉冲枪。后续随机数全部落在传奇区。
    const values=[.9,0,0,0];
    g.lootRng=()=>values.shift()??.999;
    g.collect({kind:"crate",x:0,y:0,v:1});
    return g.run!.segs.filter(s=>s.weaponId).map(s=>[s.weaponId,s.grade??0]);
  });
  expect(mounted).toHaveLength(2);
  expect(mounted[1][0]).not.toBe(mounted[0][0]);
  expect(mounted[1][1]).toBe(0);
});
