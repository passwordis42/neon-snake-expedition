import { collectedRange } from "./collected-range";
import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { ENEMY } from "../src/config/enemies";
import { BOSSES } from "../src/config/campaign";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void }; }
}

test.beforeEach(async ({ page }) => {
  await collectedRange(page);
  await expect(page.locator("#rangeWeapon")).toBeVisible();
});

test("测试场中 60 种终极特性、原版与所有基础武器变种都能命中并统计", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", err => errors.push(err.message));
  const result = await page.evaluate(() => {
    const g = window.__NS.game, range = g.range!;
    g.app.ticker.stop();
    range.pause(false);
    // 批量验证结算，跳过中间帧绘制。每种组合都实际构建一次游戏场景。
    const draw = g.renderWorld.bind(g);
    g.renderWorld = () => {};
    const weapon = document.querySelector<HTMLSelectElement>("#rangeWeapon")!;
    const choice = document.querySelector<HTMLSelectElement>("#rangeTrait")!;
    const issues: string[] = [], traits = new Set<string>();
    let checked = 0;
    for (const option of Array.from(weapon.options)) {
      weapon.value = option.value;
      weapon.dispatchEvent(new Event("change"));
      const seg = g.run!.segs[1];
      if (choice.options.length !== (seg.kind === "ultimate" ? 6 : 3)) issues.push(option.value);
      for (let i = 0; i < choice.options.length; i++) {
        document.querySelector<HTMLButtonElement>(`#rangePicks button[data-index="${i}"]`)!.click();
        const key = option.value + "/" + (choice.value || "base");
        if (range.meter.total || g.bullets.length || g.zones.length || range.kills) issues.push("reset " + key);
        if (seg.weaponId !== option.value || choice.selectedIndex !== i) issues.push("equip " + key);
        if (seg.kind === "ultimate") {
          if ((seg.superTrait ?? "") !== choice.value || seg.mods) issues.push("trait " + key);
          if (i) traits.add(choice.value);
        } else if ((seg.mods?.variant ?? 0) !== Number(choice.value) || seg.superTrait) issues.push("variant " + key);
        for (let f = 0; f < 120; f++) range.frame(g,1/30);
        draw();
        if (!(range.meter.total > 0 && range.meter.peak > 0 && Number.isFinite(range.meter.total))) issues.push("damage " + key);
        if (g.enemies.length !== 1 || !g.enemies[0].rangeDummy || g.enemies[0].hp !== g.enemies[0].maxHp) issues.push("dummy " + key);
        checked++;
      }
    }
    return { issues, checked, traits: traits.size };
  });
  expect(result.issues).toEqual([]);
  expect(result.checked).toBe(12 * 6 + 20 * 3);
  expect(result.traits).toBe(60);
  expect(errors).toEqual([]);
});

