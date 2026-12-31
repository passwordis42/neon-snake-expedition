import { describe, expect, it, vi } from "vitest";
import { ENEMY } from "../src/config/enemies";
import { FOE } from "../src/config/threat";
import { cleanupPursuit } from "../src/engine/clearance";
import { updateFoe } from "../src/engine/foes";
import { Game, type Enemy } from "../src/engine/Game";
import { Tactics } from "../src/engine/tactics";
import { mulberry32 } from "../src/gameplay/r8";
import { emptyTerrain, layoutTerrain, wallAt, wallBetween } from "../src/gameplay/terrain";

// 跑真实的清场、导航和碰撞循环，省略渲染器与页面。
vi.mock("pixi.js", () => ({ Mesh: class {} }));

function scene(type: string) {
  const h = { x: 1800, y: 1200, radius: 26, kind: "head", cover: false };
  const e: Enemy = {
    ...ENEMY[type], id: 2, type, x: h.x + 250, y: h.y, maxHp: ENEMY[type].hp,
    elite: false, boss: false, dead: false, kind: 0, ang: 0, atk: 0, flash: 0,
    slowT: 0, freezeT: 0, vulnT: 0, shockT: 0, poisonT: 0, poisonDps: 0,
    mind: { phase: "chase", t: 0, cd: 0, a: 0, n: 0 },
  };
  const g: Game = Object.assign(Object.create(Game.prototype), {
    run: { segs: [h], wave: 0, heading: 0, freezeCoverage: 0 },
    phase: "fight", waveT: 38, waveDur: 38, flight: { active: false },
    canResolveField: () => true, syncRestNextBtn: () => {},
    terrain: emptyTerrain(), tactics: new Tactics(), enemies: [e], bossParts: [],
    coil: { s: { phase: "idle" } }, hasPact: () => false, dailyMods: () => ({ enemySpdMul: 1 }),
    fxs: { ring: vi.fn(), smoke: vi.fn() },
  });
  return { g, h, e };
}

describe("清场追击", () => {
  it("远处和隔墙的敌人沿寻路方向追赶，进入射程后恢复自身行为", () => {
    const { e } = scene("shooter");
    expect(cleanupPursuit(e, 900)).toBe(true);
    expect(cleanupPursuit(e, 320)).toBe(false);
    e.nav = { clear: false, t: 0, wx: 0, wy: 0, blind: 0, lob: 0 };
    expect(cleanupPursuit(e, 160)).toBe(true);
    e.nav.clear = true;
    expect(cleanupPursuit(e, 160)).toBe(false);
    for (const type of ["goldbug", "summoner"]) expect(cleanupPursuit(scene(type).e, 160)).toBe(true);
  });

  it("不接管首领、冲锋、寄生、引爆和扑击中的敌人", () => {
    const { e } = scene("grunt");
    expect(cleanupPursuit({ ...e, boss: true }, 900)).toBe(false);
    expect(cleanupPursuit({ ...e, charge: 1 }, 900)).toBe(false);
    for (const phase of ["latched", "fuse", "leap"] as const) {
      e.mind!.phase = phase;
      expect(cleanupPursuit(e, 900)).toBe(false);
    }
  });

  it("超过旧的六秒召回时刻仍保留冻结和减速，不挪动或清除存活敌人", () => {
    const { g, h, e } = scene("grunt");
    const dt = 1 / 30;
    e.x = h.x + 1200;
    e.freezeT = 8;
    e.slowT = 10;
    e.slowMul = 0.5;
    for (let frame = 0; frame < 7 * 30; frame++) {
      g.updateWave(dt);
      g.tactics.update(g, dt);
      g.updateEnemies(dt);
    }
    expect(g.phase).toBe("cleanup");
    expect(g.pickupT).toBeUndefined();
    expect(g.enemies[0]).toBe(e);
    expect(e.x).toBe(h.x + 1200);
    expect(e.freezeT).toBeCloseTo(1);
    expect(e.slowT).toBeCloseTo(3);
    e.freezeT = 0;
    g.updateEnemies(dt);
    expect(e.x).toBeCloseTo(h.x + 1200 - e.spd * 0.5 * dt);
  });

  it("重甲从左下绕岩进入射程，全程不穿墙、不跳到蛇头附近", () => {
    const { g, h, e } = scene("tank");
    g.terrain = layoutTerrain(0, mulberry32(1), [{ x: h.x, y: h.y, r: 210 }]);
    // 旧的 72 像素额外避让距离会把这只重甲反复推离流场通道。
    e.x = 120;
    e.y = 2280;
    const dt = 1 / 30;
    let steps = 0;
    let maxStep = 0;
    for (; steps < 60 * 30; steps++) {
      const { x, y } = e;
      g.updateWave(dt);
      g.tactics.update(g, dt);
      g.updateEnemies(dt);
      maxStep = Math.max(maxStep, Math.hypot(e.x - x, e.y - y));
      expect(wallAt(g.terrain, e.x, e.y, e.r - 0.01)).toBeNull();
      if (Math.hypot(h.x - e.x, h.y - e.y) <= 320 && !wallBetween(g.terrain, e.x, e.y, h.x, h.y)) break;
    }
    expect(maxStep).toBeLessThanOrEqual(2 * e.spd * dt + 0.01);
    expect(steps).toBeLessThan(60 * 30);
  });
});

