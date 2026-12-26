import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

async function ready(page:Page) {
  await page.waitForFunction(()=>window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
}

test.beforeEach(async({page})=>{
  await page.goto("/");
  await ready(page);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.startRun();
    g.startWave();
    g.enemies=[];
    g.bullets=[];
    g.lootRng=()=>.99;
  });
});

async function openDamage(page:Page) {
  await expect(page.locator(".pause-panel")).toBeVisible();
  await expect(page.locator(".damage-panel")).not.toBeVisible();
  await page.locator('[data-act="damageStats"]').click();
  await expect(page.getByRole("heading",{name:"伤害统计"})).toBeVisible();
  await expect(page.locator('[data-act="damageBack"]')).toBeInViewport({ratio:.99});
  expect(await page.evaluate(()=>window.__NS.game.state)).toBe("pause");
}

async function share(row:Locator, amount:number, percent:number) {
  await expect(row.locator(".damage-amount")).toHaveText(String(amount));
  await expect(row.locator(".damage-percent")).toHaveText(percent.toFixed(1)+"%");
}

test("零伤害时统计页独立显示武器与尾武，Esc 和返回按钮只退到暂停",async({page,isMobile})=>{
  if(isMobile) await page.setViewportSize({width:320,height:568});
  await page.evaluate(()=>window.__NS.game.togglePause());
  await openDamage(page);
  await expect(page.locator(".damage-total")).toHaveText("0");
  await share(page.locator('[data-damage-kind="weapon"]'),0,0);
  await share(page.locator('[data-damage-kind="tail"]'),0,0);
  await expect(page.locator(".damage-panel")).not.toContainText(/NaN|Infinity/);
  await page.keyboard.press("Escape");
  await openDamage(page);
  await page.locator('[data-act="damageBack"]').click();
  await expect(page.locator(".pause-panel")).toBeVisible();
  expect(await page.evaluate(()=>window.__NS.game.state)).toBe("pause");
  await page.locator('.pause-panel [data-act="resume"]').click();
  expect(await page.evaluate(()=>window.__NS.game.state)).toBe("play");
});

test("同型炮在弹道中换位，蛇尾与撞击分列，售出重装及续档不挪用历史伤害",async({page})=>{
  const actual=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!;
    g.addNormal();
    if(!g.giveWeapon("blaster",1,0,true)) throw Error("第二把脉冲枪加装失败");
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    const target=(hp:number,x:number,y:number)=>{
      g.enemies=[];
      return Object.assign(g.spawnEnemy("grunt")!,{x,y,hp,maxHp:hp,armT:0,r:8});
    };
    // 两次都由第一节发射，首发出膛后、命中前交换实体。同一型号不能按蛇节序号归集。
    for(const hp of [3,6]){
      if(!g.fireWeapon(r.segs[1],1,syn,{angle:0,manual:true})) throw Error("未发射脉冲弹");
      const b=g.bullets.at(-1)!;
      target(hp,b.x+b.vx*.1,b.y+b.vy*.1);
      if(hp===3) g.swapSegs(1,2);
      g.updateBullets(.1);
    }
    const tail=r.segs.at(-1)!;
    tail.ang=0;
    target(9,tail.x-35,tail.y);
    g.updatePassives(1/60);
    g.hurtEnemy(target(12,tail.x+100,tail.y),100,{src:"ram",ram:true});
    g.togglePause();
    return [r.dmgAcc,r.dmgByWeapon.blaster,r.dmgByWeapon.tail_blade,r.dmgByWeapon.ram];
  });
  expect(actual).toEqual([30,9,9,12]);
  const weapon=(n:number)=>page.locator('[data-damage-kind="weapon"][data-damage-slot="'+n+'"]');
  const tail=page.locator('[data-damage-kind="tail"]');
  const history=page.locator('[data-damage-kind="history"]');
  await openDamage(page);
  await expect(page.locator(".damage-total")).toHaveText("30");
  await expect(page.locator('[data-damage-kind="weapon"]').filter({hasText:"脉冲枪"})).toHaveCount(2);
  await share(weapon(1),6,20);
  await share(weapon(2),3,10);
  await expect(tail).toContainText("蛇尾近战");
  await share(tail,9,30);
  await expect(page.locator('[data-damage-kind="other"]')).toContainText("加速撞击");
  await share(page.locator('[data-damage-kind="other"]'),12,40);
  await expect(history).toHaveCount(0);
  expect(await page.locator(".damage-scroll").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.locator('[data-act="damageBack"]').click();
  await page.locator('.pause-panel [data-act="resume"]').click();
  await page.evaluate(()=>{
    const g=window.__NS.game;
    g.showShop();
    g.shopSel=2;
    g.onAct("sell","");
    if(!g.giveWeapon("blaster",1,0,true)) throw Error("同一挂点重新加装失败");
    g.startWave();
    g.togglePause();
  });
  const checkHistory=async()=>{
    await openDamage(page);
    await expect(page.locator(".damage-total")).toHaveText("30");
    await share(weapon(1),6,20);
    await share(weapon(2),0,0);
    await share(tail,9,30);
    await share(history,3,10);
    await share(page.locator('[data-damage-kind="other"]'),12,40);
  };
  await checkHistory();
  await page.reload();
  await ready(page);
  await page.evaluate(()=>{
    const g=window.__NS.game;
    const point=g.save.resume();
    if(!point || point.stage!=="wave") throw Error("未能读取波首断点");
    g.startRun(point);
    g.startWave();
    g.togglePause();
  });
  await checkHistory();
});
