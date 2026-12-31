import { test, expect } from "@playwright/test";
import type { Game } from "../src/engine/Game";
import type { WeaponId } from "../src/config/weapons";

declare const process: { env: { NS_BOSS_FLOW?: string; NS_BOSS_STARTER?: string } };
declare global {
  interface Window { __NS: { game: Game; skipToShop(): void } }
}

// NS_BOSS_FLOW=1 npx playwright test boss-curve --project=desktop
// 指定配置、种子和操控以便横向比较。统计死亡、超时和意外中断，不能把失败当成成功用时。
test("固定操作 · 新手首领、四章和无尽前两战", async ({page}, info) => {
  test.skip(info.project.name !== "desktop" || process.env.NS_BOSS_FLOW !== "1");
  test.setTimeout(600000);
  await page.addInitScript(() => localStorage.clear());
  const starter = process.env.NS_BOSS_STARTER === "1";
  for (const wave of starter ? [4] : [4,9,14,19,24,29]) {
    await page.goto("/");
    await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
    const rows = await page.evaluate(({wave, starter}) => {
      const g = window.__NS.game;
      g.app.ticker.stop();
      g.renderWorld = () => {};
      g.audio.setEnabled(false);
      const rows = [];
      const modes = starter ? ["three","four"] : wave === 4 ? ["three", "four", "trained", "active"] : ["active", "protected"];
      for (const mode of modes) {
        const results = [];
        for (let trial = 0; trial < 5; trial++) {
          let seed = 713 + trial;
          Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
          const tier = Math.min(3, Math.floor(wave / 5));
          Object.assign(g.save.data.meta, { slots: tier*2, hp:tier, armor:tier, headShield:tier,
            bodyArmor:tier, bodyShield:tier, bodyHealth:tier });
          g.input.dashing = false;
          g.startRun();
          const run = g.run!;
          const [head, mount, ...rest] = run.segs;
          const basic = mode === "three" || mode === "four" || mode === "trained";
          const trained = mode === "trained";
          const ids = (basic
            ? ["blaster","tesla","shotgun","boomerang","mine"].slice(0, trained ? 5 : mode === "three" ? 3 : 4)
            : ["stormgun","dragon","arcrail","zero"].slice(0,1+tier)) as WeaponId[];
          const health = trained ? 138 : basic ? 78 : 110;
          run.segs = [head, ...ids.map((weaponId, i) => ({
            ...mount, id:run.uid++, x:mount.x-36*i, weaponId, weaponLv:trained ? 7 : basic ? 3 : 1,
            hp:health, maxHp:health, radius:basic ? 18 : 22, armor:basic ? 0 : 2,
            kind:basic ? "weapon" as const : "ultimate" as const, fusionPoints:basic ? undefined : 3*tier,
            grade:trained ? 1 as const : basic ? 0 as const : undefined,
            mods:trained ? {damage:36,rate:12,range:0} : starter ? {damage:14,rate:3,range:0} : undefined,
          })), ...rest];
          run.triads = [];
          run.perks = { allDamage:tier*18, allRate:tier*12 };
          run.overclockMods = Math.max(0,wave-19);
          run.ult = 100;
          g.syncBody();
          seed = 713 + trial;
          run.wave = wave;
          run.heat = 0;
          g.time = 0;
          g.timedCrateRng = () => .99;
          g.buildArena(Math.floor(wave/5)%4);
          g.startWave();
          g.skipBossCutin();
          g.lootRng = () => .99;
          g.settings.touchAutoAttack = true;
          g.autoAttackEnabled = () => true;
          // 禁伤组只作火力参考，保留敌方移动和部位机制。
          const hurt = g.hurtSeg;
          if (mode === "protected") g.hurtSeg = () => {};
          const bosses = g.enemies.filter(e => e.boss);
          if (!bosses.length) throw new Error("未生成首领");
          const pool = bosses.reduce((n,e) => n + e.maxHp + (e.shieldHp || 0), 0);
          g.input.desiredHeading = () => {
            const boss = bosses.find(e => !e.dead) || bosses[0];
            const dx = head.x - boss.x, dy = head.y - boss.y;
            return Math.atan2(dy,dx) + Math.PI/2 + Math.atan((Math.hypot(dx,dy)-145)/85);
          };
          let frame = 0, result = "timeout", casts = 0;
          while (frame < 120*30) {
            g.input.dashing = frame % 120 < 15;
            if (run.ult >= 100) {
              g.tryUlt();
              if (g.cutin) {
                casts++;
                g.cutin = null;
                g.hideCutinDom();
                g.state = "play";
              }
            }
            frame++;
            g.time += 1/30;
            g.updatePlay(1/30);
            if (g.state === "dying") { result = "dead"; break; }
            if (bosses.every(e => e.dead)) { result = "kill"; break; }
            while (g.state === "ui" && document.querySelector(".xp-reward") && run.pendingLv > 0) g.finishLevelPick();
            if (g.state !== "play") { result = g.state; break; }
          }
          g.hurtSeg = hurt;
          const left = bosses.reduce((n,e) => n + Math.max(0, e.hp) + (e.shieldHp || 0), 0);
          results.push({seed:713+trial, result, seconds:+(frame/30).toFixed(2), casts, left:+(100*left/pool).toFixed(1)});
        }
        rows.push({ wave:wave+1, mode:starter ? mode+"Cards" : mode, results });
      }
      return rows;
    }, {wave, starter});
    for (const row of rows) {
      console.log("BOSS_FLOW", JSON.stringify(row));
      for (const run of row.results) {
        expect.soft(["dead","kill","timeout"]).toContain(run.result);
        expect.soft(run.casts).toBeGreaterThan(0);
      }
    }
  }
});

