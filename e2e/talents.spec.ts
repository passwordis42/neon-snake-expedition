import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { TALENTS } from "../src/config/talents";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
});

test("全部显示五组，点分类只显示该组，滚动、跨组定位与返回不会串组",async({page,isMobile})=>{
  if (isMobile) await page.setViewportSize({width:320,height:568});
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.meta.armory=3;
    g.showMeta();
  });
  const tabs=page.locator(".talent-nav button");
  const active=page.locator('.talent-nav [aria-current="true"]');
  const panel=page.locator(".lab-panel");
  const groups=page.locator(".talent-group");
  const cards=page.locator(".evo-node");
  await expect(tabs).toHaveText(["全部","装甲","火力","机动","补给","成长"]);
  await expect(active).toHaveText("全部");
  await expect(groups).toHaveCount(5);
  await expect(cards).toHaveCount(30);
  await panel.evaluate(el=>el.scrollTop=el.scrollHeight);
  await expect(cards.last()).toBeInViewport();
  await expect(active).toHaveText("全部");
  for (const [id,name] of [["armor","装甲生存"],["motion","机动操控"],["tactics","战地补给"],["growth","资源成长"],["fire","火力武装"]]) {
    await page.locator('[data-branch="'+id+'"]').click();
    await expect(active).toHaveAttribute("data-branch",id);
    await expect(groups).toHaveCount(1);
    await expect(groups.locator("h3")).toContainText(name);
    await expect(cards).toHaveCount(6);
    expect(await panel.evaluate(el=>[el.scrollTop,el.clientWidth>=el.scrollWidth])).toEqual([0,true]);
    await panel.evaluate(el=>el.scrollTop=el.scrollHeight);
    await expect(cards.last()).toBeInViewport();
    await expect(active).toHaveAttribute("data-branch",id);
  }
  await page.locator('[data-act="locateCapacity"]').click();
  await expect(active).toHaveText("装甲");
  await expect(page.locator('[data-meta="slots"]')).toBeFocused();
  await expect(page.locator('[data-meta="slots"]')).toBeInViewport();
  await expect(cards).toHaveCount(6);
  await tabs.first().click();
  await expect(groups).toHaveCount(5);
  await expect(cards).toHaveCount(30);
  await page.locator('[data-branch="growth"]').click();
  await page.locator('[data-act=labTab][data-arg=tails]').click();
  await page.locator('[data-act=labTab][data-arg=tree]').click();
  await expect(active).toHaveText("全部");
  await expect(groups).toHaveCount(5);
});

test("筛选后购买保持分组和滚动位置，满级与重载均保留，窄屏不会横向溢出",async({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.souls=260;
    g.save.data.meta.xp=3;
    g.showMeta();
  });
  await expect(page.locator(".talent-grid .evo-node")).toHaveCount(30);
  expect(await page.evaluate(()=>{
    const panel=document.querySelector(".lab-panel")!;
    return panel.scrollWidth<=panel.clientWidth && Array.from(document.querySelectorAll(".talent-grid .evo-node"))
      .every(el=>el.scrollWidth<=el.clientWidth);
  })).toBe(true);
  for (const [group,id] of [["motion","cruiseDrive"],["tactics","cache"],["growth","xp"]]) {
    const tab=page.locator('[data-branch="'+group+'"]');
    await tab.click();
    await expect(tab).toHaveAttribute("aria-current","true");
    const card=page.locator('[data-meta="'+id+'"]');
    const buy=card.locator('[data-act="buyMeta"]');
    await buy.scrollIntoViewIfNeeded();
    const before=await page.locator(".lab-panel").evaluate(el=>el.scrollTop);
    await buy.click();
    await expect(tab).toHaveAttribute("aria-current","true");
    await expect(page.locator(".talent-group")).toHaveCount(1);
    expect(await page.locator(".lab-panel").evaluate(el=>el.scrollTop)).toBe(before);
    if(id==="xp") await expect(card).toContainText("已满级");
  }
  await expect(page.locator('[data-meta="xp"] button')).toBeDisabled();
  await page.locator('[data-branch="all"]').click();
  await expect(page.locator('[data-meta="cache"] button')).toBeDisabled();
  await page.reload();
  await page.waitForFunction(()=>window.__NS?.game.engineReady);
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.save.meta("cruiseDrive"),g.save.meta("cache"),g.save.meta("xp"),g.save.data.souls];
  })).toEqual([1,1,4,0]);
});

