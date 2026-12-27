import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.save.data.meta.bag = 1;
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.terrain = { chapter: 0, walls: [], pools: [], tufts: [], caves: [], rocks: [], barrels: [], grid: new Map() };
  });
});

test("普通、精英按概率掉落，首领必掉一枚且清场回收，空白普通波无保底", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const count = () => g.pickups.filter(p => p.chip).length;
    function kill(roll: number, elite = false) {
      g.lootRng = () => roll;
      const enemy = g.spawnEnemy("grunt", false)!;
      enemy.elite = elite;
      g.killEnemy(enemy);
      return count();
    }
    const drops = [kill(0.004), kill(0.009,true), kill(0.0009), kill(0.04,true)];
    g.pickups = [];
    g.phase = "cleanup";
    g.endWave(false);
    g.dispatchAct("waveReward", "0");
    const noFree = [count(), Object.keys(r.chipBag ?? {}).length];
    r.wave = 4;
    g.startWave();
    g.skipBossCutin();
    g.lootRng = () => 0.99;
    const boss = g.enemies.find(e => e.boss)!;
    g.killEnemy(boss);
    g.killEnemy(boss);
    const onGround = [count(), g.pickups.some(p => p.chip?.boss)];
    for (const other of g.enemies) g.killEnemy(other);
    g.endWave(true);
    return { drops, noFree, onGround, after: [count(), Object.keys(r.chipBag ?? {}).length, r.chips.length, r.chipFinds?.length] };
  });
  expect(result).toEqual({ drops: [0,1,2,2], noFree:[0,0], onGround:[1,true], after:[0,1,0,1] });
});

test("拾取不自动装配，回站可换槽、撤销选择和卸下，续档记住品质和装配", async ({ page }) => {
  await page.evaluate(() => {
    const g = window.__NS.game;
    const head = g.run!.segs[0];
    g.run!.wave = 1;
    g.pickups = [
      { x:head.x, y:head.y, kind:"relic", v:1, chip:{id:"blast_core", grade:3, boss:false} },
      { x:head.x, y:head.y, kind:"relic", v:1, chip:{id:"cryo_core", grade:2, boss:false} },
    ];
    g.updatePickups(0.01);
    g.dispatchAct("equipChip", "blast_core");
    g.togglePause();
  });
  await expect(page.locator(".pause-build")).toContainText("背包 · 回补给站装配");
  await expect(page.locator('[data-inspect-c="blast_core"]')).toContainText("传奇");
  await page.evaluate(() => {
    window.__NS.game.togglePause();
    window.__NS.skipToShop();
  });
  const active = () => page.evaluate(() => window.__NS.game.run!.chips);
  expect(await active()).toEqual([]);
  await expect(page.locator('[data-act="openService"]')).toContainText("新芯片 × 2");
  await page.locator('[data-act="openService"]').click();
  await expect(page.locator('[data-act="buyChip"]')).toHaveCount(0);
  await expect(page.locator(".chip-port.locked")).toHaveCount(5);
  const item = (id:string) => page.locator(`.chip-kit [data-inspect-c="${id}"]`);
  await expect(item("blast_core")).toContainText("传奇");
  await expect(item("cryo_core")).toContainText("史诗");
  await expect(page.locator(".chip-grid")).not.toContainText("伤害");
  // 查看不会修改装配，明确点选操作后才提交。
  const equip = async (id:string) => {
    const before = await active();
    await item(id).click();
    await expect(page.locator("#inspectLayer")).toContainText(id==="blast_core" ? "伤害 +48%" : "冻结时间 +60%");
    expect(await active()).toEqual(before);
    await page.locator(`[data-act="equipChip"][data-arg="${id}"]`).click();
    await expect(page.locator("#inspectLayer [role=dialog]")).toHaveCount(0);
  };
  await equip("blast_core");
  expect(await active()).toEqual(["blast_core"]);
  await equip("cryo_core");
  await page.locator('[data-act="cancelSwap"]').click();
  expect(await active()).toEqual(["blast_core"]);
  await equip("cryo_core");
  await expect(page.locator(".chip-swap")).toContainText("深冷凝晶");
  await equip("blast_core");
  expect(await active()).toEqual(["cryo_core"]);
  const saved = await page.evaluate(() => {
    const g = window.__NS.game;
    const resume = g.save.resume();
    return [resume?.run.chips, resume?.run.chipBag];
  });
  expect(saved).toEqual([["cryo_core"], {blast_core:3, cryo_core:2}]);
  await equip("cryo_core");
  expect(await active()).toEqual([]);
  await expect(page.locator(".chip-item")).toHaveCount(2);
});

