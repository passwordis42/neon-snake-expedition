import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import { gunCredit } from "../src/gameplay/damageLedger";
import { learnedControls } from "./learned-controls";

declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };

test.beforeEach(learnedControls);
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies = []; g.zones = []; g.bullets = [];
    g.terrain.walls = []; g.terrain.barrels = []; g.terrain.pools = [];
    g.lootRng = () => .99;
  });
});

test("毒瓶、地雷破片、分导弹和鹞式僚机在换装后仍归首次发射的武器", async ({ page }) => {
  const result = await page.evaluate(syn => {
    const g = window.__NS.game, r = g.run!, s = r.segs[1];
    const shots = (["poison", "mine", "missile", "harrier"] as const).map(id => {
      g.enemies = []; g.zones = []; g.bullets = [];
      Object.assign(s, { weaponId: id, mods: { special: 1, damage: 0, rate: 0, range: 0 } });
      const owner = { id: s.id, weaponId: id, mountVersion: s.mountVersion };
      const from = id === "mine" ? r.segs.at(-1)! : s;
      const target = (dx: number, dy: number) => Object.assign(g.spawnEnemy("grunt")!, {
        x: from.x + dx, y: from.y + dy, r: 10, hp: 10000, maxHp: 10000, armT: 0,
      });
      const main = id === "mine" ? target(0, 25) : target(100, 0);
      // 第二个靶子在爆炸范围之外，只有地雷破片或导弹的子弹头可以击中。
      const extra = id === "mine" ? target(120, 0) : id === "missile" ? target(100, 120) : null;
      if (!g.fireWeapon(s, 1, syn, { angle: 0, manual: true, focus: main })) throw Error(id);
      // 模拟同一个挂架重新安装同型号，弹体仍在空中，炸弹尚未落地。
      s.mountVersion = (s.mountVersion ?? 0) + 1;
      if (id === "harrier") {
        for (let i = 0; i < 60; i++) g.tickWeaponTraits(1 / 60);
      }
      const bombs = g.zones.filter(z => z.kind === "harrier").length;
      for (let i = 0; i < 90; i++) g.updateBullets(1 / 60);
      const primary = main.maxHp - main.hp, secondary = extra ? extra.maxHp - extra.hp : 0;
      return { owner, primary, secondary, bombs };
    });
    return { shots, ledger: r.damageLedger!, total: r.dmgAcc };
  }, syn);
  for (const { owner, primary, secondary, bombs } of result.shots) {
    expect(primary, owner.weaponId).toBeGreaterThan(0);
    if (owner.weaponId === "mine" || owner.weaponId === "missile") expect(secondary, owner.weaponId).toBeGreaterThan(0);
    if (owner.weaponId === "harrier") expect(bombs).toBeGreaterThanOrEqual(2);
    expect(result.ledger[gunCredit(owner)], owner.weaponId).toBeCloseTo(primary + secondary, 6);
  }
  expect(Object.keys(result.ledger)).toHaveLength(result.shots.length);
  expect(result.total).toBeCloseTo(result.shots.reduce((n, s) => n + s.primary + s.secondary, 0), 6);
});

test("霓虹新星与冲击波共用伤害类型，角色大招不计入同名武器", async ({ page }) => {
  const result = await page.evaluate(syn => {
    const g = window.__NS.game, r = g.run!, s = r.segs[1];
    s.weaponId = "shockwave";
    const e = Object.assign(g.spawnEnemy("grunt")!, { x: s.x + 60, y: s.y, hp: 10000, maxHp: 10000, armT: 0 });
    g.fireWeapon(s, 1, syn, null);
    const afterShot = e.hp;
    r.char = "neon";
    r.ult = 100;
    g.tryUlt();
    return {
      owner: { id: s.id, weaponId: s.weaponId, mountVersion: s.mountVersion }, ledger: r.damageLedger!,
      shot: e.maxHp - afterShot, ult: afterShot - e.hp, total: r.dmgAcc,
    };
  }, syn);
  expect(result.shot).toBeGreaterThan(0);
  expect(result.ult).toBeGreaterThan(0);
  expect(result.ledger[gunCredit(result.owner)]).toBeCloseTo(result.shot);
  expect(result.total).toBeCloseTo(result.shot + result.ult);
  expect(Object.values(result.ledger).reduce((n, d) => n + d, 0)).toBeCloseTo(result.total);
});

