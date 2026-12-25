import { expect, test } from "@playwright/test";
import { TAIL_IDS, TAILS, type TailId } from "../src/gameplay/tail";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game:Game; skipToShop():void } }
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies=[];
    g.bullets=[];
    g.terrain.walls=[];
    g.lootRng=()=>.99;
    const h=g.run!.segs[0], tail=g.run!.segs.at(-1)!;
    Object.assign(tail,{x:h.x-240,y:h.y,ang:0});
  });
});

test("九种尾武按独立攻速计时，连点不能绕过冷却，盘踞时取消按下沿",async({page})=>{
  const result=await page.evaluate(ids=>{
    const g=window.__NS.game,r=g.run!;
    let n=0;
    g.audio.shoot=()=>n++;
    const step=()=>{r.runT+=1/60;g.updatePassives(1/60);g.updateFx(1/60);};
    g.input.meleeTap=true;
    step();
    const tap=n;
    for(let i=0;i<10;i++){g.input.meleeTap=true;step();}
    const spam=n;
    for(let i=0;i<30;i++)step();
    g.coil.s.phase="hold";
    g.input.meleeTap=true;
    step();
    g.coil.s.phase="idle";
    step();
    const coil=n;
    g.input.melee=true;
    const timing=[0,4].flatMap(speed=>ids.map(id=>{
      Object.assign(r.tail!,{id,speed});
      // 更换尾武时测试从第一击计时。第一把沿用已冷却的空闲双月尾刃。
      n=0;
      for(let i=0;i<180;i++)step();
      g.bullets=[];
      return {id,speed,attacks:n};
    }));
    return {tap,spam,coil,timing};
  },TAIL_IDS);
  expect(result).toMatchObject({tap:1,spam:1,coil:1});
  for(const x of result.timing) {
    const expected=Math.ceil(3*(1+.2*x.speed)/TAILS[x.id].period);
    expect(Math.abs(x.attacks-expected),x.id+" · "+x.speed).toBeLessThanOrEqual(1);
  }
});

test("主动挥击命中侧面、勾回、穿刺、折返、挡弹均在实际碰撞中生效",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs.at(-1)!;
    const spawn=(x:number,y=0)=>Object.assign(g.spawnEnemy("grunt")!,{
        x:s.x-x,y:s.y+y,r:8,hp:10000,maxHp:10000,armT:0,elite:false
    });
    const hit=(id:TailId)=>{
      r.tail!.id=id;
      r.runT+=1/60;
      g.input.meleeTap=true;
      g.updatePassives(1/60);
      g.renderWorld();g.app.render();
    };
    const edge=spawn(22,43), back=spawn(-60);
    g.updatePassives(1/60);
    const before=edge.hp;
    hit("blade");
    const side=edge.hp;
    g.enemies=[];
    const near=spawn(80),far=spawn(212),wide=spawn(150,54);
    hit("lance");
    const line=[near.hp,far.hp,wide.hp];
    g.enemies=[];
    const hooks=[spawn(128),spawn(144,16),spawn(155,20)];
    const boss=Object.assign(spawn(123,28),{boss:true});
    hit("hook");
    const pull=hooks.map(t=>s.x-t.x);
    g.enemies=[];
    const target=spawn(102);
    hit("disc");
    for(let i=0;i<20;i++)g.updateBullets(1/60);
    const out=target.maxHp-target.hp;
    for(let i=0;i<35;i++)g.updateBullets(1/60);
    const both=target.maxHp-target.hp;
    g.enemies=[];
    g.bullets=[];
    const foe=spawn(205);
    for(let i=0;i<2;i++)g.spawnBullet(s.x-63,s.y,0,{spd:190,r:5,enemy:true,life:1,dmg:20,color:"#ff0000",alpha:1});
    hit("aegis");
    const shots=g.bullets.map(b=>b.enemy?"red":b.src).sort();
    for(let i=0;i<18;i++)g.updateBullets(1/60);
    return {before,side,back:back.hp,line,pull,boss:s.x-boss.x,out,both,shots,foe:foe.hp};
  });
  expect(result.before).toBe(10000);
  expect(result.side).toBeLessThan(10000);
  expect(result.back).toBe(10000);
  expect(result.line[0]).toBeLessThan(10000);
  expect(result.line[1]).toBeLessThan(10000);
  expect(result.line[2]).toBe(10000);
  expect(result.pull[0]).toBeLessThan(128);
  expect(result.pull[1]).toBeLessThan(144);
  expect(result.pull[2]).toBe(155);
  expect(result.boss).toBe(123);
  expect(result.out).toBeGreaterThan(0);
  expect(result.both).toBeCloseTo(result.out*2);
  expect(result.shots).toEqual(["red","tail_blade"]);
  expect(result.foe).toBeLessThan(10000);
});