test("射程只拉长激光，范围单独加宽光束与放大地雷，专属可与稀有变种叠加", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs[1];
    g.app.ticker.stop();
    const pick = (id: string, value: string) => {
      const el = document.getElementById("range" + id) as HTMLSelectElement;
      el.value = value;
      el.dispatchEvent(new Event("change"));
    };
    const enemy = (x: number, y: number) => Object.assign(g.spawnEnemy("grunt")!, { x, y, r: 4, hp: 1e4, maxHp: 1e4, armT: 0 });
    const areaVisible=()=>!document.getElementById("rangeArea")!.parentElement!.hidden;
    const visibility=["blaster","sniper","shotgun","kestrel","frost","missile","laser"].map(id=>{
      pick("Weapon",id);
      pick("Area","50");
      return [areaVisible(),s.mods?.area??0];
    });
    const beams: number[][] = [];
    const beam = g.fxs.beam.bind(g.fxs);
    g.fxs.beam = (...args) => { beams.push([args[3], args[4]]); beam(...args); };
    const fire = (distance: number, area: number) => {
      pick("Reach", String(distance));
      pick("Area", String(area));
      g.enemies = [];
      enemy(s.x + 90, s.y);
      const far = enemy(s.x + 500, s.y), side = enemy(s.x + 190, s.y + 17);
      g.updateWeapons(1 / 60);
      return [far.hp < 1e4, side.hp < 1e4];
    };
    const hit = [fire(0, 0), fire(50, 0), fire(0, 50)];
    pick("Weapon", "mine");
    const detonate = (area: number) => {
      pick("Area", String(area));
      g.enemies = [];
      g.updateWeapons(1 / 60);
      const z = g.zones.find(p => p.kind.startsWith("mine:"))!;
      const edge = enemy(z.x + 90, z.y);
      enemy(z.x, z.y);
      g.updateBullets(1 / 60);
      return [z.r, edge.hp < 1e4];
    };
    const mine = [detonate(0), detonate(50)];
    pick("Special", "2");
    pick("Trait", "4");
    const mods = s.mods;
    pick("Weapon", "starbreaker");
    pick("Reach", "25");
    pick("Area", "50");
    return { visibility, beams, hit, mine, mods, global: [!s.mods, g.globalRange(), g.globalArea()] };
  });
  expect(result.beams).toEqual([[440, 10], [660, 10], [440, 15]]);
  expect(result.hit).toEqual([[false, false], [true, false], [false, true]]);
  expect(result.mine).toEqual([[28, false], [42, true]]);
  expect(result.visibility).toEqual([...Array(4).fill([false,0]),...Array(3).fill([true,50])]);
  expect(result.mods).toMatchObject({ range: 0, area: 50, special: 2, variant: 4 });
  expect(result.global).toEqual([true, 1.25, 1.5]);
});

test("逐个部署全部敌人和首领，不重复生成首领，不结算奖励", async ({ page }) => {
  const samples = await page.evaluate(() => {
    const g = window.__NS.game, r = g.range!;
    g.app.ticker.stop();
    r.pause(false);
    const draw = g.renderWorld.bind(g);
    g.renderWorld = () => {};
    const button = (id:string) => document.getElementById("range"+id)!.click();
    const targets = document.querySelector<HTMLSelectElement>("#rangeTarget")!;
    const seen: string[] = [], problems: string[] = [];
    const head = g.run!.segs[0], hp = head.hp, gold = g.run!.gold;
    for (const opt of Array.from(targets.options).slice(1)) {
      button("Clear");
      targets.value = opt.value;
      targets.dispatchEvent(new Event("change"));
      button("Spawn");
      if (opt.value.startsWith("boss")) button("Spawn");
      if (g.enemies.length !== 1) problems.push("spawn "+opt.value);
      const e = g.enemies[0];
      seen.push(e.boss ? "boss"+e.kind : e.type);
      for (let f=0; f<150; f++) r.frame(g,1/30);
      draw();
      if (head.hp !== hp || g.state !== "play" || g.pickups.length || g.run!.gold !== gold) problems.push(opt.value);
      button("Clear");
      if (g.bossParts.length || g.enemies.length || g.zones.length || g.bullets.length || g.strikes.length) problems.push("clear "+opt.value);
    }
    return { seen, problems };
  });
  expect(samples.seen).toEqual([...Object.keys(ENEMY),...BOSSES.map((_,i)=>"boss"+i)]);
  expect(samples.problems).toEqual([]);
});

