import { expect, test } from "@playwright/test";
import type { Game } from "../src/engine/Game";

declare global {
  interface Window {
    __NS: { game: Game; skipToShop(): void };
  }
}

test("七款地面武器的两档专属在实际射击中生效，且不会覆盖传奇变种", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const results = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.startRun();
    g.startWave();
    g.terrain.walls = [];
    g.terrain.barrels = [];
    g.terrain.pools = [];
    g.lootRng = () => 1; // 关闭随机暴击以比较精确倍率。
    const r = g.run!, [head, gun] = r.segs;
    const base = g.spawnEnemy("grunt")!;
    const syn = { dmgMul: 1, cdMul: 1, rangeMul: 1, armor: 0, superconduct: false, detonate: false, overload: 0 };
    let uid = 5000;
    const target = (x: number, y = 0) => ({
      ...base, id: uid++, x: head.x + x, y: head.y + y, hp: 10000, maxHp: 10000, armT: 0, r: 10,
    });
    const fire = (weaponId: NonNullable<typeof gun.weaponId>, special: number, variant?: 4, chillRate = 0) => {
      g.bullets = [];
      Object.assign(gun, { kind: "weapon", x: head.x, y: head.y, weaponId, weaponLv: 1, twin: false, cd: 10,
        mods: { special, variant, chillRate, rate: 0, damage: 0, range: 0 } });
      g.fireWeapon(gun, 1, syn, { angle: 0, manual: true });
      return g.bullets[0];
    };
    const ratio = (v: number) => Math.round(v * 100);
    const damage = (e: typeof base) => 10000 - e.hp;
    return [0, 1, 2].map(rank => {
      g.enemies = [];
      const main = fire("blaster", rank, 4);
      const pulses = () => g.bullets.filter(b => b.src === "blaster");
      const burst = [.079, .001, .08].map(dt => { g.updateWeapons(dt); return pulses().length; });
      const extra = pulses().slice(1).map(b => [ratio(b.dmg / main.dmg), b.bounce]);

      const random = Math.random;
      Math.random = () => .75;
      const pellet = fire("shotgun", rank, 4);
      Math.random = random;
      const spread = ratio(Math.max(...g.bullets.map(b => Math.abs(Math.atan2(b.vy,b.vx)))) / .38);
      const velocity = ratio(Math.hypot(pellet.vx, pellet.vy) / 525);

      const line = target(80), near = target(80, 100), far = target(80, -140);
      g.enemies = [target(340), near, far, line]; // 首击按距离判定，不能按数组顺序。
      fire("laser", rank);
      const laser = [near, far].map(e => ratio(damage(e) / damage(line)));

      const center = target(80), a = target(80, 120), b = target(80, 160);
      g.enemies = [center, a, b, target(80, 260)];
      const warhead = fire("missile", rank);
      warhead.x = center.x;
      g.updateBullets(0);
      const locked = g.bullets.map(m => m.guidedId);
      for (let i = 0; i < 30; i++) g.updateBullets(1 / 60);
      const missile = [a, b].map(e => ratio(damage(e) / warhead.dmg));

      g.enemies = Array.from({ length: 7 }, (_, i) => target(80 + i * [170, 210, 245][rank]));
      fire("tesla", rank);
      const shocked = g.enemies.filter(e => e.hp < e.maxHp).length;

      const flames = [0, 1].map(poisonT => {
        const foe = target(80);
        foe.poisonT = poisonT;
        g.enemies = [foe];
        const shot = fire("flamer", rank);
        g.bullets = [shot];
        shot.x = foe.x;
        g.updateBullets(0);
        return ratio(damage(foe) / shot.dmg);
      });

      const ice = target(80), inner = target(80, 70), outer = target(80, 120);
      const second = target(280), bySecond = target(280, 60);
      g.enemies = [ice, inner, outer, second, bySecond];
      const icicle = fire("frost", rank, 4);
      icicle.x = ice.x;
      g.updateBullets(0);
      icicle.x = second.x;
      g.updateBullets(0);
      const frost = [inner, outer, bySecond].map(e => [ratio(damage(e) / icicle.dmg), e.chill ?? 0]);
      // 同一枚冰锥先触发霜环再贯穿第二个敌人，伤害可以重合，寒霜只应积累一次。
      const front = target(75), behind = target(125);
      g.enemies = [front, behind];
      const layers = [1,2].map(() => {
        const b = fire("frost", rank, 4, 100);
        b.x = front.x;
        g.updateBullets(0);
        b.x = behind.x;
        g.updateBullets(0);
        return [behind.chill, behind.freezeT];
      });
      return { layers, burst, extra, spread, velocity, pierce: pellet.pierce, laser, missile, locks: new Set(locked).size,
        shocked, flames, frost, frozen: [ice.chill, ice.freezeT] };
    });
  });
  for (const [rank, got] of results.entries()) {
    expect(got.burst).toEqual([1, rank ? 2 : 1, rank + 1]);
    expect(got.extra).toEqual(Array(rank).fill([50, 2]));
    expect([got.spread, got.velocity, got.pierce]).toEqual([100 - rank * 30, 100 + rank * 10, 2]);
    expect(got.laser).toEqual([rank ? 45 : 0, rank === 2 ? 45 : 0]);
    expect(got.locks).toBe(rank);
    expect(got.missile).toEqual(got.laser);
    expect(got.shocked).toBe(4 + rank);
    expect(got.flames).toEqual([100, 100 + rank * 30]);
    expect(got.frozen).toEqual([1,0]);
    expect(got.layers).toEqual([[2,0],[0,1.4]]);
    expect(got.frost).toEqual([rank ? [rank === 1 ? 30 : 50, 1] : [0, 0], rank === 2 ? [50, 1] : [0, 0], [0, 0]]);
  }
});
