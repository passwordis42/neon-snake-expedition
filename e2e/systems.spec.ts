import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.lootRng = () => 0.99;
    g.enemies = [];
    g.pickups = [];
  });
});

test("超频立刻开火，脉冲回盾、近距清弹并减伤，手机有持续时间", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r=g.run!;
    const [h,gun,body]=r.segs;
    gun.cd=2;
    body.paralyzed=true;
    for (const s of r.segs) s.shield=0;
    g.spawnEnemy("grunt",false,{x:h.x+100,y:h.y});
    g.tryOverclock();
    const instant=gun.cd;
    g.updateWeapons(1/60);
    const shot=g.bullets.some(b=>b.src==="blaster");
    for (const d of [60,110]) g.spawnBullet(h.x+d,h.y,0,{enemy:true,alpha:1,spd:1,dmg:1,r:3,color:"#ee4444",life:3});
    g.tryPulse();
    g.tryPulse();
    const before=gun.shield!;
    g.hurtSeg(gun,10);
    g.renderWorld();
    g.renderHud();
    return [instant,shot,g.bullets.filter(b=>b.enemy).length,h.shield!/h.shieldMax!,before-gun.shield!,body.shield,
      document.getElementById("skillQBtn")!.innerText,document.getElementById("skillEBtn")!.innerText];
  });
  expect(result).toEqual([0,true,1,0.25,5,0,expect.stringContaining("60%"),expect.stringContaining("50%")]);
});

test("首领场只设一座维修台，路过免费、启动扣费、离开暂停、耗尽撤场",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    r.wave=4; r.gold=24; r.repairZone=true;
    g.startWave();
    g.skipBossCutin();
    const pad=g.repairPad!;
    const h=r.segs[0], gun=r.segs[1];
    Object.assign(gun,{hp:0,paralyzed:true,maxHp:200});
    Object.assign(h,{x:pad.x,y:pad.y});
    g.pickups=[];
    g.updatePickups(1);
    const crossed=[r.gold,gun.hp];
    g.coil.s.phase="hold";
    for(let i=0;i<37;i++)g.updatePickups(1/60);
    const start=[r.gold,gun.hp,!!pad.bay?.paid];
    g.autoPauseForBackground();
    const kept=g.repairPad===pad;
    g.state="play";
    h.x+=200;
    g.updatePickups(4);
    const away=gun.hp;
    h.x-=200;
    for(let i=0;i<120;i++)g.updatePickups(1/60);
    g.renderWorld();
    const online=!gun.paralyzed;
    for(let i=0;i<190;i++)g.updatePickups(1/60);
    return {crossed,start,kept,away,online,end:[gun.hp,r.gold,g.repairPad]};
  });
  expect(result).toEqual({crossed:[24,0],start:[12,0.5,true],kept:true,away:0.5,online:true,end:[150,12,null]});
});

test("轨道空投立刻装配辅助，全部装满后送重甲，不赠送未开放主武器",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.save.data.stats.bestWave=1;
    const h=r.segs[0], gold=r.gold;
    for (let i=0;i<2;i++) {
      g.startLiveEvent("orbital_drop");
      Object.assign(h,{x:g.liveEvent!.x,y:g.liveEvent!.y});
      g.updateR4(4);
      g.updateR4(4);
    }
    g.renderWorld();
    return [r.gold-gold,g.pickups.filter(p=>p.kind==="crate").length,r.segs.filter(s=>s.support==="medic").length,
      r.segs.filter(s=>s.kind==="heavy").length,g.armoryUsed()];
  });
  expect(result).toEqual([12,2,1,1,1]);
});