test("装备格与背包只显示物品，悬停和点按可查看实际品质，关闭不改变装配", async ({page},info) => {
  await page.evaluate(() => {
    const g=window.__NS.game, r=g.run!;
    r.wave=1;
    r.socketUpgrades=1;
    r.chips=["arc_core"];
    r.chipBag={blast_core:3,cryo_core:2,arc_core:1,tail_blade:0};
    r.chipFinds=["cryo_core"];
    window.__NS.skipToShop();
  });
  const touch=!!info.project.use.hasTouch;
  const shop=page.locator('[data-act="openService"]');
  if (touch) await shop.tap(); else await shop.click();
  const tile=page.locator('.chip-item[data-inspect-c=blast_core]');
  const port=page.locator('.chip-port[data-inspect-c=arc_core]');
  const hint=page.locator('#inspectLayer [role=tooltip]');
  const popup=page.locator('#inspectLayer [role=dialog]');
  await expect(page.locator(".chip-grid .chip-item").first()).toHaveAttribute("data-inspect-c","cryo_core");
  await expect(page.locator(".chip-item em")).toHaveText("新");
  await expect(page.locator(".chip-kit")).not.toContainText("伤害");
  await expect(tile.locator("b")).toHaveText("爆破扩容");
  await expect(tile.locator("small")).toHaveText("传奇");
  if (touch) {
    if (page.viewportSize()!.width < page.viewportSize()!.height) await page.setViewportSize({width:320,height:568});
    await expect(page.locator(".chip-kit")).toBeVisible();
    expect(await page.locator(".shop-body").evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0);
    await port.tap();
    await expect(popup).toContainText("跳跃伤害 +20%");
    await expect(popup.locator(".inspect-equip")).toHaveText("卸下芯片");
    await popup.locator(".inspect-close").tap();
    await tile.tap();
  } else {
    await tile.hover();
    await expect(hint).toContainText("爆炸范围 +32%，伤害 +48%");
    await expect(hint.locator("button")).toHaveCount(0);
    await port.hover();
    await expect(hint).toContainText("跳跃伤害 +20%");
    await page.mouse.move(0,0);
    await expect(hint).toHaveCount(0);
    await tile.focus();
    await page.keyboard.press("Enter");
  }
  await expect(popup).toContainText("伤害 +48%");
  await expect(popup.locator(".inspect-equip")).toHaveText("装配芯片");
  await expect(popup.locator(".inspect-equip")).toBeInViewport({ratio:.99});
  if (touch) {
    await popup.locator(".inspect-close").tap();
  } else {
    await page.keyboard.press("Tab");
    await expect(popup.locator(".inspect-equip")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(tile).toBeFocused();
  }
  await expect(popup).toHaveCount(0);
  expect(await page.evaluate(()=>window.__NS.game.run!.chips)).toEqual(["arc_core"]);
  if (touch) {
    await tile.tap();
    await popup.locator(".inspect-equip").tap();
    expect(await page.evaluate(()=>window.__NS.game.run!.chips)).toEqual(["arc_core","blast_core"]);
  }
  await page.locator('[data-act="closeBench"]').click();
  await expect(page.locator(".station-home")).toBeVisible();
});

test("六类芯片直接改变实战命中、殉爆、冻结、跳跃和刀刃效果", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game;
    const r = g.run!;
    const {x,y} = r.segs[0];
    const foe = (offset:number) => {
      const e = g.spawnEnemy("grunt", false, {x:x+offset,y})!;
      return Object.assign(e, { x:x+offset,y,r:8,armT:0,hp:1000,maxHp:1000 });
    };
    g.lootRng = () => 0.99;
    const a = foe(80);
    const b = foe(120);
    const c = foe(180);
    r.level = 25;
    r.chipBag = { blast_core:1, cryo_core:1, heat_core:1, edge_core:1, arc_core:1, kinetic_core:1 };
    g.explode(x,y,65,100,"mine");
    const noChip = a.hp;
    r.chips = ["blast_core","cryo_core","heat_core","edge_core","arc_core","kinetic_core"];
    g.explode(x,y,65,100,"mine");
    const blast = noChip-a.hp;
    for(let i=0;i<4;i++) g.hurtEnemy(a,10,{src:"frost"});
    const before = a.hp;
    g.hurtEnemy(a,100,{src:"blade"});
    const edgeFrozen = before-a.hp;
    g.chain(a,1,10);
    const chain = [b.hp,c.hp];
    g.lootRng = () => 0.19;
    g.hurtEnemy(c,50,{src:"blaster"});
    const crit = chain[1]-c.hp;
    g.lootRng = () => 0.99;
    g.hurtEnemy(b,10,{src:"flamer"});
    g.killEnemy(b);
    const prev = c.hp;
    g.updateBullets(0.12);
    return { noChip, blast, edgeFrozen, chain, crit, burn:b.poisonT, slow:a.slowT, freeze:a.freezeT, splash:prev-c.hp, mul:g.dmgMul() };
  });
  expect(result.noChip).toBe(1000);
  expect(result.blast).toBeCloseTo(124);
  expect(result.freeze).toBeCloseTo(0.42);
  expect(result.slow).toBeCloseTo(0.6);
  expect(result.edgeFrozen).toBeCloseTo(156);
  expect(result.chain).toEqual([988,988]);
  expect(result.crit).toBe(100);
  expect(result.burn).toBe(2);
  expect(result.splash).toBeCloseTo(60 * 1.24 * result.mul);
});

