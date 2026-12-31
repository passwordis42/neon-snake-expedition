import { expect, test } from "@playwright/test";
import { BASE_WEAPON_IDS, EVOS, type WeaponId } from "../src/config/weapons";
import { superTraits } from "../src/gameplay/superTraits";
import { collectedRange } from "./collected-range";

declare const process: { env: { NS_WEAPON_AUDIT?: string } };

test("停火、失去目标、换枪和重新开局都不积攒射击", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.goto("/");
  await page.waitForFunction(() => window.__NS?.game.engineReady && window.__NS.game.registry.isWorldReady());
  const readings = await page.evaluate(() => {
    const g = window.__NS.game;
    g.app.ticker.stop();
    g.renderWorld = () => {};
    let rounds = 0;
    const fire = g.fireWeapon.bind(g);
    g.fireWeapon = (...args) => {
      const ok = fire(...args);
      if (ok) rounds++;
      return ok;
    };
    function tick(frames: number) {
      const start = rounds;
      for (let i = 0; i < frames; i++) g.updateWeapons(1 / 30);
      return rounds - start;
    }
    function start() {
      g.startRun();
      g.startWave();
      g.isTouchUi = () => true;
      g.autoAttackEnabled = () => false;
      g.run!.segs.length = 2;
      g.enemies = [];
      const mount = g.run!.segs[1];
      Object.assign(mount, { kind:"ultimate", weaponId:"stormgun", cd:0, grade:0, weaponLv:1 });
      return mount;
    }
    const s = start();
    g.input.touchAim = 0;
    g.input.touchAiming = true;
    const burst = tick(30);
    g.input.touchAim = null;
    g.input.touchAiming = false;
    const idle = tick(180), ready = s.cd;
    g.input.touchAim = 0;
    g.input.touchAiming = true;
    const resume = tick(4);
    g.input.touchAim = null;
    g.input.touchAiming = false;
    g.autoAttackEnabled = () => true;
    const noTarget = tick(180);
    Object.assign(s, { weaponId:"blaster", kind:"weapon", cd:0 });
    g.input.touchAim = 0;
    g.input.touchAiming = true;
    const swapped = tick(12);
    start();
    const restart = tick(15);
    return { burst, idle, ready, resume, noTarget, swapped, restart };
  });
  expect(readings).toEqual({ burst:7, idle:0, ready:0, resume:1, noTarget:0, swapped:1, restart:0 });
});