test("点按刷怪、暂停慢放、自动补怪、同阵重测与近防拦截", async ({ page }) => {
  await page.selectOption("#rangeWeapon", "stormgun");
  await expect.poll(() => page.evaluate(() => window.__NS.game.range!.meter.total)).toBeGreaterThan(0);
  await page.click("#rangePause");
  await expect(page.locator("#rangeStopped")).toBeVisible();
  await page.click("#rangeNumbers");
  await expect(page.locator("#rangeNumbers")).toHaveAttribute("aria-pressed","false");
  expect(await page.evaluate(() => window.__NS.game.enemies.length)).toBe(1);
  await page.click("#rangeMotion");
  await page.selectOption("#rangeTarget","grunt");
  await page.selectOption("#rangeCount","5");
  await page.click("#rangeField");
  const positions = () => page.evaluate(() => window.__NS.game.enemies.map(e=>[e.x,e.y]));
  const before = await positions();
  expect(before).toHaveLength(5);
  await page.click('#rangePicks [data-index="1"]');
  await expect(page.locator("#rangeTrait")).toHaveValue("storm_triple");
  expect(await positions()).toEqual(before);
  await page.click("#rangeAuto");
  await page.click("#rangeSpeed");
  await expect(page.locator("#rangeSpeed")).toHaveText("0.5×");
  await page.click("#rangePause");
  await expect.poll(() => page.evaluate(() => window.__NS.game.range!.kills)).toBeGreaterThan(5);
  await page.click("#rangePause");
  expect(await page.evaluate(() => {
    const g = window.__NS.game;
    return !g.settings.dmgNumbers && g.range!.meter.total > 0;
  })).toBe(true);
  await page.click("#rangeReset");
  await expect(page.locator("#rangeTotal")).toHaveText("0");
  expect(await positions()).toHaveLength(5);
  await page.click("#rangeClear");
  await expect(page.locator("#rangeAuto")).toHaveAttribute("aria-pressed","false");
  await page.selectOption("#rangeWeapon","carrier");
  await page.selectOption("#rangeTrait","carrier_guard");
  await page.click("#rangeVolley");
  const counts = await page.evaluate(() => {
    const g = window.__NS.game, r = g.range!;
    g.app.ticker.stop();
    const a = g.bullets.filter(b=>b.enemy).length;
    r.pause(false);
    for(let frame=0;frame<23;frame++) r.frame(g,0.05);
    return [a, g.bullets.filter(b=>b.enemy).length, r.meter.total];
  });
  expect(counts).toEqual([5,2,0]);
});

test("非武器伤害不入账，干扰、首领部件与二阶段效果不会污染下一轮", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.range!;
    g.app.ticker.stop();
    r.pause(false);
    const click = (id:string) => document.getElementById("range"+id)!.click();
    const deploy = (value:string) => {
      click("Clear");
      const target = document.querySelector<HTMLSelectElement>("#rangeTarget")!;
      target.value = value;
      target.dispatchEvent(new Event("change"));
      click("Spawn");
      return g.enemies[0];
    };
    const bug = deploy("grunt");
    g.hurtEnemy(bug,10000,{ src:"bomber" });
    const excluded = [r.meter.total, r.kills];
    const split = deploy("splitter");
    g.hurtEnemy(split,10000,{ src:r.weapon });
    const minis = g.enemies.filter(e=>e.type==="mini").length;
    const boss = deploy("boss4");
    g.enterBossP2(boss);
    const clones = g.enemies.filter(e=>e.clone).length;
    g.hurtEnemy(boss,1e7,{ src:r.weapon });
    const remaining = g.enemies.filter(e=>!e.dead).length;
    const seg = g.run!.segs[1];
    seg.slowFireT = 0.12;
    for (let f=0; f<20; f++) r.frame(g,0.05);
    const slowed = seg.slowFireT;
    const shock = g.p2Shock;
    click("Clear");
    return { excluded, minis, clones, remaining, slowed, shock, fresh: [r.meter.total,r.kills,g.particles.length,g.pickups.length] };
  });
  expect(result).toEqual({ excluded:[0,0], minis:2, clones:2, remaining:0, slowed:0, shock:null, fresh:[0,0,0,0] });
});

test("键盘切换 0–5、布阵上限与重测清场", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "仅在桌面检查物理键盘快捷键");
  await page.keyboard.press("p");
  await expect(page.locator("#rangeStopped")).toBeVisible();
  await page.selectOption("#rangeWeapon","plague");
  await page.selectOption("#rangeCount","25");
  for (let i=0;i<3;i++) await page.keyboard.press("n");
  await expect(page.locator("#rangeNotice")).toContainText("已满");
  for (const n of [1,2,3,4,5,0]) {
    await page.keyboard.press(String(n));
    await expect(page.locator(`#rangePicks [data-index="${n}"]`)).toHaveAttribute("aria-pressed","true");
    expect(await page.evaluate(() => window.__NS.game.enemies.length)).toBe(50);
  }
  await page.keyboard.press("c");
  await page.click("#rangeReset");
  expect(await page.evaluate(() => window.__NS.game.enemies.length)).toBe(0);
});