test("首领外甲只计剩余耐久，核心命中只按本体实际掉血记一次", async ({ page }) => {
  const result = await page.evaluate(syn => {
    const g = window.__NS.game, r = g.run!, s = r.segs[1];
    const boss = Object.assign(g.spawnEnemy("grunt")!, {
      boss: true, kind: 0, p2: true, x: s.x + 150, y: s.y, r: 25, hp: 10000, maxHp: 10000, armT: 0,
    });
    const plate = g.makePart(boss, "carapace", boss.x - 70, boss.y, 20, 2);
    const core = g.makePart(boss, "core", boss.x - 15, boss.y, 18, 500);
    g.bossParts = [plate, core];
    const fire = () => {
      g.fireWeapon(s, 1, syn, { angle: 0, manual: true });
      for (let i = 0; i < 24; i++) g.updateBullets(1 / 60);
    };
    fire();
    const first = r.dmgAcc;
    boss.stunT = 2;
    fire();
    return {
      owner: { id: s.id, weaponId: s.weaponId, mountVersion: s.mountVersion }, ledger: r.damageLedger!,
      first, part: r.partDamage, body: boss.maxHp - boss.hp, core: core.partHp, total: r.dmgAcc,
    };
  }, syn);
  expect(result.first).toBe(2);
  expect(result.part).toBe(2);
  expect(result.core).toBeGreaterThan(0);
  expect(result.body).toBeGreaterThan(0);
  expect(result.total).toBeCloseTo(result.part! + result.body);
  expect(result.ledger[gunCredit(result.owner)]).toBeCloseTo(result.total);
});

test("五种机甲大招分别增伤，超载核心只对大招生效，持续打击每击只加成一次", async ({page}) => {
  const rows = await page.evaluate(() => {
    const g=window.__NS.game, r=g.run!;
    const rows:number[][] = [];
    // 固定陨石落点在镜头中心，不让落点分布干扰单次命中的伤害。
    Math.random = () => .5;
    for (const char of ["neon","ember","volt","frost","midas"] as const) {
      const hits = [];
      for (const level of [0,1,2]) {
        g.state="play"; g.cutin=null; g.ultFx=null;
        g.enemies=[]; g.bossParts=[];
        r.char=char; r.ult=100; r.gold=0; r.perks.ultpower=level;
        const e=Object.assign(g.spawnEnemy("grunt")!,g.cam,{armT:0,hp:10000,maxHp:10000,boss:char==="midas"});
        if (g.dmgMul()!==1) throw Error("大招加成污染普通武器");
        g.tryUlt();
        const duration = (g.ultFx as {t:number}|null)?.t;
        if(char==="ember" || char==="volt"){
          if(duration!==6) throw Error("大招持续时间变化");
          g.updateUltFx(1/60);
        }
        if(g.fxs.weaponPass) throw Error("大招结束后必须恢复敌方和机体的正常绘制状态");
        hits.push(e.maxHp-e.hp);
      }
      rows.push(hits);
    }
    return rows;
  });
  // 极寒刃影首击享受自身 40% 易伤。黄金领主的靶子有 10000 点耐久。
  expect(rows).toEqual([1800,480,220,1120,2000].map(n=>[n,n*1.5,n*2]));
});

test("实战大招充能提高一半，满格保留，释放返还和开局预充不重复加速", async ({page})=>{
  const values=await page.evaluate(()=>{
    const g=window.__NS.game,r=g.run!,h=r.segs[0];
    const apple=()=>g.collect({kind:"apple",v:1,x:h.x,y:h.y});
    r.ult=0;
    apple();
    const one=r.ult;
    for(let i=1;i<16;i++)apple();
    const almost=r.ult;
    apple(); apple();
    const full=r.ult;
    r.chips=["ult_refund"];
    g.tryUlt();
    const refund=r.ult;
    g.cutin=null; g.state="play"; r.ult=0;
    g.runRng=()=>.6;
    g.useAltar();
    const shrine=r.ult;
    r.ult=0;
    g.stageR11Graze();
    const graze=r.ult;
    g.save.data.meta.ult=3;
    g.startRun();
    return {one,almost,full,refund,shrine,graze,initial:g.run!.ult};
  });
  expect(values).toEqual({one:6,almost:96,full:100,refund:20,shrine:37.5,graze:9,initial:60});
});

test("超载核心可在升级时两次选择，预览与实战单击一致，点满后退出卡池", async ({page,isMobile})=>{
  const pick=async()=>page.evaluate(()=>{
    const g=window.__NS.game;
    g.run!.pendingLv=1;
    g.runRng=()=>.9999;
    g.openLevelUp();
  });
  for(const [before,after] of [[1800,2700],[2700,3600]]) {
    await pick();
    const card=page.locator('.xp-reward [data-key="utility:ultpower"]');
    await expect(card).toContainText("霓虹新星");
    await expect(card).toContainText("大招伤害 +50%");
    await expect(card).toContainText(before+" → "+after);
    if(isMobile)await card.tap();else await card.click();
    const hit=await page.evaluate(()=>{
      const g=window.__NS.game,r=g.run!;
      g.enemies=[];
      const e=Object.assign(g.spawnEnemy("grunt")!,g.cam,{armT:0,hp:10000,maxHp:10000});
      r.ult=100;
      g.tryUlt();
      g.state="play";g.cutin=null;
      return e.maxHp-e.hp;
    });
    expect(hit).toBe(after);
  }
  await pick();
  await expect(page.locator('.xp-reward [data-key="utility:ultpower"]')).toHaveCount(0);
});
