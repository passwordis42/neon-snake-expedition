import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.__NS?.game.engineReady);
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    Object.assign(g.save.data.stats, { bestWave: 20, wins: 1, kills: 1200 });
    g.save.data.unlockedWeapons = ["kestrel", "harrier", "kite", "mine", "swift"];
    g.startRun();
    g.startWave();
    g.lootRng = () => 0.9; // 排除随机暴击对增伤断言的影响。
    g.enemies = [];
    g.hazards = [];
    g.terrain.walls = [];
    g.terrain.barrels = [];
    g.terrain.pools = [];
    g.bullets = [];
    g.zones = [];
    g.run!.segs = [g.run!.segs[0]];
    g.checkEvolve();
  });
});

test("三个飞行挂架免伤、投影升空，专属变种和母舰各自生效", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    for (const id of ["kestrel", "harrier", "kite"] as const) g.grantTestGun(id, 10);
    const slots = g.armoryUsed();
    const wing = r.segs.slice(1);
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const h = r.segs[0];
    const enemy = g.spawnEnemy("grunt")!;
    Object.assign(enemy, { x: h.x + 120, y: h.y, hp: 5000, maxHp: 5000, armT: 0 });
    for (const [i, s] of wing.entries()) {
      Object.assign(s, { x: h.x - 110, y: h.y + 48 * i, invuln: 0, cover: false });
      s.mods = { damage: 0, rate: 0, range: 0, variant: 4 };
      g.hurtSeg(s, 10000);
      g.breakSeg(s);
      g.fireWeapon(s, i + 1, syn);
    }
    const shots = g.bullets.map(b => [b.pierce, b.y < wing[0].y - 20]);
    const atLaunch = g.zones.length;
    for (let frame=0;frame<240;frame++) g.tickWeaponTraits(1/60);
    const bombs = g.zones.map(z => [z.kind,z.r]);
    const slow = enemy.slowT;
    g.renderWorld();
    const before = enemy.hp;
    g.bullets = [];
    for (let i = 0; i < 36; i++) g.updateBullets(1 / 60);
    const impact = before - enemy.hp;
    const invulnerable = wing.every(s => !s.paralyzed && s.hp === s.maxHp);
    g.confirmEvolve("carrier");
    const carrier = r.segs[1];
    g.hurtSeg(carrier, 10000);
    g.renderWorld();
    const carrierSafe = !carrier.paralyzed && carrier.hp === carrier.maxHp;
    h.invuln = 0;
    h.shield = 0;
    const hp = h.hp;
    g.hurtSeg(h, 8);
    return { slots, shots, atLaunch, bombs, slow, impact, invulnerable, carrier: carrier.weaponId, carrierSafe, headHit: h.hp < hp };
  });
  expect(result.slots).toBe(3);
  expect(result.invulnerable).toBe(true);
  expect(result.shots).toEqual([[2, true], [2, true]]);
  expect(result.atLaunch).toBe(0);
  expect(result.bombs).toEqual([["harrier",108]]);
  expect(result.impact).toBeGreaterThan(0);
  expect(result.slow).toBe(1.6);
  expect(result.carrier).toBe("carrier");
  expect(result.carrierSafe).toBe(true);
  expect(result.headHit).toBe(true);
});

test("全武器离线后独立尾刃持续近战，按敌人限速，芯片可放电并减速", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.grantTestGun("blaster", 1);
    const s = r.segs[1];
    Object.assign(s, { x: r.segs[0].x - 90, y: r.segs[0].y, ang: 0 });
    g.breakSeg(s);
    const e = g.spawnEnemy("grunt")!, other = g.spawnEnemy("grunt")!;
    Object.assign(e, { x: s.x - 48, y: s.y, hp: 5000, maxHp: 5000, armT: 0 });
    Object.assign(other, { x: s.x - 135, y: s.y, hp: 5000, maxHp: 5000, armT: 0 });
    g.updatePassives(1 / 60);
    const first = e.maxHp - e.hp;
    r.runT += 0.1;
    g.updatePassives(1 / 60);
    const second = e.maxHp - e.hp;
    r.runT += 0.3;
    r.chips = ["tail_blade", "arc_core", "edge_core"];
    g.updatePassives(1 / 60);
    g.renderWorld();
    const boosted = e.maxHp - e.hp - second;
    return { slots: g.armoryUsed(), disabled: s.paralyzed, first, second, boosted, arc: other.hp < other.maxHp, slow: e.slowT };
  });
  expect(result).toMatchObject({ slots: 1, disabled: true, arc: true, slow: 0.6 });
  expect(result.first).toBeGreaterThan(0);
  expect(result.second).toBe(result.first);
  expect(result.boosted).toBeGreaterThan(result.first);
});

test("我方地雷使用机械贴图，敌人触发后移除实体", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.grantTestGun("mine", 1);
    const s = r.segs[1];
    g.fireWeapon(s, 1, { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 });
    const mine = g.zones[0];
    const put = g.sprites.put;
    let shown = 0;
    g.sprites.put = (...args) => {
      if (args[0].startsWith("mine") && args[1] === "projectiles/mine_deployed") shown++;
      put(...args);
    };
    g.renderWorld();
    const placed = shown;
    const enemy = g.spawnEnemy("grunt")!;
    Object.assign(enemy, { x: mine.x, y: mine.y, hp: 5000, maxHp: 5000, armT: 0 });
    g.updateBullets(1 / 60);
    g.renderWorld();
    g.sprites.put = put;
    return { placed, after: shown - placed, hit: enemy.hp < enemy.maxHp, remaining: g.zones.length };
  });
  expect(result).toEqual({ placed: 1, after: 0, hit: true, remaining: 0 });
});