test("鹞式空场待命，扩编后追击并按载弹量投放，返航再装填",async ({page})=>{
  await page.evaluate(()=>window.__NS.game.app.ticker.stop());
  const weapon=page.locator("#rangeWeapon");
  await weapon.selectOption("harrier");
  expect(await page.locator("#rangeLoad option").evaluateAll(nodes=>nodes.map(n=>(n as HTMLOptionElement).value))).toEqual(["0","1"]);
  await expect(page.locator("#rangeSpec")).toContainText("每架 1 枚");
  await page.selectOption("#rangeLoad","1");
  await page.selectOption("#rangeArea","50");
  await page.selectOption("#rangeSpecial","1");
  await expect(page.locator("#rangeSpec")).toContainText("每架 2 枚 · 爆炸半径 108");
  const sortie=await page.evaluate(()=>{
    const g=window.__NS.game,s=g.run!.segs[1];
    g.enemies=[];
    const tick=()=>{g.tickWeaponTraits(1/60);g.updateWeapons(1/60);};
    for(let i=0;i<180;i++) tick();
    const idle=g.zones.length, idleCd=s.cd;
    for(const y of [-115,115]) Object.assign(g.spawnEnemy("grunt")!,{
      x:s.x+190,y:s.y+y,armT:0,spd:0,hp:10000,maxHp:10000,
    });
    for(let i=0;i<15 && s.cd<1;i++) tick();
    const cd=s.cd,instant=g.zones.length;
    let frames=0;
    for(;frames<330 && s.cd>=cd;frames++) {
      tick();
      if(frames%15===0) g.renderWorld();
    }
    const bombs=g.zones.filter(z=>z.kind==="harrier");
    return {cd,instant,idle,idleCd,frames,after:s.cd,total:bombs.length,
      targets:bombs.every(z=>g.enemies.some(e=>Math.hypot(z.x-e.x,z.y-e.y)<20)),
      radius:bombs.every(z=>z.r===108)};
  });
  expect(sortie).toMatchObject({idle:0,instant:0,total:4,targets:true,radius:true});
  expect(sortie.idleCd).toBeLessThan(.2);
  expect(sortie.cd).toBeCloseTo(1.4 / .85);
  expect(sortie.frames).toBeGreaterThan(20);
  expect(sortie.after).toBeLessThan(sortie.cd);
  expect(sortie.after).toBeGreaterThan(sortie.cd-.05);
  await weapon.selectOption("kite");
  await expect(page.locator("#rangeLoad")).toBeHidden();
  await weapon.selectOption("harrier");
  await expect(page.locator("#rangeLoad")).toHaveValue("0");
});

test("凝霜和飞速只在对应基础武器显示，切换型号不携带加成", async ({page})=>{
  const weapon=page.locator("#rangeWeapon");
  const frost=page.locator("#rangeChill");
  const jet=page.locator("#rangeFlight");
  const mods=()=>page.evaluate(()=>window.__NS.game.run!.segs[1].mods);
  await weapon.selectOption("frost");
  await expect(jet).toBeHidden();
  await frost.selectOption("100");
  expect((await mods())?.chillRate).toBe(100);
  await weapon.selectOption("swift");
  await expect(frost).toBeHidden();
  await jet.selectOption("50");
  expect((await mods())?.flightSpeed).toBe(50);
  expect((await mods())?.chillRate).toBe(0);
  await weapon.selectOption("valkyrie");
  await expect(frost).toBeHidden();
  await expect(jet).toBeHidden();
  expect(await mods()).toBeUndefined();
});
