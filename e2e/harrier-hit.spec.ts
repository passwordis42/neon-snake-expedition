import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game:Game; skipToShop():void } }
}

test("实战鹞式在移动敌人上空投两枚，两次落地均伤敌，装填后能再次起飞",async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const hits=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    const r=g.run!,s=r.segs[1];
    Object.assign(s,{weaponId:"harrier",cd:0,mods:{damage:0,rate:0,range:0,bombLoad:1}});
    g.enemies=[]; g.zones=[]; g.terrain.walls=[]; g.terrain.barrels=[];
    const e=g.spawnEnemy("grunt")!;
    Object.assign(e,{x:s.x+240,y:s.y-90,hp:10000,maxHp:10000,armT:0,spd:134});
    const hits:{at:number;damage:number;offset:number}[]=[];
    const explode=g.explode.bind(g);
    g.explode=(x,y,r,d,src)=>{
      const hp=e.hp;
      explode(x,y,r,d,src);
      if(src==="harrier") hits.push({at:g.run!.runT,damage:hp-e.hp,offset:Math.hypot(x-e.x,y-e.y)});
    };
    for(let i=0;i<360 && hits.length<4;i++){
      const dt=1/60;
      r.runT+=dt;
      e.y+=e.spd*dt*(i%160<80?1:-1);
      g.tickWeaponTraits(dt);
      g.updateWeapons(dt);
      // 只保留鹞式的延时爆炸，排除副炮伤害。
      g.bullets=[];
      g.updateBullets(dt);
    }
    return hits;
  });
  expect(hits).toHaveLength(4);
  for(const hit of hits) {
    expect(hit.damage).toBeGreaterThan(0);
    expect(hit.offset).toBeLessThan(72);
  }
  expect(hits[1].at-hits[0].at).toBeCloseTo(.26,1);
  expect(hits[2].at-hits[1].at).toBeGreaterThan(1.4);
});
