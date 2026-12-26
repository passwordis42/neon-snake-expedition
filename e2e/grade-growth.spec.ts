import { BASE_WEAPON_IDS } from "../src/config/weapons";
import { expect, test, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { signature } from "../src/gameplay/signature";
import { variantDesc, variantName } from "../src/gameplay/weaponMods";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

const spec = signature("blaster",3);

async function ready(page:Page) {
  await page.goto("/");
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
}

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    g.enemies=[];
    const r=g.run!;
    r.gold=300;
    Object.assign(r.segs[1],{grade:2,weaponLv:10,mods:{damage:14,rate:0,range:0,special:2,variant:3}});
  });
});

test("补给站合成传奇后可购买专属三阶，撤销和续档都保留变种，满阶改售火力",async({page})=>{
  await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.addNormal();
    g.giveWeapon("blaster",1,2,true);
    r.wave=1;
    window.__NS.skipToShop();
    r.shopOffers=[
      {kind:"weapon",id:"blaster",grade:2,stat:"damage"},
      {kind:"weapon",id:"blaster",grade:3,stat:"special"},
    ];
    g.renderShop();
  });
  const read=()=>page.evaluate(()=>{
    const r=window.__NS.game.run!;
    return {gold:r.gold,sold:r.shopOffers.map(c=>!!c.sold),
      guns:r.segs.filter(s=>s.weaponId).map(s=>[s.grade,s.copies,s.weaponLv,s.mods?.special,s.mods?.variant,s.mods?.damage])};
  });
  const cards=page.locator(".shop-offer");
  const upgrade=cards.nth(1).locator(".upgrade-gun");
  await expect(cards.first()).toContainText("合成传奇");
  // 传奇卡不能替史诗炮台越过专属上限。同一张卡在晋阶后立即显示三阶。
  await expect(upgrade).toContainText("火力强化");
  await cards.first().locator(".buy-btn").click();
  const merged=await read();
  expect(merged.guns).toEqual([[3,1,10,2,3,14]]);
  expect(merged.sold).toEqual([true,false]);
  await expect(upgrade).toContainText("特性升级");
  await expect(upgrade).toContainText(spec.name);
  await cards.nth(1).locator(".inspect-btn").click();
  await expect(page.locator("#inspectLayer")).toContainText(spec.name+" 3/3");
  await expect(page.locator("#inspectLayer")).toContainText(spec.desc);
  await page.locator("[data-act=inspectClose]").click();
  await upgrade.click();
  const learned=await read();
  expect(learned.guns).toEqual([[3,1,11,3,3,14]]);
  expect(learned.gold).toBeLessThan(merged.gold);
  await page.locator("[data-act=undoShop]").click();
  expect(await read()).toEqual(merged);
  await upgrade.click();
  await ready(page);
  await page.locator(".start-btn").click();
  await expect(page.locator(".shop-panel")).toBeVisible();
  expect(await read()).toEqual(learned);
  await expect(upgrade).toBeDisabled();

  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.shopOffers=[
      {kind:"weapon",id:"blaster",grade:3,stat:"variant"},
      {kind:"weapon",id:"blaster",grade:1,stat:"special"},
    ];
    g.renderShop();
  });
  const variant=cards.first().locator(".upgrade-gun");
  await expect(variant).toContainText("变种升级");
  await expect(variant).toContainText(variantName("blaster"));
  await cards.first().locator(".inspect-btn").click();
  await expect(page.locator("#inspectLayer")).toContainText(variantDesc("blaster",4));
  await page.locator("[data-act=inspectClose]").click();
  await variant.click();
  expect((await read()).guns).toEqual([[3,1,12,3,4,14]]);
  await expect(upgrade).toContainText("火力强化");
  await upgrade.click();
  expect((await read()).guns).toEqual([[3,1,13,3,4,36]]);
});

test("满载开箱晋升，收拢后实体炮台换装，清场专属卡准确指向同型中唯一未满阶的传奇",async({page})=>{
  const result=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,s=r.segs[1];
    s.copies=2;
    g.lootRng=()=>0;
    g.collect({kind:"crate",v:1,x:s.x,y:s.y});
    // 查看实际挂入场景的精灵，避开中途三片旧武器的拼装残影。
    const frame=()=>{
      g.renderWorld();
      g.app.render();
      return ([2,3] as const).map(grade=>{
        const texture=g.registry.get(g.registry.turret("blaster",grade).key);
        return g.actorLayer.children.filter(c=>"texture" in c && c.texture===texture).length;
      });
    };
    g.settings.reduceMotion=false;
    const first=frame();
    g.settings.reduceMotion=true;
    const reduced=frame();
    g.settings.reduceMotion=false;
    g.hullFx.tick(g,.9);
    const last=frame();
    return {first,reduced,last,gun:[s.grade,s.copies,s.weaponLv,s.mods?.special,s.mods?.variant],id:s.id};
  });
  expect(result).toMatchObject({first:[1,0],reduced:[0,1],last:[0,1],gun:[3,1,11,2,3]});
  await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.addNormal();
    g.giveWeapon("blaster",1,0,true);
    g.addNormal();
    g.giveWeapon("blaster",10,3,true);
    r.segs[3].mods={damage:0,rate:0,range:0,special:3};
    r.openingDraft=1;
    g.phase="cleanup";
    g.endWave(false);
  });
  const card=page.locator(`.wave-reward [data-key="weapon:${result.id}:special"]`);
  await expect(card).toContainText("传奇专属特性");
  await expect(card).toContainText("传奇·脉冲枪");
  await expect(card).toContainText(spec.name+" 3/3");
  await expect(card).toContainText(spec.desc);
  await card.click();
  expect(await page.evaluate(()=>window.__NS.game.run!.segs.slice(1).map(s=>[s.weaponLv,s.mods?.special??0,s.mods?.variant??0])))
    .toEqual([[12,3,3],[1,0,0],[10,3,0]]);
});

test("同型双挂架交替换装保持独立，20 款武器各有四张可复用的实战贴图",async({page})=>{
  const errors=await page.evaluate(ids=>{
    const g=window.__NS.game, r=g.run!, registry=g.registry, first=r.segs[1];
    const second={...first,id:9999,x:first.x+60};
    r.segs.splice(2,0,second);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=48;
    const ctx=canvas.getContext("2d")!, errors:string[]=[];
    for (const id of ids) {
      const views=([0,1,2,3] as const).map(n=>registry.turret(id,n));
      const snapshots=views.map(view=>{
        const size=view.size*40;
        ctx.clearRect(0,0,48,48);
        ctx.drawImage(registry.image(view.key)!,24-size/2,24-size/2,size,size);
        return canvas.toDataURL();
      });
      if(new Set(snapshots).size!==4) errors.push(id+" 外观重复");
      first.weaponId=second.weaponId=id;
      for (const pair of [[0,3],[2,1],[3,0]] as const) {
        [first.grade,second.grade]=pair;
        g.renderWorld();
        for(const n of pair) {
          const view=registry.turret(id,n), tex=registry.get(view.key);
          if(view!==views[n] || !g.actorLayer.children.some(c=>"texture" in c && c.texture===tex && c.visible)) {
            errors.push(id+" 缺失品质 "+n);
          }
        }
      }
    }
    if(registry.turret("stormgun",3).key!==registry.turret("stormgun").key) errors.push("终极武器套用了基础外观");
    return errors;
  },BASE_WEAPON_IDS);
  expect(errors).toEqual([]);
});