test("传奇自动攻击芯片从掉落入库到装配，自动锁敌可接管，卸下恢复原设置",async ({page,isMobile})=>{
  const loot = await page.evaluate(()=>{
    const g=window.__NS.game, r=g.run!, h=r.segs[0];
    g.settings.touchAutoAttack=false;
    r.wave=1;
    const enemy=g.spawnEnemy("grunt")!;
    Object.assign(enemy,{x:h.x,y:h.y,armT:0});
    const rolls=[0,0,.9999,.9999]; // 掉落、传奇、非武器联动、最后一个候选
    g.lootRng=()=>rolls.shift() ?? .9999;
    g.killEnemy(enemy);
    g.updatePickups(0.01);
    window.__NS.skipToShop();
    return [r.chipBag?.auto_attack,g.save.data.chipStacks.auto_attack,g.save.data.chipsOwned.auto_attack,r.chips];
  });
  expect(loot).toEqual([3,[0,0,0,1],true,[]]);
  const equip=async()=>{
    await page.locator('[data-act="openService"]').click();
    await page.locator('.chip-kit [data-inspect-c="auto_attack"]').click();
    await expect(page.locator("#inspectLayer")).toContainText("传奇");
    await expect(page.locator("#inspectLayer")).toContainText("自动锁定");
    await expect(page.locator("#inspectLayer")).not.toContainText("全局伤害");
    await expect(page.locator("#inspectLayer .chip-fuse")).toHaveCount(0);
    await page.locator('[data-act="equipChip"][data-arg="auto_attack"]').click();
  };
  await equip();
  expect(await page.evaluate(()=>window.__NS.game.save.resume()?.run.chips)).toEqual(["auto_attack"]);
  const wave=async()=>page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,h=r.segs[0];
    g.startWave();
    g.terrain.walls=[]; g.terrain.barrels=[]; g.enemies=[];
    if (r.segs.length<3) g.addNormal();
    for (const s of r.segs) Object.assign(s,{x:h.x,y:h.y,cd:0});
    Object.assign(g.spawnEnemy("grunt")!,{x:h.x-100,y:h.y,armT:0});
    r.heading=0;
    g.input.touchAim=0;
    g.renderHud();
  });
  const shoot=async (touch=false)=>page.evaluate(touch=>{
    const g=window.__NS.game,r=g.run!;
    g.input.touchAiming=touch;
    g.bullets=[];
    for (const s of r.segs) s.cd=0;
    g.updateWeapons(1/60);
    return {lock:!!g.autoFocus,setting:g.settings.touchAutoAttack,shots:g.bullets.map(b=>[b.src,Math.sign(b.vx)])};
  },touch);
  const auto={lock:true,setting:false,shots:expect.arrayContaining([["blaster",-1],["subgun",-1]])};
  const manual={lock:false,setting:false,shots:expect.arrayContaining([["blaster",1],["subgun",1]])};
  const quiet={lock:false,setting:false,shots:[]};
  const projectileDamage=()=>page.evaluate(()=>{
    const g=window.__NS.game;
    return ["blaster","subgun"].map(id=>g.bullets.find(b=>b.src===id)!.dmg);
  });
  await wave();
  expect(await shoot()).toEqual(auto);
  const assistedDamage=await projectileDamage();
  expect(assistedDamage.every(n=>n>0)).toBe(true);
  if (isMobile) {
    expect(await shoot(true)).toEqual(manual);
    expect(await shoot()).toEqual(auto);
    const toggle=page.locator("#autoAttackBtn");
    await expect(toggle).toHaveAttribute("aria-pressed","true");
    await toggle.tap();
    expect(await shoot()).toEqual(quiet);
    await toggle.tap();
  } else {
    await page.keyboard.down("c");
    expect(await shoot()).toEqual(manual);
    await page.keyboard.up("c");
  }
  expect(await shoot()).toEqual(auto);
  await page.evaluate(()=>window.__NS.skipToShop());
  await equip();
  await wave();
  expect(await shoot()).toEqual(isMobile?quiet:manual);
  if (isMobile) expect(await shoot(true)).toEqual(manual);
  expect(await projectileDamage()).toEqual(assistedDamage);
});