test("双月次击、刀尖增幅、战斧处决、锯齿过载与锤击溅射使用独立倍率",async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs.at(-1)!;
    const spawn=(x:number,y=0)=>Object.assign(g.spawnEnemy("grunt")!,{
      x:s.x-x,y:s.y+y,r:6,hp:10000,maxHp:10000,armT:0,elite:false
    });
    const strike=(id:TailId, x:number, y:number, hp=10000) => {
      g.enemies=[];
      const enemy=spawn(x,y);
      enemy.hp=hp;
      r.tail!.id=id;
      const before=enemy.hp;
      r.runT+=1;
      g.input.meleeTap=true;
      g.updatePassives(1/60);
      return before-enemy.hp;
    };
    const series=(id:TailId, gap:number) => {
      g.enemies=[];
      const target=spawn(43);
      r.tail!.id=id;
      return [1,2,3].map(()=>{
        const start=target.hp;
        r.runT+=gap;
        g.input.meleeTap=true;
        g.updatePassives(1/60);
        return start-target.hp;
      });
    };
    const blade=series("blade",.35), saw=series("saw",.13);
    const tip=strike("saber",83,0)/strike("saber",34,0);
    const execute=strike("axe",58,0,2900)/strike("axe",58,0);
    g.enemies=[];
    const center=spawn(74), other=spawn(74,62);
    r.tail!.id="hammer";
    r.runT+=1;
    g.input.meleeTap=true;
    g.updatePassives(1/60);
    return {blade,saw,tip,execute,shock:(10000-other.hp)/(10000-center.hp)};
  });
  expect(data.blade[1]/data.blade[0]).toBeCloseTo(1.6);
  expect(data.saw[2]/data.saw[0]).toBeCloseTo(2);
  expect(data.tip).toBeCloseTo(1.45);
  expect(data.execute).toBeCloseTo(1.65);
  expect(data.shock).toBeCloseTo(.45);
});

test("御刃天枢复制枪的贯穿、钩的牵引、轮的折返与盾的反弹",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs[1];
    Object.assign(s,{weaponId:"valkyrie",kind:"ultimate",weaponLv:1});
    const spawn=(x:number,y:number)=>Object.assign(g.spawnEnemy("grunt")!,{
      x:s.x+x,y:s.y-34+y,r:10,hp:10000,maxHp:10000,armT:0,elite:false
    });
    const shoot=(id:TailId)=>{
      r.tail!.id=id;
      const fired=g.fireWeapon(s,1,{dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0});
      g.renderWorld();g.app.render();
      return fired;
    };
    spawn(50,0);
    const rear=spawn(222,0);
    const lance=shoot("lance") && rear.hp<10000;
    g.enemies=[];
    spawn(50,0);
    const side=spawn(50,103);
    const old=side.y;
    const hook=shoot("hook") && side.y<old;
    const disc=shoot("disc") && g.bullets.some(b=>b.src==="valkyrie" && b.boomer);
    g.bullets=[];
    g.spawnBullet(s.x,s.y-34,0,{enemy:true,dmg:10,life:1,spd:150,alpha:1,r:4,color:"#ff0000"});
    const aegis=shoot("aegis") && g.bullets.some(b=>b.src==="valkyrie" && !b.enemy);
    return {lance,hook,disc,aegis};
  });
  expect(result).toEqual({lance:true,hook:true,disc:true,aegis:true});
});
