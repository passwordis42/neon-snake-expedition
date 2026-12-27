import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    Object.assign(g.save.data.stats,{bestWave:20,wins:1,kills:1200});
    g.save.data.meta.armory=3;
    g.startRun();
    g.startWave();
    g.enemies=[];
  });
});

test("同型优先消耗满级高品质，确认前后显示同一加成，低品质副本和辅助随存档保留",async({page})=>{
  const ids=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,low=r.segs[1];
    Object.assign(low,{weaponId:"blaster",weaponLv:10,grade:0,mods:{damage:14,rate:0,range:0}});
    g.grantTestGun("tesla",10);
    g.grantTestGun("shotgun",10);
    r.segs[2].grade=2;
    r.segs[3].grade=1;
    g.addNormal();
    if (!g.giveWeapon("blaster",10,3,true)) throw Error("未能加装传奇脉冲枪");
    const high=r.segs[4];
    high.mods={damage:100,rate:30,range:10,variant:4,special:3};
    g.addNormal();
    Object.assign(r.segs[5],{kind:"support",support:"relay"});
    g.checkEvolve();
    g.togglePause();
    return [low.id,high.id,r.segs[5].id];
  });
  await page.locator('[data-act="fuseEvo"][data-arg="stormgun"]').click();
  await expect(page.locator(".assembly .fusion-bonus")).toContainText("材料品质 6 / 9");
  await expect(page.locator(".assembly .fusion-bonus")).toContainText("基础伤害 +66.7%");
  const captions=page.locator(".assembly-parts small");
  await expect(captions).toHaveText(["第4节·传奇","第2节·史诗","第3节·优秀"]);
  await page.locator('[data-fuse="stormgun"]').click();
  const before=await page.evaluate(()=>{
    const g=window.__NS.game;
    const count=g.armoryUsed();
    g.assembly.skip();
    return count;
  });
  expect(before).toBe(4);
  await expect(page.locator("#fusionBanner .fusion-sources b")).toHaveText(["传奇 +3点","史诗 +2点","优秀 +1点"]);
  await expect(page.locator("#fusionBanner .fusion-total b")).toHaveText("+66.7%");
  const read=()=>page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    return r.segs.slice(1).map(s=>({id:s.id,kind:s.kind,weapon:s.weaponId,grade:s.grade??null,
      points:s.fusionPoints??null,damage:s.mods?.damage??0,lv:s.weaponLv,support:s.support??null}));
  });
  const result=await read();
  expect(result).toHaveLength(3);
  expect(result[0]).toMatchObject({id:ids[0],weapon:"blaster",grade:0,points:null,damage:14,lv:10});
  expect(result[1]).toMatchObject({id:ids[1],kind:"ultimate",weapon:"stormgun",grade:null,points:6,damage:0,lv:1});
  expect(result[2]).toMatchObject({id:ids[2],support:"relay"});
  await page.locator(".pause-weapons .chip-badge").filter({hasText:"风暴加特林"}).locator(".inspect-btn").click();
  await expect(page.locator("#inspectLayer")).toContainText("合体基础伤害 +66.7%");
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return g.save.checkpoint({stage:"wave",run:g.run!});
  })).toBe(true);
  await page.reload();
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    const point=g.save.resume();
    if(!point) throw Error("无法继续合体存档");
    g.startRun(point);
  });
  expect(await read()).toEqual(result);
});

test("同样的全体强化下，环刃接触、折返飞刃、飞行近战、护航炮和毒云都只应用一次品质倍率",async({page})=>{
  const rows=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,mount=r.segs[1];
    g.lootRng=()=>0.99;
    g.terrain.walls=[];
    r.perks.allDamage=15;
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    const trial=(points:number)=>{
      const attack=(id:"valkyrie"|"carrier"|"thousand"|"plague",trait:"val_nova"|"carrier_escort"|"blade_extra"|"plague_cloud")=>{
        const s={...mount,id:++r.uid,kind:"ultimate" as const,weaponId:id,weaponLv:1,
          grade:undefined,mods:undefined,fusionPoints:points,superTrait:trait,bladeClockT:0};
        r.segs[1]=s;
        g.bullets=[];g.zones=[];g.enemies=[];g.bladeClock.clear();
        const t=g.spawnEnemy("grunt")!;
        Object.assign(t,{x:s.x+(id==="thousand"?168:id==="valkyrie"?20:85),y:s.y,
          armT:0,hp:1e6,maxHp:1e6,r:22,spd:0});
        if(id==="thousand") g.tickBlades(s,1,1);
        if(!g.fireWeapon(s,1,syn,null))throw Error("未开火 "+id);
        return {hit:t.maxHp-t.hp,bullets:g.bullets.map(b=>b.dmg),cloud:g.zones.find(z=>z.kind==="plague")?.dps};
      };
      const ring=attack("thousand","blade_extra"), wing=attack("carrier","carrier_escort");
      const val=attack("valkyrie","val_nova"), plague=attack("plague","plague_cloud");
      return [ring.hit,...ring.bullets,...wing.bullets,val.hit,plague.hit,plague.cloud!];
    };
    return [trial(0),trial(4),trial(9)];
  });
  // 护身阵、六枚折返刃、两主炮两护航炮、近战斩、毒环和毒云。
  for (const row of rows) expect(row).toHaveLength(14);
  rows[0].forEach((base,i)=>{
    expect(base).toBeGreaterThan(0);
    expect(rows[1][i]/base).toBeCloseTo(13/9,6);
    expect(rows[2][i]/base).toBeCloseTo(2,6);
  });
});