describe("幽灵仅限近距离短跳", () => {
  const cfg = FOE.ghost;
  function ghost(distance = 250) {
    const { g, h, e } = scene("ghost");
    e.x = h.x + distance;
    // 导航目标可能是诱饵，起跳和落地都要重新核对真实蛇头位置。
    const tick = (dt = 1 / 60) => updateFoe(g, e, dt, e.spd, -1, 0, 250);
    return { g, h, e, tick };
  }

  it("远处、贴身和单次位移超限时都只能行走", () => {
    for (const d of [900, cfg.maxRange + 10, cfg.minRange, -250]) {
      const { e, tick } = ghost(d);
      const start = e.x;
      tick();
      expect(e.mind!.phase).toBe("chase");
      expect(e.x).toBeCloseTo(start - e.spd / 60);
    }
  });

  it("合规短跳保留前摇、位移上限与落地保护", () => {
    const { e, h, tick } = ghost();
    tick();
    expect(e.mind!.phase).toBe("fade");
    const start = { x: e.x, y: e.y };
    tick(cfg.fade / 2);
    expect(e).toMatchObject(start);
    tick(cfg.fade / 2);
    expect(e.mind!.phase).toBe("chase");
    expect(Math.hypot(e.x - h.x, e.y - h.y)).toBeCloseTo(cfg.ahead);
    expect(Math.hypot(e.x - start.x, e.y - start.y)).toBeLessThanOrEqual(cfg.maxStep);
    expect(e.armT).toBeGreaterThan(0);
  });

  it.each(["冲刺拉远", "转向导致落点过远", "蛇头入洞", "转入清场"])("前摇时%s，取消短跳并继续移动", reason => {
    const { g, h, e, tick } = ghost();
    tick();
    expect(e.mind!.phase).toBe("fade");
    const start = e.x;
    if (reason === "冲刺拉远") h.x -= 800;
    if (reason === "转向导致落点过远") g.run!.heading = Math.PI;
    if (reason === "蛇头入洞") h.cover = true;
    if (reason === "转入清场") {
      g.phase = "cleanup";
      expect(cleanupPursuit(e, 900)).toBe(false);
    }
    tick();
    expect(e.mind!.phase).toBe("chase");
    expect(e.mind!.cd).toBeGreaterThan(0);
    expect(e.x).toBeCloseTo(start - e.spd / 60);
    expect(e.armT).toBeUndefined();
    expect(g.fxs.ring).not.toHaveBeenCalled();
  });
});
