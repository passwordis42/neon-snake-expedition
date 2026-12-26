import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: {game: Game; skipToShop(): void} }
}
test.beforeEach(async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
  });
});
test("开场七枚零件与四金总量不变，转向才拿侧路钱，够买时才提示新炮",async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    const gems=g.pickups.filter(p=>p.kind==="gem");
    const start=g.pickups.filter(p=>p.kind==="coin").reduce((n,p)=>n+p.v,0);
    for(const p of gems.slice(0,4))g.collect(p);
    const grown=r.segs.length;
    g.waveT=9;
    g.openingRoute.tick(g);g.openingRoute.tick(g);
    const coins=g.pickups.filter(p=>p.sideCoin);
    const h=r.segs[0];
    const side=coins.map(c=>Math.abs((c.x-h.x)*Math.sin(r.heading)-(c.y-h.y)*Math.cos(r.heading)));
    for(const p of coins)g.collect(p);
    r.gold=7;
    g.enemies=[];g.phase="cleanup";
    g.endWave(false);
    return {n:gems.length,start,grown,side,gold:r.routeGold,text:document.querySelector(".route-recap")?.textContent};
  });
  expect(data).toMatchObject({n:7,start:1,grown:3,gold:3,text:"侧路 +3 金 · 够买新炮"});
  expect(data.side).toHaveLength(3);
  expect(Math.min(...data.side)).toBeGreaterThan(90);
});
test("第二波仅一次后方三追兵，停留可反击，不替玩家出招",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    r.wave=1;g.enemies=[];g.startWave();
    g.terrain.walls=[];g.settings.touchAutoAttack=false;
    g.waveT=3.05;
    g.openingRoute.tick(g);
    const tail=r.segs.at(-1)!;
    const positions=g.enemies.map(e=>(e.x-tail.x)*Math.cos(tail.ang)+(e.y-tail.y)*Math.sin(tail.ang));
    const pack=[...g.enemies],n=pack.length;
    const step=()=>{g.time+=1/60;g.updatePlay(1/60)};
    for(let i=0;i<54;i++)step();
    // 中间一只可能已被尾尖被动接触击杀。只把按键后对存活目标的击杀计入横斩。
    const survivors=pack.filter(e=>!e.dead),before=survivors.length;
    const manual=g.useTailSkill(),again=g.useTailSkill();
    for(let i=0;i<18;i++)step();
    const killed=survivors.filter(e=>e.dead).length;
    g.renderWorld();
    return {positions,n,before,manual,again,killed};
  });
  expect(result).toMatchObject({n:3,manual:true,again:false});
  expect(result.before).toBeGreaterThanOrEqual(2);
  expect(result.killed).toBeGreaterThanOrEqual(2);
  expect(result.positions.every(x=>x<0)).toBe(true);
});
test("停机显示修复阈值，恢复只提示一次，武器箱的实际投放与拾取可复制",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs[1];
    let starts=0,stops=0;
    g.audio.reconnect=()=>{starts++};g.audio.segmentBreak=()=>{stops++};
    g.breakSeg(s);g.breakSeg(s);g.renderWorld();g.renderHud();
    const text=document.querySelector(".segchip.para")?.textContent;
    s.hp=s.maxHp;g.updatePlay(1/60);g.updatePlay(1/60);g.renderHud();
    g.dropCrate(s.x,s.y,"timed");
    g.dropCrate(s.x,s.y,"orbital");
    g.collect(g.pickups.find(p=>p.crateSource==="timed")!);
    return {starts,stops,text,report:g.buildBattleReport()};
  });
  expect(result.text).toContain("修至30%");
  expect(result.starts).toBe(1);
  expect(result.stops).toBe(1);
  expect(result.report).toContain("定时 1/1 · 空投 0/1");
});
test("侧路贴墙停滞才提醒，持续转向不提示，切波后不重播旧提示",async({page})=>{
  const info=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,head=r.segs[0];
    const notices:string[]=[];
    const show=g.showBanner.bind(g),toast=g.pushCombatToast.bind(g);
    g.showBanner=(s)=>{notices.push(s);show(s)};
    g.pushCombatToast=(kind,s)=>{notices.push(s);toast(kind,s)};
    g.waveT=12;
    g.openingRoute.sideGold=3;
    g.openingRoute.offered=true;
    for(let i=0;i<24;i++){head.y+=24;g.openingRoute.tick(g,.1)}
    const moving=notices.length;
    for(let i=0;i<50;i++)g.openingRoute.tick(g,.1);
    const hints=notices.filter(s=>s.includes("前方受阻"));
    const heading=r.heading;
    g.pushCombatToast("lesson","已过期说明");
    r.wave=2;
    g.startWave();
    const active=g.isTouchUi()?g.combatToasts.current?.text:g.banner;
    return {moving,hints,active,heading};
  });
  expect(info.moving).toBe(0);
  expect(info.hints).toHaveLength(1);
  expect(info.heading).toBe(0);
  expect(info.active).toContain("横移避开冲锋");
});