test("合体演出按传奇、普通、史诗三件逐步充能，结算显示实际基础伤害 +55.6%", async ({page}) => {
  await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.settings.reduceMotion = false;
    r.segs[1].weaponLv = 10;
    g.grantTestGun("tesla",10);
    g.grantTestGun("shotgun",10);
    Object.assign(r.segs[1],{grade:3});
    Object.assign(r.segs[2],{grade:0});
    Object.assign(r.segs[3],{grade:2});
    g.checkEvolve();
    g.togglePause();
    g.assembly.offer(g,["stormgun"]);
  });
  await expect(page.locator(".assembly-parts em")).toHaveText(["+3点","+0点","+2点"]);
  await expect(page.locator(".assembly .fusion-bonus")).toContainText("基础伤害 +55.6%");
  await page.locator('[data-fuse="stormgun"]').click();
  const d = page.locator(".assembly.assembling");
  await expect(d.locator(".fusion-sources span")).toHaveText(["脉冲枪","特斯拉线圈","霰弹炮"]);
  await expect(d.locator(".fusion-sources b")).toHaveText(["传奇 +3点","普通 +0点","史诗 +2点"]);
  expect(await d.locator(".fusion-sources b").evaluateAll(labels => labels.map(el=>getComputedStyle(el).color)))
    .toEqual(["rgb(255, 210, 74)","rgb(207, 216, 220)","rgb(199, 125, 255)"]);
  const step = (dt:number) => page.evaluate(t=>window.__NS.game.assembly.step(t),dt);
  await step(.65);
  await expect(d.locator(".lit .charged")).toHaveCount(3);
  await expect(d.locator(".fusion-readout b")).toHaveText("3 / 9");
  await step(1.56);
  await expect(d.locator(".lit .charged")).toHaveCount(5);
  await expect(d.locator(".fusion-readout b")).toHaveText("5 / 9");
  await expect(d.locator(".fusion-readout strong")).toHaveText("+22.2%");
  await step(.52);
  await expect(d.locator(".fusion-readout strong")).toHaveText("+55.6%");
  await expect(d.locator("button")).toBeInViewport();
  expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight)).toBe(true);
  expect(await page.evaluate(()=>window.__NS.game.run!.segs.length)).toBe(4);
  await step(.5);
  await expect(d).toHaveCount(0);
  await expect(page.locator("#fusionBanner .fusion-total")).toContainText("基础伤害 +55.6%");
  expect(await page.evaluate(()=>window.__NS.game.run!.segs.map(s=>s.fusionPoints??0))).toEqual([0,5]);
});

test("减弱动态和关闭震屏时直接展示最终品质，跳过后仍能读取两端数值",async({page})=>{
  for (const grade of [0,3] as const) {
    const label=grade ? "+100%" : "+0%";
    await page.evaluate(grade=>{
      const g=window.__NS.game;
      g.startRun();
      g.startWave();
      Object.assign(g.settings,{reduceMotion:true,shake:"off",hitstop:false});
      g.run!.segs[1].weaponLv=10;
      g.grantTestGun("tesla",10);
      g.grantTestGun("shotgun",10);
      for(const s of g.run!.segs) if(s.weaponId) s.grade=grade;
      g.checkEvolve();
      g.assembly.play(g,"stormgun");
    },grade);
    await expect(page.locator(".fusion-readout strong")).toHaveText(label);
    await expect(page.locator(".lit .charged")).toHaveCount(grade*3);
    await page.locator(".assembling button").click();
    await expect(page.locator("#fusionBanner")).toBeVisible();
    await expect(page.locator("#fusionBanner .fusion-total b")).toHaveText(label);
    expect(await page.evaluate(()=>{
      const g=window.__NS.game;
      g.assembly.skip();
      return [g.run!.segs.length,g.run!.segs[1].fusionPoints,g.fusionShow];
    })).toEqual([2,grade*3,null]);
  }
});
