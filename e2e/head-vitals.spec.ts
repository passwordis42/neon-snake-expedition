import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global { interface Window { __NS:{game:Game;skipToShop():void} } }

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("neonSnakeArmed_dualStick_v2","1"));
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    g.startRun(); g.startWave();
    g.enemies=[]; g.pickups=[]; g.hazards=[]; g.settings.shake="off";
    const [h]=g.run!.segs;
    Object.assign(g.cam,{x:h.x,y:h.y});
  });
});

test("受击亮起随身血盾，移动跟随，回满隐去，危血保持可见",async({page})=>{
  const got=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, [h,s]=r.segs;
    function frame(){
      g.renderWorld();g.app.render();
      const v=g.headVitals, b=v.bounds;
      return {shown:v.root.visible, alpha:v.root.alpha, numbers:v.root.children.flatMap(c=>"text" in c?[c.text]:[]),
        left:b?.left,inside:b && b.top>=0 && b.left>=0 && b.bottom<=g.viewH && b.right<=g.viewW};
    }
    const start=frame();
    s.invuln=0; g.hurtSeg(s,2); g.hurtSeg(h,2);
    const safe=frame();
    h.invuln=0; g.hurtSeg(h,16);
    const shield=frame();
    h.x+=48/g.zoom; h.invuln=0; g.hurtSeg(h,19);
    const hurt=frame();
    h.shieldDelay=0; r.runT+=6;
    const charging=frame();
    h.shield=h.shieldMax; r.runT+=1;
    const hidden=frame();
    h.hp=5; frame(); r.runT+=12;
    return {start,safe,shield,hurt,charging,hidden,low:frame()};
  });
  expect(got.start.shown||got.safe.shown||got.hidden.shown).toBe(false);
  expect(got.shield).toMatchObject({shown:true,numbers:["2","30"],inside:true});
  expect(got.hurt).toMatchObject({shown:true,numbers:["0","22"],inside:true});
  expect(got.hurt.left!-got.shield.left!).toBeCloseTo(48,0);
  expect(got.charging.alpha).toBeCloseTo(.78);
  expect(got.low).toMatchObject({shown:true,numbers:["10","5"],inside:true});
});

test("初始蛇头 10 甲，首波爬虫轻击按递减护甲结算，不回复时第 11 次击毁",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, [h,s]=g.run!.segs;
    const init=[h.hp,h.shield,h.armor,s.hp,s.shield,s.armor];
    const e=g.spawnEnemy("grunt")!;
    const hits=Array.from({length:11},()=>{
      h.invuln=0;
      g.hurtSeg(h,e.dmg,"爬虫");
      return {hp:h.hp,shield:h.shield,state:g.state};
    });
    return {init,dmg:e.dmg,hits};
  });
  expect(result.init).toEqual([30,10,10,48,5,0]);
  expect(result.dmg).toBeCloseTo(9.84);
  const loss=7.38**2 / (7.38+10-2.46);
  expect(result.hits[0].hp).toBe(30);
  expect(result.hits[0].shield).toBeCloseTo(10-loss);
  expect(result.hits[2].shield).toBe(0);
  expect(result.hits[2].hp).toBeCloseTo(40-3*loss);
  expect(result.hits[9].hp).toBeCloseTo(40-10*loss);
  expect(result.hits[9].state).toBe("play");
  expect(result.hits[10].state).toBe("dying");
});

test("精英接触和敌弹在蛇头只扣一次基础护甲，蛇身伤害不变",async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game, [h,s]=g.run!.segs;
    Object.assign(g.terrain,{caves:[],rocks:[],walls:[],barrels:[],pools:[],tufts:[],grid:new Map()});
    Object.assign(h,{invuln:0,shield:0,cover:false});
    Object.assign(s,{invuln:0,shield:0,cover:false,x:h.x-120,y:h.y});
    const tank=Object.assign(g.spawnEnemy("tank",true)!,{x:h.x+1,y:h.y,spd:0,armT:0});
    g.tactics.update(g,1/60);
    g.updateEnemies(1/60);
    const contact=h.maxHp-h.hp;
    g.enemies=[];
    for(const target of [h,s]){
      target.hp=target.maxHp;
      target.invuln=0;
      g.spawnBullet(target.x-5,target.y,0,{spd:300,dmg:16,r:5,color:"#ff4d9a",alpha:1,life:2,enemy:true});
      g.updateBullets(1/60);
    }
    return {elite:tank.elite,incoming:tank.dmg,contact,head:h.maxHp-h.hp,body:s.maxHp-s.hp};
  });
  expect(data).toMatchObject({elite:true,head:8,body:16});
  const raw=data.incoming;
  expect(data.contact).toBeCloseTo(raw>=40 ? raw-10 : (.75*raw)**2/(.5*raw+10));
});

