import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

test.beforeEach(async ({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady&&window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.app.ticker.stop();
    Object.assign(g.save.data.stats,{bestWave:20,runs:1,wins:1});
    g.save.data.meta.slots=6;
    g.save.data.tailResearch=["saber","hammer"];
    g.save.persist();
    g.startRun();
    g.startWave();
    for(let i=g.run!.segs.length;i<13;i++) g.addNormal();
    g.lootRng=()=>.99;
    g.terrain.walls=[];
    g.enemies=[];
  });
});

test("旧补给站续玩保留当前尾武，移除旧换装卡，旧操作和撤销都不能切换型号",async({page,isMobile})=>{
  const before=await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.gold=120;
    window.__NS.skipToShop();
    const point=g.save.resume()!;
    Object.assign(point.run.tail!,{id:"saber",unlocked:["blade","saber","hammer"],power:1});
    Object.assign(point.run,{shopOffers:[
      {kind:"tail",id:"hammer"},{kind:"mod",id:"power",sold:true},{kind:"mod",id:"wave"}
    ]});
    g.save.checkpoint(point);
    const old=g.save.resume()!;
    const offers=old.run.shopOffers;
    g.startRun(old);
    g.dispatchAct("fitTail","hammer");
    return {offers,id:g.run!.tail!.id,gold:g.run!.gold};
  });
  expect(before).toEqual({id:"saber",gold:120,offers:[{kind:"mod",id:"power",sold:true},{kind:"mod",id:"wave"}]});
  await expect(page.locator(".tail-summary")).toContainText("流光长刀");
  await expect(page.locator(".tail-offer")).toHaveCount(2);
  await expect(page.locator(".tail-offer .offer-notes")).toHaveText(["流光长刀"]);
  await expect(page.locator('[data-act="fitTail"]')).toHaveCount(0);
  await expect(page.locator('[data-act="modTail"][data-arg="power"]')).toBeDisabled();
  const press=(selector:string)=>isMobile ? page.locator(selector).tap() : page.locator(selector).click();
  await press('[data-act="modTail"][data-arg="wave"]');
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    const snapshot=g.save.resume()!;
    Object.assign(g.run!.shopUndo!,{offers:[...g.run!.shopUndo!.offers,{kind:"tail",id:"hammer"}]});
    return {rig:snapshot.run.tail,gold:snapshot.run.gold};
  })).toMatchObject({rig:{id:"saber",wave:1,power:1},gold:98});
  await press('[data-act="undoShop"]');
  expect(await page.evaluate(()=>{
    const g=window.__NS.game;
    g.dispatchAct("fitTail","hammer");
    const r=g.save.resume()!.run;
    return {rig:r.tail,gold:r.gold,offers:r.shopOffers};
  })).toMatchObject({rig:{id:"saber",wave:0,power:1},gold:120,offers:before.offers});
  await expect(page.locator(".tail-offer")).toHaveCount(2);
});

test("真身转向只蓄能，末节损毁仍可主动甩尾，御刃天枢同步追斩",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs.at(-1)!;
    const h=r.segs[0];
    h.ang=Math.PI; // 让蛇头回响背对追斩目标。
    const core=r.segs[1];
    Object.assign(core,{x:h.x,y:h.y,weaponId:"valkyrie",kind:"ultimate",weaponLv:1,cd:0});
    const testTarget=g.spawnEnemy("grunt")!;
    const other=g.spawnEnemy("grunt")!;
    Object.assign(s,{x:h.x-320,y:h.y,ang:0,hp:0,paralyzed:true});
    Object.assign(testTarget,{x:s.x-238,y:s.y,r:18,hp:10000,maxHp:10000,armT:0});
    Object.assign(other,{x:h.x+50,y:h.y,r:18,hp:10000,maxHp:10000,armT:0});
    Object.assign(r.tail!,{id:"saber",wave:1});
    for(let i=0;i<90;i++)g.tickWeaponTraits(1/60);
    const step=(degrees:number)=>{
      r.runT+=1/60;
      s.ang=degrees*Math.PI/180;
      g.updatePassives(1/60);
    };
    for(let i=0;i<=60;i+=4)step(i);
    const before=[testTarget.hp,other.hp];
    for(let i=60;i>=0;i-=4)step(i);
    for(let i=0;i<80;i++)step(0);
    const idle=[testTarget.hp,other.hp];
    const used=g.useTailSkill();
    for(let i=0;i<65;i++)step(0);
    g.renderWorld();g.app.render();
    return {before,idle,used,after:[testTarget.hp,other.hp],n:r.segs.length-1};
  });
  expect(result.n).toBe(12);
  expect(result.before).toEqual([10000,10000]);
  expect(result.idle).toEqual(result.before);
  expect(result.used).toBe(true);
  expect(result.after[0], "长刀剑气").toBeLessThan(10000);
  expect(result.after[1], "御刃天枢追斩").toBeLessThan(10000);
});

test("飞行专属增加真实机体与各自火力，不占额外装甲节",async({page})=>{
  const data=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs[1];
    const n=r.segs.length;
    const targets=[0,2,4].map(a=>Object.assign(g.spawnEnemy("grunt")!,{
      x:s.x+Math.cos(a)*200,y:s.y+Math.sin(a)*200,r:16,hp:5000,maxHp:5000,armT:0,
    }));
    return [0,1,2].flatMap(rank=>(["kestrel","kite","swift","sawwing","maul"] as const).map(id=>{
      Object.assign(s,{weaponId:id,kind:"weapon",cd:0,mods:{rate:0,damage:0,range:0,special:rank}});
      targets.forEach(e=>{e.hp=5000;e.kx=e.ky=0;});
      g.bullets=[];g.zones=[];
      for(let i=0;i<110;i++) g.tickWeaponTraits(1/60);
      g.updateWeapons(1/60);
      g.renderWorld();g.app.render();
      const shots=g.bullets.filter(b=>b.src===id);
      const tex=g.registry.get("turrets/"+id);
      const planes=g.actorLayer.children.filter(sp=>sp.visible && sp.alpha>0 && "texture" in sp && sp.texture===tex).length;
      return {id,rank,n:r.segs.length-n,planes,hits:id==="kestrel"?shots.length:targets.filter(e=>e.hp<5000).length};
    }));
  });
  for(const c of data) {
    const units=c.rank+1;
    expect(c,c.id).toMatchObject({n:0,planes:units,hits:c.id==="kestrel"?units*2:units});
  }
});

test("鼠标拖出战斗画布仍可瞄准，取消浏览器拖放与网页选区，松开出击",async({page,isMobile})=>{
  test.skip(isMobile);
  const prev=await page.evaluate(()=>{
    const el=document.querySelector("canvas")!;
    const field=document.querySelector("#stage canvas")||el;
    return ["dragstart","selectstart"].map(type=>field.dispatchEvent(new Event(type,{bubbles:true,cancelable:true})));
  });
  expect(prev).toEqual([false,false]);
  await page.mouse.move(500,350);
  await page.mouse.down();
  await page.mouse.move(1260,12,{steps:5});
  const hold=await page.evaluate(()=>{
    const g=window.__NS.game;
    for(let i=0;i<36;i++)g.updatePlay(1/60);
    return [g.coil.s.phase,document.getSelection()?.toString()];
  });
  expect(hold).toEqual(["hold",""]);
  await page.mouse.up();
  expect(await page.evaluate(()=>{const g=window.__NS.game;g.updatePlay(1/60);return g.coil.s.phase;})).toBe("strike");
});