test("蛇节满载时空投折为金币，保留原有武器和辅助装备", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.save.data.stats.bestWave = 7;
    r.wave = 3;
    r.gold = 100;
    window.__NS.skipToShop();
    g.dispatchAct("shopShelf","support");
    for (const id of ["medic","field","relay"]) g.installUnit(id);
    g.startWave();
    const gold = r.gold;
    const modules = () => r.segs.map(s => s.weaponId ?? s.support ?? s.kind);
    const before = modules();
    g.startLiveEvent("orbital_drop");
    Object.assign(r.segs[0],{x:g.liveEvent!.x,y:g.liveEvent!.y});
    g.updateR4(4);
    return [r.gold-gold, r.segs.length, before, modules()];
  });
  const expected = ["head","blaster","medic","field","relay"];
  expect(result).toEqual([18,5,expected,expected]);
});

test("熔核霸王的尾迹按时间结算，离开熔岩不再加伤，重新出发无残留",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    r.char="ember";
    for(let i=0;i<65;i++)g.updatePlay(1/60);
    const count=g.lava.length;
    const p=g.lava[Math.floor(count/3)];
    const e=g.spawnEnemy("grunt")!;
    Object.assign(e,{x:p.x,y:p.y,hp:1000,maxHp:1000});
    g.lava.push({...p});
    g.updatePassives(0.25);
    const dot=1000-e.hp;
    g.hurtEnemy(e,100,{src:"blaster"});
    const boosted=1000-dot-e.hp;
    g.renderWorld();
    g.lava=[];
    e.fireTouchT=0;
    g.hurtEnemy(e,100,{src:"blaster"});
    const normal=1000-dot-boosted-e.hp;
    r.ult=100;
    g.tryUlt();
    const ult=g.ultFx?.type;
    g.startRun();
    return {count,dot,boosted,normal,ult,reset:[g.lava.length,g.ultFx]};
  });
  expect(result.count).toBeGreaterThan(8);
  expect(result.dot).toBeCloseTo(9);
  expect(result.boosted).toBeCloseTo(112);
  expect(result.normal).toBeCloseTo(100);
  expect(result.ult).toBe("meteor");
  expect(result.reset).toEqual([0,null]);
});

test("其他四名角色的被动和大招在战场生效",async ({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!,h=r.segs[0];
    const e=g.spawnEnemy("grunt")!;
    Object.assign(e,{x:h.x+100,y:h.y,hp:10000,maxHp:10000});
    g.input.dashing=true;
    g.updatePlay(1/60);
    g.input.dashing=false;
    const neon=r.neonDashT>2 && !!g.ghosts.length;
    let hp=e.hp;
    r.ult=100;
    g.tryUlt();
    const nova=e.hp<hp;
    g.state="play"; // 跳过前一名角色的大招特写。
    r.char="volt";
    g.giveWeapon("shotgun",1);
    r.segs[1].cd=3;
    const gun=r.segs[2];
    g.updateWeapons(0.1);
    const linked=3-r.segs[1].cd;
    gun.paralyzed=true;
    r.segs[1].cd=3;
    g.updateWeapons(0.1);
    const isolated=3-r.segs[1].cd;
    r.ult=100;
    g.tryUlt();
    const storm=g.ultFx?.type;
    g.state="play";
    r.char="frost";
    g.ramHit(e,10);
    hp=e.hp;
    g.hurtEnemy(e,100,{src:"blaster"});
    const frost=[e.freezeT,hp-e.hp];
    r.ult=100;
    g.tryUlt();
    const ice=[e.freezeT,e.vulnT];
    g.state="play";
    r.char="midas";
    r.gold=0;
    r.coinCarry=0;
    for(let i=0;i<10;i++)g.collect({kind:"coin",v:1,x:0,y:0});
    const coins=r.gold;
    const before=g.dmgMul();
    r.gold=500;
    const bonus=g.dmgMul()/before;
    r.ult=100;
    g.tryUlt();
    return {neon,nova,linked,isolated,storm,frost,ice,coins,bonus,dead:e.dead};
  });
  expect(result.linked).toBeGreaterThan(result.isolated);
  expect(result).toMatchObject({neon:true,nova:true,storm:"storm",frost:[1.5,125],ice:[5,5],coins:13,bonus:1.4,dead:true});
});
