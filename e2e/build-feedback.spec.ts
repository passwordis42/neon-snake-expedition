import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game:Game; skipToShop():void } }
}

test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=> window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();g.startWave();
    g.lootRng=()=>.999;
    g.terrain.walls=[];g.terrain.barrels=[];g.terrain.pools=[];
    g.enemies=[];g.bullets=[];g.zones=[];
    g.settings.reduceMotion=true;
  });
});

test("单发鹞式在战场底栏依次显示离架、投弹、返航和原等级",async({page})=>{
  const labels=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs[1];
    Object.assign(s,{weaponId:"harrier",cd:0,mods:undefined,weaponLv:5});
    Object.assign(g.spawnEnemy("grunt")!,{x:s.x+315,y:s.y,armT:0,hp:1e5,maxHp:1e5,spd:0});
    const events:string[]=[];
    for(let i=0;i<120;i++){
      r.runT+=1/60;
      g.tickWeaponTraits(1/60);g.updateWeapons(1/60);
      g.bullets=[];g.updateBullets(1/60);
      if (i%5) continue;
      g.renderHud();
      const text=document.querySelector('.segchip[data-inspect-seg="1"] .lv')!.textContent!;
      if(text!==events.at(-1)) events.push(text);
    }
    return events;
  });
  expect(labels).toEqual(["离架","投弹","返航","Lv.5"]);
});

test("长刀内刃接触不闪白，外刃接触闪白，S 形蓄能只响一次",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs.at(-1)!;
    Object.assign(r.tail!,{id:"saber"});
    s.ang=0;
    let flash=0,charged=0;
    const draw=g.fxs.draw.bind(g.fxs);
    g.fxs.draw=(...a)=>{
      if(a[0]==="star" && a[1]==="over" && a[5]===38 && a[7]===0xffffff)flash++;
      draw(...a);
    };
    const poke=(d:number)=>{
      const e=Object.assign(g.spawnEnemy("grunt")!,{x:s.x-d,y:s.y,r:7,armT:0,hp:1e5,maxHp:1e5});
      r.runT+=1;g.updatePassives(1/60);flash=0;g.renderWorld();
      const result={hit:e.hp<1e5,flash};g.enemies=[];
      return result;
    };
    const inner=poke(32),outer=poke(92);
    g.save.data.meta.slots=2;
    while(r.segs.length<9 && g.addNormal()) {}
    r.tail!.wave=1;
    g.audio.tailCharge=()=>{charged++};
    for(const d of [0,30,60,30,0,30,60,30,0]) {
      r.segs.at(-1)!.ang=d*Math.PI/180;r.runT+=1/60;
      g.updatePassives(1/60);
    }
    return {inner,outer,charged};
  });
  expect(result.inner).toEqual({hit:true,flash:0});
  expect(result.outer).toEqual({hit:true,flash:1});
  expect(result.charged).toBe(1);
});

test("寒霜临界冰棱与冻结壳可区分，覆盖按敌群时间并集计入两种战报",async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    const spawn=()=>Object.assign(g.spawnEnemy("grunt")!,{x:g.cam.x+136,y:g.cam.y,armT:0,spd:0,hp:1e5,maxHp:1e5});
    const enemy=spawn();
    const draw=g.fxs.draw.bind(g.fxs),ice:string[]=[];
    g.fxs.draw=(...a)=>{
      if (a[1]==="status") ice.push(a[0]);
      draw(...a);
    };
    const state=()=>{
      ice.length=0;g.renderWorld();
      return {ice:ice.includes("iceShell"),shards:ice.filter(x=>x==="crystal").length};
    };
    const chill=()=>g.hurtEnemy(enemy,1,{src:"frost",freeze:.6,chill:1});
    chill();const early=state();chill();chill();const near=state();chill();const frozen=state();
    spawn().freezeT=.24;
    for(let i=0;i<32;i++){ g.tactics.update(g,1/30); g.updateEnemies(1/30); }
    return {early,near,frozen,duration:r.freezeCoverage,ui:g.settleAnalyticsHtml(),copy:g.buildBattleReport()};
  });
  expect(data.early).toEqual({ice:false,shards:5});
  expect(data.near).toEqual({ice:false,shards:9});
  expect(data.frozen.ice).toBe(true);
  expect(data.duration).toBeCloseTo(.6);
  for (const report of [data.ui,data.copy]) expect(report).toContain("冻结覆盖 0.60 秒");
});

test("连爆合并数字保留伤害账，关掉战斗数字后不浮字", async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    const {x,y}=r.segs[0];
    for(const offset of [36,64])Object.assign(g.spawnEnemy("grunt")!,{x:x+offset,y,armT:0,spd:0,hp:1e5,maxHp:1e5});
    g.settings.dmgNumbers=true;
    g.explode(x,y,99,11,"mine");
    g.explode(x,y,99,12,"heat_core");
    const texts=g.floats.map(f=>f.text);
    g.settings.dmgNumbers=false;g.floats=[];
    g.explode(x,y,99,11,"mine");
    return {texts,left:g.floats.length,mine:r.dmgByWeapon.mine,heat:r.dmgByWeapon.heat_core};
  });
  expect(data).toEqual({texts:["46 · 4击"],left:0,mine:44,heat:24});
});