test("蛇头独立进化，装枪增盾，合体只收回两份护盾，读档不重叠",async({page})=>{
  const got=await page.evaluate(()=>{
    const g=window.__NS.game;
    Object.assign(g.save.data.meta,{hp:5,headShield:5});
    g.startRun();g.startWave();
    const r=g.run!,[h,s]=r.segs;
    const read=()=>[h.hp,h.maxHp,h.shield,h.shieldMax];
    const start=read(); s.weaponLv=10;
    h.hp=h.maxHp/2; h.shield=h.shieldMax!/2;
    g.addNormal();const grew=read();
    g.giveWeapon("shotgun",10);g.grantTestGun("tesla",10);const three=read();
    g.confirmEvolve("stormgun");const one=read();
    g.save.checkpoint({run:r,stage:"wave"});g.startRun(g.save.resume()!);
    const x=g.run!.segs[0];
    return {start,grew,three,one,restored:[x.hp,x.maxHp,x.shield,x.shieldMax]};
  });
  expect(got).toEqual({start:[55,55,35,35],grew:[27.5,55,17.5,35],three:[27.5,55,27.5,55],
    one:[27.5,55,17.5,35],restored:[27.5,55,17.5,35]});
});

test("供弹、双机维修、击破充能与超载核心在实战结算生效",async({page})=>{
  const got=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, [h,s]=r.segs;
    Object.assign(g.save.data.meta,{rapidFeed:6,medicPower:3,ultBoost:5,killCharge:3});
    s.cd=2; g.updateWeapons(.1);const cd=s.cd;
    r.perks.allRate=8;s.cd=2;g.updateWeapons(.1);const stack=s.cd;
    g.addNormal();Object.assign(r.segs[2],{kind:"support",support:"medic",supportLevel:1,medicTwin:true,cd:0});
    h.hp-=10; s.hp-=10; g.updateSupport(2);
    const damage=[h.maxHp-h.hp,s.maxHp-s.hp];
    r.ult=0;
    for(let i=0;i<10;i++){
      const e=Object.assign(g.spawnEnemy("grunt")!,{xp:1,noLoot:false,gold:0});
      g.killEnemy(e);
    }
    const charged=r.ult;
    g.enemies=[];g.cutin=null;g.ultFx=null;g.state="play";
    // 暴击使用开局时保存的 lootRng 引用。这里仅验证非暴击的基础伤害。
    Object.assign(g,{lootRng:()=>.5});
    const enemy=Object.assign(g.spawnEnemy("grunt")!,g.cam,{hp:10000,maxHp:10000,armT:0});
    r.perks.ultpower=2;r.ult=100;g.tryUlt();
    return {cd,stack,damage,charged,ult:10000-enemy.hp};
  });
  expect(got.cd).toBeCloseTo(1.87);
  expect(got.stack).toBeCloseTo(1.862);
  got.damage.forEach(v=>expect(v).toBeCloseTo(6.1));
  expect(got.charged).toBe(3);
  expect(got.ult).toBe(4680);
});

test("蛇头受击分开显示实际扣盾与失血，无敌期不重复，致命一击不计溢出",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, [h]=r.segs;
    g.settings.hitFeedback="numbers"; g.settings.dmgNumbers=true;
    const read=()=>{
      g.renderWorld();
      const tag=document.querySelector<HTMLElement>(".head-loss:not([hidden])")!;
      const b=tag.getBoundingClientRect(), v=g.headVitals.bounds;
      return {
        text:Array.from(tag.children,el=>el.textContent),hp:h.hp,shield:h.shield,
        inside:b.left>=0 && b.top>=0 && b.right<=innerWidth && b.bottom<=innerHeight,
        overlaps:!!v && b.left<v.right && b.right>v.left && b.bottom>v.top && b.top<v.bottom,
      };
    };
    const hit=(n:number)=>{
      r.runT+=.55; h.invuln=0;
      g.hurtSeg(h,n);
    };
    hit(16); g.hurtSeg(h,16); const shield=read();
    hit(16); const split=read();
    hit(16); const hp=read();
    hit(99); const fatal=read();
    const state=g.state;
    g.runEnd(false);
    return {shield,split,hp,fatal,state,remaining:document.querySelectorAll(".seg-loss:not([hidden])").length};
  });
  expect(result.shield).toMatchObject({text:["盾 −8",""],hp:30,shield:2});
  expect(result.split).toMatchObject({text:["破盾 −2","血 −6"],hp:24,shield:0});
  expect(result.hp).toMatchObject({text:["","血 −8"],hp:16,shield:0});
  expect(result.fatal.text).toEqual(["","血 −16"]);
  expect(result.state).toBe("dying");
  expect(result.remaining).toBe(0);
  for(const tag of [result.shield,result.split,result.hp,result.fatal]){
    expect(tag.inside && !tag.overlaps).toBe(true);
  }
});

test("范围伤害优先保留蛇头，濒死过载按保留 1 血计算，遵守数字开关",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, [h]=r.segs;
    for(let i=0;i<4;i++)g.addNormal();
    r.chips.push("last_stand"); g.settings.hitFeedback="numbers"; g.settings.dmgNumbers=true;
    h.invuln=0; g.hurtSeg(h,99);
    for(const s of r.segs.slice(1)){ s.invuln=0; g.hurtSeg(s,1); }
    const tags=()=>{
      g.renderWorld();
      return Array.from(document.querySelectorAll(".head-loss:not([hidden]) span"),el=>el.textContent);
    };
    const visible=tags();
    g.settings.dmgNumbers=false; const quiet=tags();
    r.runT+=1.2;
    return {hp:h.hp,visible,quiet,expired:tags()};
  });
  expect(result).toEqual({hp:1,visible:["破盾 −10","血 −29"],quiet:["破盾","血"],expired:[]});
});