test("升空蛇节不挡子弹，也不受干扰与水蛭吸附，地面挂架照常受击", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.grantTestGun("kestrel", 1);
    g.grantTestGun("blaster", 1);
    r.wave = 8;
    const [head, air, ground] = r.segs;
    Object.assign(air, { x: head.x + 150, y: head.y, cover: false, invuln: 0 });
    Object.assign(ground, { x: air.x + 60, y: head.y, cover: false, invuln: 0, shield: 0 });
    const leech = g.spawnEnemy("leech")!, jammer = g.spawnEnemy("jammer")!;
    Object.assign(leech, { x: air.x, y: air.y, armT: 0 });
    Object.assign(jammer, { x: air.x, y: air.y - 50, armT: 0 });
    g.tactics.update(g, 1 / 60);
    g.updateEnemies(1 / 60);
    const control = { latch: leech.mind?.seg === air.id, air: !!air.slowFireT, ground: !!ground.slowFireT };
    g.enemies = [];
    g.bullets = [];
    g.spawnBullet(air.x, air.y, 0, { enemy: true, spd: 230, r: 4, dmg: 14, life: 3, alpha: 1, color: "#ff5980" });
    g.updateBullets(1 / 60);
    const passed = g.bullets.length;
    for (let i = 0; i < 30; i++) g.updateBullets(1 / 60);
    return { control, passed, hit: ground.hp < ground.maxHp, airSafe: air.hp === air.maxHp };
  });
  expect(result).toEqual({ control: { latch: false, air: false, ground: true }, passed: 1, hit: true, airSafe: true });
});

test("隼翼双挂离架追击，手动朝反方向瞄准也从双机开火，装甲留在蛇身", async ({ page }) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!;
    g.settings.reduceMotion = true;
    g.grantTestGun("kestrel", 1);
    const s = r.segs[1];
    s.twin = true;
    const target = g.spawnEnemy("grunt")!;
    Object.assign(target, { x:s.x + 515, y:s.y, hp:10000, maxHp:10000, armT:0, r:22 });
    const syn = { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 };
    const tick = (n:number) => { for (let i=0; i<n; i++) g.tickWeaponTraits(1/60); };
    const pos = new Map<string, {x:number; y:number}>();
    const put = g.sprites.put.bind(g.sprites);
    g.sprites.put = (...args) => {
      pos.set(args[0], { x:args[2], y:args[3] });
      put(...args);
    };
    const dist = (a:{x:number; y:number},b:{x:number; y:number}) => Math.hypot(a.x-b.x,a.y-b.y);
    const pair = () => {
      pos.clear();
      g.renderWorld();
      return [-10,10].map(side => pos.get(`t${s.id}:${side}`)!);
    };
    tick(1);
    const early = g.fireWeapon(s,1,syn);
    tick(110);
    const jets = pair();
    const hull = dist(pos.get("h"+s.id)!,s);
    g.fireWeapon(s,1,syn,{manual:true, angle:s.aim+Math.PI});
    const counts = jets.map(j => g.bullets.filter(b => dist(j,b)<17).length);
    const aimed = g.bullets.every(b => (target.x-b.x)*b.vx+(target.y-b.y)*b.vy>0);
    for (let i=0; i<25; i++) g.updateBullets(1/60);
    g.enemies = [];
    tick(90);
    const returned = pair().every(j => dist(s,j)<48);
    g.enemies = [target];
    tick(110);
    g.resetTrail();
    const reset = pair().every(j => dist(s,j)<48);
    return {early, hull, launched:jets.every(j=>dist(j,target)<125), counts, aimed, hit:target.hp<target.maxHp, returned, reset};
  });
  expect(result).toEqual({ early:false, hull:0, launched:true, counts:[2,2], aimed:true, hit:true, returned:true, reset:true });
});

test("飞行速度强化缩短翼刃接敌时间，接触前无伤害，命中后穿过目标", async ({page}) => {
  const trials = await page.evaluate(() => {
    const g=window.__NS.game;
    g.settings.reduceMotion=true;
    g.grantTestGun("swift",1);
    const s=g.run!.segs[1];
    const target=g.spawnEnemy("grunt")!;
    const syn={dmgMul:1,cdMul:1,rangeMul:1,armor:0,superconduct:false,detonate:false,overload:0};
    const put=g.sprites.put.bind(g.sprites);
    let fighterX=0;
    g.sprites.put=(...args)=>{
      if(args[0]==="t"+s.id) fighterX=args[2];
      put(...args);
    };
    const results=[0,50].map(flightSpeed=>{
      g.resetTrail();
      Object.assign(s,{cd:0,mods:{damage:0,rate:0,range:0,flightSpeed}});
      Object.assign(target,{x:s.x+246,y:s.y-34,r:14,hp:1e5,maxHp:1e5,armT:0});
      let frames=0;
      while(frames<120 && target.hp===target.maxHp) {
        g.tickWeaponTraits(1/60);
        g.fireWeapon(s,1,syn);
        frames++;
      }
      g.renderWorld();
      const contact=fighterX-target.x;
      for(let i=0;i<10;i++) g.tickWeaponTraits(1/60);
      g.renderWorld();
      return {frames,contact,passed:fighterX>target.x,damage:target.maxHp-target.hp,shots:g.bullets.length};
    });
    g.sprites.put=put;
    return results;
  });
  expect(trials[0].frames).toBeGreaterThan(27);
  expect(trials[1].frames).toBeLessThan(trials[0].frames);
  for (const t of trials) {
    expect(Math.abs(t.contact)).toBeLessThan(40);
    expect(t.passed).toBe(true);
    expect(t.damage).toBeGreaterThan(0);
    expect(t.shots).toBe(0);
  }
});
