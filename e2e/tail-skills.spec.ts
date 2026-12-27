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
    g.terrain.barrels=[];
    g.hazards=[];
    g.lootRng=()=>.99;
    const h=g.run!.segs[0], tail=g.run!.segs.at(-1)!;
    Object.assign(tail,{x:h.x-240,y:h.y,ang:0});
  });
});

test("九种尾武必须主动施放，按武器和攻速冷却，不缓存盘踞和冷却内的输入",async({page})=>{
  const data=await page.evaluate(ids=>{
    const g=window.__NS.game,r=g.run!;
    let n=0;
    g.audio.shoot=()=>n++;
    const step=()=>{r.runT+=1/60;g.updatePassives(1/60);g.updateFx(1/60);};
    const tail=r.segs.at(-1)!;
    Object.assign(g.spawnEnemy("grunt")!,{x:tail.x-22,y:tail.y,hp:1e7,maxHp:1e7,armT:0});
    return [[0,0],[4,0],[0,6],[4,6]].flatMap(([speed,haste])=>ids.map(([id,cd])=>{
      g.save.data.meta.tailHaste=haste;
      Object.assign(r.tail!,{id,speed});
      n=0;
      g.bullets=[];
      for(let i=0;i<180;i++)step();
      const idle=n;
      const shots=g.bullets.length;
      g.coil.s.phase="hold";
      const held=g.useTailSkill();
      g.coil.s.phase="idle";
      step();
      const begin=r.runT;
      const first=g.useTailSkill(), spam=g.useTailSkill();
      for(let i=0;i<65;i++)step();
      const strikes=n;
      r.runT=begin+cd/.85/(1+.05*(speed+haste))-.001;
      const early=g.useTailSkill();
      r.runT+=.002;
      const ready=g.useTailSkill();
      return {id,speed,idle,shots,held,first,spam,strikes,early,ready};
    }));
  },TAIL_IDS.map(id=>[id,TAILS[id].cooldown] as const));
  for(const x of data) expect(x,x.id+" · "+x.speed).toMatchObject({
    idle:0,shots:0,held:false,first:true,spam:false,strikes:2,early:false,ready:true,
  });
});

test("九种尾武接触命中按各自的新间隔触发，满级攻速也不提前一毫秒",async({page})=>{
  const rows=await page.evaluate(weapons=>{
    const g=window.__NS.game,r=g.run!,tail=r.segs.at(-1)!;
    return [[0,0],[4,0],[0,5],[4,5]].flatMap(([speed,rate])=>weapons.map(({id,period,reach})=>{
      g.save.data.meta.tailRate=rate;
      Object.assign(r.tail!,{id,speed});
      g.enemies=[];
      const enemy=Object.assign(g.spawnEnemy("grunt")!,{
        x:tail.x-reach,y:tail.y,r:6,hp:10000,maxHp:10000,armT:0,elite:false,
      });
      const hit=(seconds:number)=>{
        r.runT+=seconds;
        const before=enemy.hp;
        g.updatePassives(1/60);
        return enemy.hp<before;
      };
      const gap=period/.85/(1+.08*speed+.06*rate);
      return {id,speed,hits:[hit(1),hit(gap-.001),hit(.001)]};
    }));
  },TAIL_IDS.map(id=>({id,period:TAILS[id].period,reach:TAILS[id].reach})));
  for(const row of rows) expect(row.hits,row.id+" · "+row.speed).toEqual([true,false,true]);
});

test("单次尾技可以命中侧面、勾回、穿刺、折返和反射敌弹",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs.at(-1)!;
    const spawn=(x:number,y=0)=>Object.assign(g.spawnEnemy("grunt")!,{
        x:s.x-x,y:s.y+y,r:8,hp:10000,maxHp:10000,armT:0,elite:false
    });
    const hit=(id:TailId)=>{
      r.tail!.id=id;
      if(!g.useTailSkill()) throw Error(id+" rejected");
      const frames=id==="disc" ? 8 : 38;
      for(let i=0;i<frames;i++){
        r.runT+=1/60;
        g.updatePassives(1/60);
      }
      g.renderWorld();g.app.render();
    };
    const edge=spawn(22,43), back=spawn(-60);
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
  expect(result.shots).toEqual(["tail_blade","tail_blade"]);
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
        g.updatePassives(1/60);
        return start-target.hp;
      });
    };
    const blade=series("blade",.4), saw=series("saw",.15);
    const tip=strike("saber",83,0)/strike("saber",34,0);
    const execute=strike("axe",58,0,2900)/strike("axe",58,0);
    g.enemies=[];
    const center=spawn(74), other=spawn(74,62);
    r.tail!.id="hammer";
    r.runT+=1;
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
    spawn(30,0);
    const rear=spawn(222,0);
    const lance=shoot("lance") && rear.hp<10000;
    g.enemies=[];
    spawn(30,0);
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