test("补给和成长天赋实际改变苹果、牵引与零件经验，武器箱不重复投放",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;
    Object.assign(g.save.data.meta,{cache:2,xp:4,battery:2,fieldRepair:3,appleShield:2,tractor:4});
    g.startRun();
    g.startWave();
    const r=g.run!,h=r.segs[0];
    const reserve=()=>g.pickups.filter(p=>p.crateSource==="reserve").length;
    const first=reserve();
    h.hp=1;h.shield=2;r.ult=0;
    g.collect({kind:"apple",v:1,x:h.x,y:h.y});
    g.collect({kind:"gem",v:2,x:h.x,y:h.y});
    const apple=[h.hp,h.shield,r.ult,r.xp,r.score];
    const pickup={x:h.x+80,y:h.y,kind:"coin" as const,v:1};
    g.pickups=[pickup]; g.updatePickups(.05);
    const gap=pickup.x-h.x;
    r.wave=1;g.startWave();
    const count=reserve();
    g.startWave();
    return {apple,gap,first,count,repeated:reserve(),log:r.crateLog?.reserve};
  });
  expect(result.apple).toEqual([41.25,4,6,2.8,2]);
  expect(result.gap).toBeCloseTo(54.8);
  expect(result).toMatchObject({first:0,count:1,repeated:1,log:{spawned:1,picked:0}});
});

test("机动与装甲天赋实际改变巡航、转向、回能、破墙消耗及分段回盾",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game;g.startRun();g.startWave();
    const r=g.run!, h=r.segs[0];
    g.terrain.walls=[];g.hazards=[];g.pickups=[];
    g.input.desiredHeading=()=>Math.PI/2;
    const travel=()=>{
      const {x,y}=h;
      g.aimSmooth=Math.PI/2;r.heading=0;h.shield=0;h.shieldDelay=0;
      g.updatePlay(1/60);
      return {speed:Math.hypot(h.x-x,h.y-y)*60,turn:r.heading,charge:h.shield!};
    };
    const base=travel();
    Object.assign(g.save.data.meta,{cruiseDrive:5,dynamo:4,fastReset:3,shieldAmp:3,rudder:3,breach:2});
    const next=travel(), energy=g.applyDashEnergyDaily(0,false,1);
    h.invuln=0;g.hurtSeg(h,1);
    const wait=h.shieldDelay;
    r.energy=100;
    g.terrain.walls=[{id:999,x:h.x+8,y:h.y-10,w:36,h:20,hp:30,maxHp:30,shakeT:0}];
    g.collideHeadWalls(true);
    return {base,next,energy,wait,wall:r.energy};
  });
  expect(result.next.speed/result.base.speed).toBeCloseTo(1.05);
  expect(result.next.turn/result.base.turn).toBeCloseTo(1.06);
  expect(result.next.charge/result.base.charge).toBeCloseTo(1.12);
  expect(result.wait).toBeCloseTo(3.7);
  expect(result.energy).toBeCloseTo(20.16);
  expect(result.wall).toBe(95);
});

test("火力页两项近战天赋从 10% 升到 30%，已购等级重新打开仍然生效",async({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.save.data.souls=390;
    g.showMeta();
  });
  await page.locator('[data-branch="fire"]').click();
  for(const id of ["tailDrive","ramCore"]){
    const card=page.locator('[data-meta="'+id+'"]');
    for(const preview of ["0% → 10%","10% → 20%","20% → 30%"]){
      await expect(card.locator(".talent-value")).toHaveText(preview);
      await card.locator('[data-act="buyMeta"]').click();
    }
    await expect(card.locator(".talent-value")).toHaveText("30%");
    await expect(card.locator('[data-act="buyMeta"]')).toBeDisabled();
  }
  await page.reload();
  await page.waitForFunction(()=>window.__NS?.game.engineReady);
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    return [g.talent("tailDrive"),g.talent("ramCore"),g.save.data.souls];
  })).toEqual([30,30,0]);
});

test("战斗尾刃、撞击、弱点分别生效，直接火力不会吃到近战和撞击加成",async({page})=>{
  const result=await page.evaluate(levels=>{
    const g=window.__NS.game;g.startRun();g.startWave();
    const e=Object.assign(g.spawnEnemy("grunt")!,{hp:1e5,maxHp:1e5,armT:0});
    const hit=(src:"tail_blade"|"ram"|"blaster",roll:number)=>{
      const hp=e.hp;
      g.lootRng=()=>roll;
      g.hurtEnemy(e,100,{src,ram:src==="ram"});
      return hp-e.hp;
    };
    const before=hit("blaster",.095);
    const damage=[[0,0],[1,0],[0,1],[2,2],[3,3]].map(([tailDrive,ramCore])=>{
      Object.assign(g.save.data.meta,{tailDrive,ramCore});
      return [hit("tail_blade",1),hit("ram",1),hit("blaster",1)];
    });
    Object.assign(g.save.data.meta,levels);
    return {before,damage,critical:hit("blaster",.095)};
  },Object.fromEntries(Object.entries(TALENTS).map(([id,s])=>[id,s.max])));
  expect(result).toEqual({before:100,damage:[
    [100,100,100],[110,100,100],[100,110,100],[120,120,100],[130,130,100],
  ],critical:200});
});