test("首领与普通武器补偿、一次性盾、分身及双子都按实战结算", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const data = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    const run = g.run!;
    g.lootRng = () => .99;
    const begin = (wave:number, heat = 0) => {
      run.wave = wave;
      run.heat = heat;
      g.buildArena(Math.floor(wave/5)%4);
      g.startWave();
      g.skipBossCutin();
      return g.enemies.filter(e => e.boss);
    };
    const [beetle] = begin(4);
    const initial = beetle.hp;
    const gun = run.segs[1];
    const credit = [gun.weaponId, gun.id, gun.mountVersion ?? 0].join(":");
    g.hurtEnemy(beetle, 100, {src:"blaster", credit});
    const base = initial-beetle.hp;
    g.hurtEnemy(beetle, 100, {src:"stormgun", credit:"stormgun:2:0"});
    g.hurtEnemy(beetle, 100, {src:"tesla"});
    const other = initial-beetle.hp-base;
    const [eye] = begin(24);
    const shield = eye.shieldHp!;
    const log = run.dmgAcc;
    g.hurtEnemy(eye, 123, {src:"blaster", credit:"blaster:2:0"});
    const mainLoss = eye.maxHp-eye.hp, shieldLoss = shield-eye.shieldHp!;
    g.hurtEnemy(eye, shield-123+12, {src:"blaster", credit:"blaster:2:0"});
    g.updateR3(20);
    const spent = run.dmgAcc-log, spill = eye.maxHp-eye.hp, after = eye.shieldHp;
    g.hurtEnemy(eye, .51*eye.maxHp);
    const clones = g.enemies.filter(e => e.clone && e.parentId === eye.id);
    const cloneHealth = clones.map(e => e.hp/eye.maxHp);
    g.hurtEnemy(eye, eye.maxHp);
    const removed = clones.every(e => e.dead);
    const twins = begin(29, 5);
    const twinHealth = twins.map(e => e.hp);
    const grunt = g.spawnEnemy("grunt", false, {x:300,y:300})!;
    const heated = grunt.hp;
    const plain = begin(29).reduce((sum, e) => sum + e.hp, 0);
    const normal = g.spawnEnemy("grunt", false, {x:300,y:300})!.hp;
    return {initial,base,other,mainLoss,shieldLoss,spill,after,spent,shield,pool:eye.maxHp+shield,
      cloneHealth,removed,twinHealth,plain,heatRatio:heated/normal};
  });
  expect(data.initial).toBeCloseTo(16100, 8);
  expect(data).toMatchObject({base:260, other:200, mainLoss:0, after:0, cloneHealth:[.25,.25], removed:true});
  expect(data.shieldLoss).toBeCloseTo(123);
  expect(data.spill).toBeCloseTo(12);
  expect(data.spent).toBeCloseTo(data.shield+12);
  expect(data.pool).toBeCloseTo(483600*1.32);
  expect(data.plain).toBeCloseTo(data.pool*1.32);
  expect(data.twinHealth).toHaveLength(2);
  expect(data.twinHealth[1]/data.twinHealth[0]).toBeCloseTo(.72);
  expect((data.twinHealth[0]+data.twinHealth[1])/data.plain).toBeCloseTo(1.25);
  expect(data.heatRatio).toBeCloseTo(1.30);
});
