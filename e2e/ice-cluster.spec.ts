import { expect, test } from "@playwright/test";

test("冰束引信有时限、冰爆不传染，蜂群分头追踪并保留缺敌时的散布", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const state = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.terrain.walls = [];
    g.terrain.pools = [];
    g.terrain.barrels = [];
    g.hazards = [];
    g.lootRng = () => 0.99;
    const r = g.run!, s = r.segs[1];
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const base = g.spawnEnemy("grunt")!;
    const foe = (id: number, dx: number, dy: number) => ({
      ...base, x: s.x + dx, y: s.y + dy, id, r: 14, armT: 0, hp: 1e6, maxHp: 1e6, affix: undefined, elite: false,
    });
    const drawn = new Set<string>();
    const draw = g.fxs.draw.bind(g.fxs);
    g.fxs.draw = (tex, ...rest) => { drawn.add(tex); draw(tex, ...rest); };
    Object.assign(s, { kind: "ultimate", weaponId: "zero", superTrait: "zero_deep" });
    const mark = foe(100, 180, 0), hit = foe(101, 180, 100), safe = foe(102, 180, 185);
    // 三束冰光重叠时也只算一轮。已有两层时放出一轮，冰爆为邻敌补最后一层。
    Object.assign(mark,{chill:2});
    Object.assign(hit,{chill:3});
    g.enemies = [mark, hit, safe];
    g.fireWeapon(s, 1, syn);
    g.renderWorld();
    const expected = (mark.maxHp - mark.hp) * 0.6;
    g.killEnemy(mark);
    const ice = { actual: hit.maxHp - hit.hp, expected, frozen: hit.freezeT, tagged: !!hit.iceBurst };
    g.killEnemy(hit);
    const expiring = foe(103, 180, 0);
    Object.assign(expiring,{chill:2});
    g.enemies = [expiring];
    g.fireWeapon(s, 1, syn);
    expiring.freezeT = 4;
    g.updateEnemies(1.6);
    const expired = !expiring.iceBurst && expiring.freezeT > 0;

    Object.assign(s, { weaponId: "cluster", superTrait: "cluster_swarm" });
    g.settings.reduceMotion = true;
    const main = foe(201, 100, 0);
    g.enemies = [main, foe(202,130,195), foe(203,130,-195), foe(204,290,150),
      foe(205,290,-150), foe(206,370,0), foe(207,460,0)];
    const shoot = () => {
      g.zones = [];
      g.bullets = [];
      g.fireWeapon(s, 1, syn);
      for (let i = 0; i < 13; i++) g.updateBullets(1/60);
    };
    shoot();
    g.renderWorld();
    const ids = g.zones.map(z => z.clusterFx?.target?.id).sort();
    const first = g.zones[0], lock = first.clusterFx!.target!;
    lock.x += 30;
    g.updateBullets(1/60);
    const follows = first.x === lock.x;
    lock.dead = true;
    lock.x += 30;
    g.updateBullets(1/60);
    const stays = first.x === lock.x - 30;
    g.enemies = [main];
    shoot();
    const fallback = g.zones.length === 5 && g.zones.every(z => !z.clusterFx?.target && z.blast! > 0);
    return { ice, expired, untouched: safe.hp === safe.maxHp, ids, follows, stays, fallback, drawn: [...drawn] };
  });
  expect(state.ice.expected).toBeGreaterThan(0);
  expect(state.ice.actual).toBeCloseTo(state.ice.expected);
  expect(state.ice).toMatchObject({ frozen: 0.75, tagged: false });
  expect(state).toMatchObject({ expired: true, untouched: true, ids: [202,203,204,205,206], follows: true, stays: true, fallback: true });
  expect(state.drawn).toEqual(expect.arrayContaining(["frostFuse","targetGate","seeker"]));
});
