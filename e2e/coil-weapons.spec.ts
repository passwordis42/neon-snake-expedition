import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.settings.touchAutoAttack = false;
    g.pickups = [];
    g.enemies = [];
    g.gizmos = [];
    g.hazards = [];
    g.terrain = { chapter:0, walls:[], pools:[], tufts:[], caves:[], rocks:[], barrels:[], grid:new Map() };
    g.run!.heading = g.aimSmooth = 0;
    g.resetTrail();
  });
});

test("收身和撑盾时内外刃阵继续移动并命中，千刃外掷与回旋镖等到松手", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, [head, blade] = r.segs;
    Object.assign(blade, { weaponId:"blade", weaponLv:2, mods:{variant:4}, cd:0 });
    const storm = { ...blade, id:r.uid++, kind:"ultimate", weaponId:"thousand", superTrait:"blade_extra", mods:undefined } as typeof blade;
    const boom = { ...blade, id:r.uid++, weaponId:"boomerang", mods:undefined } as typeof blade;
    r.segs.splice(2,0,storm,boom);
    g.addNormal();
    r.segs.at(-1)!.cd=0;
    g.resetTrail();
    const step = () => { g.time+=1/60; g.updatePlay(1/60); };
    g.input.coil("key");
    step();
    const first = [g.coil.s.phase, blade.bladePose?.length, storm.bladePose?.length, blade.bladeClockT];
    for (let i=0;i<21;i++) step();
    // 即便手机版开启自动瞄准，盘踞输入仍不能触发外掷。
    g.settings.touchAutoAttack = true;
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x:head.x, y:head.y, stunT:99, armT:0, hp:1e6, maxHp:1e6 });
    for (const mount of [blade, storm]) {
      Object.assign(target, { x:mount.bladePose![0].x, y:mount.bladePose![0].y });
      step();
    }
    const held = [g.coil.s.phase, blade.bladeClockT, g.bullets.length, !!g.autoFocus];
    const damage = [r.dmgByWeapon.blade, r.dmgByWeapon.thousand];
    g.input.coiling = false;
    Object.assign(target, { x:head.x+165, y:head.y });
    step();
    return { first, held, damage, shots:g.bullets.map(b=>b.src) };
  });
  expect(result.first.slice(0,3)).toEqual(["gather",6,8]);
  expect(result.held[1]).toBeGreaterThan(result.first[3] as number);
  expect(result.held.slice(2)).toEqual([0,false]);
  expect(result.held[0]).toBe("hold");
  for (const dmg of result.damage) expect(dmg).toBeGreaterThan(0);
  expect(result.shots.filter(id=>id==="thousand")).toHaveLength(6);
  expect(result.shots).toContain("boomerang");
  expect(result.shots).toContain("subgun");
});

test("无瞄准持续撑盾时八款飞行武器各自追击、打出伤害，轰炸机能再次起飞", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, [head, gun] = r.segs;
    const ids = ["kestrel","kite","swift","sawwing","maul","valkyrie","carrier","harrier"] as const;
    const wing = ids.map(weaponId=>({
      ...gun, weaponId, id:r.uid++, cd:.48,
      kind: weaponId==="carrier" || weaponId==="valkyrie" ? "ultimate" as const : "weapon" as const,
    }));
    r.segs.splice(1,1,...wing);
    g.resetTrail();
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x:head.x+138, y:head.y, r:22, stunT:99, armT:0, hp:1e6, maxHp:1e6 });
    g.input.coil("key");
    let lastBomb=0, drops=0;
    for (let i=0;i<360;i++) {
      Object.assign(target,{x:head.x+138,y:head.y});
      g.time+=1/60;
      g.updatePlay(1/60);
      const bomb = r.dmgByWeapon.harrier || 0;
      if (bomb>lastBomb) drops++;
      lastBomb=bomb;
    }
    return { phase:g.coil.s.phase, counts:ids.map(id=>[id,r.dmgByWeapon[id]] as const), drops };
  });
  expect(result.phase).toBe("hold");
  for (const [id, damage] of result.counts) expect(damage,id).toBeGreaterThan(0);
  expect(result.drops).toBeGreaterThanOrEqual(2);
});

test("盘踞允许无指向布雷与脉冲，定向连射不偷发，在途弹继续，暂停与破盾不能新增火力", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g=window.__NS.game, r=g.run!, [head, gun]=r.segs;
    Object.assign(gun,{cd:0,mods:{special:2}});
    const mine={...gun,id:r.uid++,weaponId:"mine" as const,mods:undefined};
    const shock={...gun,id:r.uid++,weaponId:"shockwave" as const,mods:undefined};
    r.segs.splice(2,0,mine,shock);
    g.resetTrail();
    g.input.touchAiming=true;
    g.input.touchAim=0;
    g.updateWeapons(1/60);
    const old = g.bullets.find(b=>b.src==="blaster")!;
    const x=old.x;
    mine.cd=gun.cd=shock.cd=0;
    g.zones=[];
    const target=g.spawnEnemy("grunt")!;
    Object.assign(target,{x:head.x+55,y:head.y,armT:0,stunT:99,hp:1e6,maxHp:1e6});
    g.input.coil("key");
    for(let i=0;i<20;i++) g.updatePlay(1/60);
    const held=[old.x>x,g.bullets.filter(b=>b.src==="blaster" && b!==old).length,g.zones.some(z=>z.kind.startsWith("mine:")),r.dmgByWeapon.shockwave>0];
    const snapshot=()=>[mine.cd,r.runT,g.zones.length];
    const before=snapshot();
    g.togglePause();
    g.last=performance.now()-40;
    g.frame();
    const paused=snapshot();
    g.togglePause();
    mine.cd=0;
    g.zones=[];
    Object.assign(g.coil.s,{phase:"broken",breakT:1});
    g.updatePlay(1/60);
    return { held,before,paused,broken:g.zones.some(z=>z.kind.startsWith("mine:")) };
  });
  expect(result.held).toEqual([true,0,true,true]);
  expect(result.paused).toEqual(result.before);
  expect(result.broken).toBe(false);
});
