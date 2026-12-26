import { expect, test } from "@playwright/test";

test("喷火器两次伤害判定之间保持连续，停火后残焰脱离喷口并散尽", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const got=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.terrain.walls=[];
    g.terrain.barrels=[];
    g.hazards=[];
    g.enemies=[];
    const r=g.run!,gun=r.segs[1];
    Object.assign(gun,{weaponId:"flamer",ang:0,aim:0});
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    const points:number[]=[];
    const draw=g.fxs.draw.bind(g.fxs);
    g.fxs.draw=(...args)=>{
      if(args[0].startsWith("jet") && (args[8]??1)>.12) points.push(args[2]-gun.x);
      draw(...args);
    };
    const samples=[];
    let immutable=true;
    for(let i=0;i<72;i++){
      if(i%9===0 && i<=36) g.fireWeapon(gun,1,syn,{angle:0,manual:true});
      r.runT+=1/60;
      g.updateBullets(1/60);
      const shots=JSON.stringify(g.bullets);
      points.length=0;
      g.renderWorld();
      immutable=immutable && shots===JSON.stringify(g.bullets);
      points.sort((a,b)=>a-b);
      if(i>=24 && i<=43) samples.push({
        start:points[0],end:points.at(-1)!,
        gap:Math.max(...points.map((x,k)=>x-(points[k-1]??x))),
      });
      if(i===55) samples.push({start:points[0],end:points.at(-1)!,gap:0});
    }
    return {immutable,cleared:points.length===0,residual:samples.pop(),samples};
  });
  expect(got.immutable).toBe(true);
  for(const frame of got.samples){
    expect(frame.start).toBeLessThan(33);
    expect(frame.end).toBeGreaterThan(81);
    expect(frame.gap).toBeLessThan(27);
  }
  expect(got.residual!.start).toBeGreaterThan(39);
  expect(got.cleared).toBe(true);
});
