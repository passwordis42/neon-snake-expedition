import { expect, test } from "@playwright/test";

test("霰弹覆盖完整扇面，火流越喷越宽，毒瓶越过前排落地，狙击手动与自动分开", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const got=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.terrain.walls=[];
    g.terrain.barrels=[];
    const gun=g.run!.segs[1];
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    const aim={angle:0,manual:true};
    gun.weaponId="shotgun";
    g.fireWeapon(gun,1,syn,aim);
    const angles=g.bullets.map(b=>Math.round(1000*Math.atan2(b.vy,b.vx)));
    g.bullets=[];
    gun.weaponId="flamer";
    g.fireWeapon(gun,1,syn,aim);
    const jet=g.bullets[0], size=jet.r;
    g.updateBullets(.22);
    const grew=jet.r>size*1.5;
    g.drawBullet(jet);
    const enemy=(dx:number,dy:number)=>Object.assign(g.spawnEnemy("grunt")!,{
      x:gun.x+dx,y:gun.y+dy,r:10,hp:100000,maxHp:100000,armT:0,boss:false,elite:false,
    });
    const front=enemy(35,0),back=enemy(190,0),elite=enemy(0,190),boss=enemy(-280,0);
    elite.elite=true;boss.boss=true;
    g.enemies=[front,back,elite,boss];
    const snipe=(manual=false)=>{
      g.bullets=[];
      gun.weaponId="sniper";
      g.fireWeapon(gun,1,syn,manual?aim:null);
      return Math.round(Math.atan2(g.bullets[0].vy,g.bullets[0].vx)*180/Math.PI);
    };
    const priority=[snipe(),snipe(true)];
    boss.armT=1;
    priority.push(snipe());
    g.bullets=[];
    gun.weaponId="poison";
    g.fireWeapon(gun,1,syn,{...aim,focus:back});
    const lob=g.bullets[0].lob!;
    // 投弹落点一经确定，经过的前排和移动中的目标都不会让抛射物提前爆炸。
    back.x+=200;
    g.updateBullets(lob.duration-.01);
    g.drawBullet(g.bullets[0]);
    const before=[front.hp,back.hp,g.zones.length];
    back.x-=200;
    g.updateBullets(.03);
    const pool=g.zones[0];
    return {angles,grew,priority,before,landed:Math.hypot(pool.x-back.x,pool.y-back.y), fixed:pool.x===lob.x && pool.y===lob.y,time:pool.t,
      front:front.hp,poisoned:back.hp<100000};
  });
  expect(got.angles).toEqual([-380,-228,-76,76,228,380]);
  expect(got.grew).toBe(true);
  expect(got.priority).toEqual([180,0,90]);
  expect(got.before).toEqual([100000,100000,0]);
  expect(got.fixed).toBe(true);
  expect(got.landed).toBeLessThanOrEqual(70*.65+1e-6);
  expect(got.time).toBeCloseTo(3.18);
  expect(got.front).toBe(100000);
  expect(got.poisoned).toBe(true);
});
