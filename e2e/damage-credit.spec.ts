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