// NS_WEAPON_AUDIT=1 npx playwright test weapon-progression --project=desktop
test("全武器三场景与发射频率基准", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop" || process.env.NS_WEAPON_AUDIT !== "1");
  test.setTimeout(360000);
  await collectedRange(page);
  await expect(page.locator("#rangeWeapon")).toBeVisible();
  const supers = Object.fromEntries(EVOS.map(ev => [ev.to, superTraits(ev.to).map(t => t.id)]));
  const result = await page.evaluate(({ items, supers }) => {
    const g = window.__NS.game, range = g.range!, run = g.run!;
    g.app.ticker.stop();
    range.pause(false);
    range.stationary = true;
    g.renderWorld = () => {};
    const select = document.querySelector<HTMLSelectElement>("#rangeWeapon")!;
    function reset(id: WeaponId, scene: string, stage = "lv1", rate = 0) {
      let seed = 713;
      Math.random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
      g.runRng = Math.random;
      g.lootRng = () => .99;
      run.segs.length = 2;
      g.time = run.runT = 0;
      select.value = id;
      if (select.value !== id) throw Error(id);
      select.dispatchEvent(new Event("change"));
      const s = run.segs[1], { x, y } = s;
      const upgraded = !supers[id] && stage !== "lv1";
      run.segs = [run.segs[0], {
        ...s, id:10, weaponId:id, weaponLv:upgraded ? 10 : 1, kind:supers[id] ? "ultimate" : "weapon",
        grade:0, superTrait:supers[id]?.includes(stage) ? stage : undefined,
        mods:{ damage:upgraded ? 70 : 0, rate:upgraded ? 12 : rate, range:0,
          special:stage === "special" ? 2 : undefined,
          variant:stage === "v1" ? 3 : stage === "v2" ? 4 : undefined },
      }];
      run.dmgAcc = 0;
      run.triads = [];
      g.checkEvolve();
      g.enemies = [];
      g.bossParts = [];
      const boss = scene === "boss";
      // 短程武器用对应的触发距离。移动靶保持同一轨迹，可能全程不触雷。
      const offset = id === "mine" ? 0 : id === "blade" ? 78 : id === "shockwave" ? 90 : 138;
      for (let i = 0; i < (boss ? 1 : 9); i++) {
        Object.assign(g.spawnEnemy("grunt")!, {
          x:x + offset + (i%3)*37, y:y + (boss ? 0 : Math.floor(i/3)-1)*37, boss,
          type:boss ? "boss" : "grunt", kind:boss ? 0 : undefined, r:boss ? 54 : 16,
          armT:0, hp:1e8, maxHp:1e8, rangeDummy:false,
        });
      }
      return { x, y };
    }
    function tick(dt: number) {
      range.meter.tick(dt);
      g.time += dt;
      run.runT += dt;
      g.tickWeaponTraits(dt);
      g.updateWeapons(dt);
      g.updateBullets(dt);
      g.tactics.update(g,dt);
      g.updateEnemies(dt);
      g.updateFx(dt);
    }
    const shots = [];
    let rounds = 0;
    const fire = g.fireWeapon.bind(g);
    g.fireWeapon = (...args) => {
      const ok = fire(...args);
      if (ok) rounds++;
      return ok;
    };
    for (const id of ["blaster","flamer","stormgun","dragon","zero","laser","harrier","swift"] as const) {
      for (const fps of [30,60,120]) {
        const counts = [];
        for (const rate of [0,3,6,10,15]) {
          reset(id,"boss","lv1",rate);
          rounds = 0;
          for (let i = 0; i < fps*30; i++) tick(1/fps);
          counts.push(rounds);
        }
        shots.push({ id, fps, counts });
      }
    }
    g.fireWeapon = fire;
    const rows = [];
    for (const id of items) {
      for (const scene of ["boss","cluster","moving"]) {
        const dps: Record<string,number> = {};
        const stages = supers[id] ? ["base", ...supers[id]] : ["lv1","lv10","v1","v2","special"];
        for (const stage of stages) {
          const { x, y } = reset(id, scene, stage);
          for (let frame = 0; frame < 60*18; frame++) {
            if (scene === "moving") g.enemies.forEach((e,i) => {
              const t = frame / 60 * 1.25 + Math.PI * 2 * i / 9;
              e.x = x + 160 + 112 * Math.cos(t);
              e.y = y + 151 * Math.sin(t);
            });
            tick(1 / 60);
          }
          dps[stage] = Math.round(run.dmgAcc / 18);
        }
        rows.push({ id, scene, dps });
      }
    }
    return { shots, rows };
  }, { items:[...BASE_WEAPON_IDS, ...EVOS.map(ev => ev.to)], supers });
  await info.attach("weapon-audit.json", { body:JSON.stringify(result), contentType:"application/json" });
  for (const { id, fps, counts } of result.shots) {
    if (id === "stormgun" || id === "flamer") {
      for (let i = 1; i < counts.length; i++) expect(counts[i], id + "/" + fps).toBeGreaterThan(counts[i-1]);
    }
  }
  for (const { id, scene, dps } of result.rows) {
    const minimum = id === "mine" && scene === "moving" ? 0 : 1;
    for (const value of Object.values(dps)) expect(value, id + "/" + scene).toBeGreaterThanOrEqual(minimum);
    if ("lv1" in dps && minimum) expect(dps.lv10, id + "/" + scene).toBeGreaterThan(dps.lv1);
  }
});
