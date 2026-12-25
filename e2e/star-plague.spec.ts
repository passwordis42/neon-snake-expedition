import { expect, test } from "@playwright/test";

test("歼星炮坍缩延时结算，破甲不叠乘，菌丝对首领仅放大毒系伤害", async ({page}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const state = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.lootRng = () => 0.99;
    g.terrain.walls = [];
    g.terrain.barrels = [];
    g.terrain.pools = [];
    g.enemies = [];
    g.bullets = [];
    g.zones = [];
    const run = g.run!, s = run.segs[1];
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    const base = g.spawnEnemy("grunt")!;
    const foe = (offset: number, boss = false) => ({
      ...base, x: s.x + 150, y: s.y + offset, hp: 500000, maxHp: 500000,
      id: 200 + offset, r: 16, armT: 0, boss,
    });
    function fire(trait: string) {
      const weaponId = trait.startsWith("star_") ? "starbreaker" : "plague";
      Object.assign(s, {kind: "ultimate", weaponId, superTrait: trait});
      if (!g.fireWeapon(s, 1, syn)) throw new Error(trait);
    }

    const center = foe(0), side = foe(80), boss = foe(-80, true), far = foe(261);
    g.enemies = [center, side, boss, far];
    fire("star_pull");
    const collapse = g.zones.find(z => z.kind === "starbreaker")!;
    const baseDamage = (center.maxHp - center.hp) / 1.35;
    const pull = [collapse.t, collapse.r, side.ky! < 0, (boss.ky ?? 0) <= 0, far.ky ?? 0];
    const start = boss.hp;
    g.updateBullets(0.39);
    const early = start - boss.hp;
    g.updateBullets(0.02);
    const late = (start - boss.hp) / baseDamage;
    g.updateBullets(0.45);
    const total = (start - boss.hp) / baseDamage;

    const target = foe(0);
    g.enemies = [target];
    const loss = (src: string, dot = true) => {
      const hp = target.hp;
      g.hurtEnemy(target, 100, { src, dot });
      return Math.round(hp - target.hp);
    };
    fire("star_mark");
    const mark = [target.starMarkT, target.vulnT, loss("blaster")];
    run.char = "frost";
    mark.push(loss("blaster"));
    target.vulnT = 0.3;
    mark.push(loss("blaster"));
    target.stunT = 2;
    target.kx = target.ky = 0;
    g.updateEnemies(1.51);
    mark.push(loss("blaster"));

    const primary = foe(0, true);
    g.enemies = [primary];
    fire("plague_slow");
    function vsBoss(src: string, dot = true) {
      const hp = primary.hp;
      g.hurtEnemy(primary, 100, {src, dot});
      return Math.round(hp-primary.hp);
    }
    const toxic = [primary.plagueSlowT, primary.slowT, vsBoss("plague"), vsBoss("shockwave"), vsBoss("poison"), vsBoss("dragon"), vsBoss("shockwave",false)];
    primary.stunT = 3;
    g.updateEnemies(2.01);
    toxic.push(vsBoss("plague"));
    return {pull, early, late, total, mark, toxic};
  });
  expect(state.pull).toEqual([0.4,128,true,true,0]);
  expect(state.early).toBe(0);
  expect(state.late).toBeCloseTo(0.6);
  expect(state.total).toBeCloseTo(0.6);
  expect(state.mark).toEqual([1.5,0,125,125,140,100]);
  expect(state.toxic).toEqual([2,0,135,135,135,100,100,100]);
});
