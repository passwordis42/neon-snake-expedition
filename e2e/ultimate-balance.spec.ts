import { expect, test } from "@playwright/test";

test.beforeEach(async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.enemies = [];
    g.hazards = [];
    g.terrain.walls = [];
    g.terrain.pools = [];
    g.terrain.barrels = [];
    g.lootRng = () => .99;
  });
});

test("精英解冻后 3 秒内可受伤，冰束、其他控制和击退无法续控。屏障随炮口转向", async ({page}) => {
  const result = await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs[1];
    const syn = { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 };
    const e = g.spawnEnemy("grunt")!;
    Object.assign(e, { x:s.x, y:s.y + 90, elite:true, affix:undefined, hp:1e6, maxHp:1e6, armT:0, spd:0 });
    Object.assign(s, { kind:"ultimate", weaponId:"zero", superTrait:"zero_guard" });
    for (const [dy,enemy] of [[100,true],[-100,true],[160,true],[90,false]] as const) {
      g.spawnBullet(s.x, s.y + dy, 0, { enemy, spd:0, life:3, dmg:1, r:1, color:"#fff", alpha:1 });
    }
    const fire = () => g.fireWeapon(s, 1, syn, null);
    fire(); fire();
    const guard = g.bullets.map(b => b.y - s.y);
    const freeze = e.freezeT;
    e.stunT = 1;
    g.tactics.update(g, 1/60);
    g.updateEnemies(1.5);
    const immune = e.thawT;
    const hp = e.hp;
    fire(); fire();
    g.hurtEnemy(e, 1, { src:"frost", chill:2, freeze:1.5, slow:2 });
    g.knockEnemy(e, 0, 200);
    const during = [e.chill, e.freezeT, e.stunT, e.slowT, e.kx, e.ky];
    g.updateEnemies(2.99);
    fire();
    const before = e.chill;
    g.updateEnemies(.01);
    fire();
    return { guard, freeze, immune, during, before, after:e.chill, hurt:e.hp < hp };
  });
  expect(result).toEqual({ guard:[-100,160,90], freeze:1.5, immune:3, during:[0,0,0,0,0,0], before:0, after:2, hurt:true });
});

test("天罚主爆、内外环和子弹半径扩大 30%，全体范围加成只乘一次", async ({page}) => {
  const rows = await page.evaluate(() => {
    const g = window.__NS.game, s = g.run!.segs[1];
    Object.assign(s, { kind:"ultimate", weaponId:"cluster", superTrait:"cluster_outer" });
    const e = g.spawnEnemy("grunt")!;
    Object.assign(e, { x:s.x + 150, y:s.y, hp:1e6, maxHp:1e6, armT:0 });
    return [1,1.5].map(area => {
      g.globalArea = () => area;
      g.bullets = [];
      g.zones = [];
      g.fireWeapon(s, 1, { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 }, null);
      const b = g.bullets[0];
      g.detonateShot(b);
      const distances = g.zones.map(z => Math.hypot(z.x - b.x, z.y - b.y));
      return { main:b.aoe!, sub:g.zones[0].r, distances };
    });
  });
  rows.forEach(({main,sub,distances}, i) => {
    const area = i ? 1.5 : 1;
    expect(main).toBeCloseTo(143 * area);
    expect(sub).toBeCloseTo(83.2 * area);
    expect(distances).toHaveLength(10);
    distances.forEach((d, j) => expect(d).toBeCloseTo((j < 5 ? 109.2 : 214.5) * area));
  });
});

test("御刃天枢三刀分别命中，末段横扫周围，低帧率下完整结算且寒霜不重复叠层", async ({page}) => {
  const rows = await page.evaluate(() => {
    const g = window.__NS.game, r = g.run!, s = r.segs[1];
    Object.assign(s, { kind:"ultimate", weaponId:"valkyrie", superTrait:"val_freeze" });
    const syn = { dmgMul:1, cdMul:1, rangeMul:1, armor:0, superconduct:false, detonate:false, overload:0 };
    g.settings.reduceMotion = true;
    const template = g.spawnEnemy("grunt")!;
    const hits = (times: number[]) => {
      g.zones = [];
      const x = s.x + 20, y = s.y - 34;
      g.enemies = [0, 100, 170].map((dy, i) => ({
        ...template, id:701 + i, x, y:y + dy, r:12, hp:1e6, maxHp:1e6, armT:0, elite:false, affix:undefined,
      }));
      const [primary, side, outside] = g.enemies;
      if (!g.fireWeapon(s, 1, syn, null)) throw Error("未起斩");
      const base = primary.maxHp - primary.hp;
      const combo = times.map(dt => {
        g.updateBullets(dt);
        g.fxs.tick(dt);
        g.renderWorld();
        return (primary.maxHp - primary.hp) / base * 1.65;
      });
      return { combo, side:side.maxHp - side.hp, outside:outside.maxHp - outside.hp,
        chill:primary.chill, frozen:primary.freezeT, remaining:g.zones.length };
    };
    return [hits([0, .074, .001, .075, .11]), hits([.3])];
  });
  [1.65, 1.65, 2.2, 2.75, 3.65].forEach((value, i) => expect(rows[0].combo[i]).toBeCloseTo(value));
  expect(rows[1].combo[0]).toBeCloseTo(3.65);
  for (const row of rows) {
    expect(row.side).toBeGreaterThan(0);
    expect(row).toMatchObject({outside:0, chill:2, frozen:0, remaining:0});
  }
});