test("六节学会剑气后只有按键收招才发射，近战长度与横扫角度可分开强化", async ({page})=>{
  const result = await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!;
    for(let i=r.segs.length;i<=6;i++) g.addNormal();
    const s=r.segs.at(-1)!;
    const spawn=(d:number,angle:number)=>Object.assign(g.spawnEnemy("grunt")!,{
      x:s.x-d*Math.cos(angle), y:s.y+d*Math.sin(angle),armT:0,hp:1e5,maxHp:1e5,r:3
    });
    const hit=(reach:number,arc:number)=>{
      Object.assign(r.tail!,{id:"blade",reach,arc,wave:0});
      g.enemies=[];
      const long=spawn(130,0),wide=spawn(83,1.78);
      r.runT+=5;
      if (!g.useTailSkill()) throw Error("unavailable");
      for(let i=0;i<43;i++) {
        r.runT+=1/60;
        g.updatePassives(1/60);
      }
      return [long.hp<long.maxHp,wide.hp<wide.maxHp];
    };
    const base=hit(0,0),length=hit(3,0),area=hit(0,3);
    g.enemies=[];
    const enemy=spawn(210,0);
    Object.assign(r.tail!,{id:"blade",reach:0,arc:0,wave:1});
    const step=()=>{
      r.runT+=1/60;
      g.updatePassives(1/60);
      g.updateFx(1/60);
    };
    for(let i=0;i<270;i++) step();
    const early=enemy.hp;
    if (!g.useTailSkill()) throw Error("unavailable");
    for(let i=0;i<62;i++) step();
    g.renderWorld();
    g.app.render();
    return {base,length,area,early,late:enemy.hp};
  });
  expect(result.base).toEqual([false,false]);
  expect(result.length).toEqual([true,false]);
  expect(result.area).toEqual([false,true]);
  expect(result.early).toBe(1e5);
  expect(result.late).toBeLessThan(result.early);
});

test("待机刀尖静止，主动出招后收刀归位，减弱动态时保持静态", async ({page})=>{
  const frames=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    const put=g.sprites.put;
    const result:{y:number;angle:number}[]=[];
    g.sprites.put=(...args)=>{
      if (args[0]==="melee:0") result.push({y:args[3],angle:args[4]});
      put(...args);
    };
    const step=(dt:number)=>{
      r.runT+=dt;
      g.updatePassives(dt);
      g.renderWorld();
      g.app.render();
    };
    step(.4);step(.12);
    for(const reduced of [false,true]) {
      g.settings.reduceMotion=reduced;
      if (!g.useTailSkill()) throw Error("unavailable");
      step(.055);step(.16);step(3.2);
    }
    g.sprites.put=put;
    return result;
  });
  expect(frames).toHaveLength(8);
  expect(frames[1]).toEqual(frames[0]);
  expect(Math.abs(frames[2].angle-frames[3].angle)).toBeGreaterThan(2);
  expect(Math.abs(frames[2].y-frames[3].y)).toBeGreaterThan(65);
  for(const frame of frames.slice(4))expect(frame).toEqual(frames[0]);
});

test("长蛇的收招延迟回响只向前释放一次，S 形蓄能强化主动收招",async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.save.data.meta.slots=2;
    while(r.segs.length<9 && g.addNormal()) {}
    const h=r.segs[0],tail=r.segs.at(-1)!;
    Object.assign(tail,{x:h.x-350,y:h.y,ang:0});
    h.ang=0;
    const front=Object.assign(g.spawnEnemy("grunt")!,{x:h.x+64,y:h.y,r:8,hp:1e5,maxHp:1e5,armT:0});
    const step=(deg:number)=>{
      tail.ang=deg*Math.PI/180;
      r.runT+=1/60;
      g.updatePassives(1/60);
    };
    const cast=()=>{
      if(!g.useTailSkill()) throw Error("not ready");
      const start=front.hp;
      for(let i=0;i<18;i++)step(0);
      const early=start-front.hp;
      for(let i=0;i<15;i++)step(0);
      const late=start-front.hp;
      for(let i=0;i<170;i++)step(0);
      return [early,late,start-front.hp];
    };
    const uncharged=cast();
    r.tail!.wave=1;
    for (const d of [0,30,60,30,0]) step(d);
    const stored=front.hp;
    const charged=cast();
    r.chips=["tail_blade"];
    const plasma=cast();
    r.tail!.speed=4;
    const faster=cast();
    return {uncharged,charged,stored,plasma,faster};
  });
  expect(data.uncharged[0]).toBe(0);
  expect(data.uncharged[1]).toBeCloseTo(22*1.32*2.4*.5);
  expect(data.uncharged[2]).toBe(data.uncharged[1]);
  expect(data.stored).toBeCloseTo(1e5-data.uncharged[1]);
  expect(data.charged[1]).toBeCloseTo(1.5*data.uncharged[1]);
  expect(data.charged[2]).toBe(data.charged[1]);
  expect(data.plasma[1]).toBeCloseTo((22*1.32+28*.34)*2.4*.5);
  expect(data.faster[1]).toBeCloseTo(data.plasma[1]);
});

test("一按只挥一次，六节强化飞轮、重锤和棱镜盾也只产生一次主动判定",async({page})=>{
  const result=await page.evaluate(ids=>{
    const g=window.__NS.game,r=g.run!,h=r.segs[0];
    while(r.segs.length<7 && g.addNormal()) {}
    const s=r.segs.at(-1)!;
    Object.assign(s,{x:h.x-240,y:h.y,ang:0});
    const enemy=Object.assign(g.spawnEnemy("grunt")!,{
      x:s.x-40,y:s.y,r:8,hp:1e5,maxHp:1e5,armT:0,elite:false,
    });
    const hits:number[]=[];
    g.hurtEnemy=(_,dmg)=>hits.push(dmg);
    const cast=(id:TailId,wave:number)=>{
      Object.assign(r.tail!,{id,wave});
      enemy.x=s.x-40;
      g.bullets=[];hits.length=0;
      if(!g.useTailSkill())throw Error(id);
      const step=(dt:number)=>{r.runT+=dt;g.updatePassives(dt)};
      step(.12);
      const early=hits.length+g.bullets.length;
      step(.02);
      const hit=hits.length+g.bullets.length;
      step(.2);
      const last=hits.length+g.bullets.length;
      return {id,wave,early,hit,last};
    };
    return [...ids.map(id=>cast(id,0)),cast("hammer",1),cast("aegis",1),cast("disc",1)];
  },TAIL_IDS);
  for(const row of result) expect(row,row.id+" / "+row.wave).toMatchObject({early:0,hit:1,last:1});
});
