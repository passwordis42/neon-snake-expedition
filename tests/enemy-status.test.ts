import { describe, expect, it, vi } from "vitest";
import type { Enemy, Game } from "../src/engine/Game";
import { drawEnemyStatus, fireContact, shatterIce } from "../src/engine/enemyStatus";

function fixture() {
  const draw = vi.fn(), emit = vi.fn();
  const game = {
    fxs: { draw, emit }, settings: { reduceMotion: false }, quality: { profile: { softGlow: true } },
    cam: { x: 0, y: 0 }, zoom: 1, viewW: 640, viewH: 320, run: { runT: 1.2 },
  } as unknown as Game;
  const enemy = { x: 25, y: 18, r: 14, id: 7, freezeT: 1, poisonT: 2 } as Enemy;
  return { game, enemy, draw, emit };
}

describe("敌人冰火反馈", () => {
  it("只为接触火焰保留短暂余焰，灼烧跳伤不刷新计时，毒雾和普通爆炸不会点火", () => {
    for (const src of ["lava", "vent", "dragon", "fire"]) expect(fireContact(src, false, true)).toBeGreaterThan(0);
    expect(fireContact("flamer", true)).toBeGreaterThan(0);
    expect(fireContact("flamer", true, true)).toBe(0);
    expect(fireContact("shotgun", true, true)).toBe(0);
    for (const src of ["poison", "plague", "shockwave", "trail", "missile", "cluster"]) {
      expect(fireContact(src)).toBe(0);
      expect(fireContact(src, false, true)).toBe(0);
    }
  });

  it("状态贴图跟随敌人，冰壳在到期前出现裂纹，绘制本身不重复发射碎冰", () => {
    const { game, enemy, draw, emit } = fixture();
    drawEnemyStatus(game, enemy, 36);
    expect(draw.mock.calls.some(([name]) => name === "iceCrack")).toBe(false);
    draw.mockClear();
    enemy.x = 110;
    enemy.freezeT = 0.09;
    drawEnemyStatus(game, enemy, 36);
    expect(draw.mock.calls.find(([name]) => name === "iceCrack")?.slice(1, 4)).toEqual(["status", 110, 18]);
    expect(draw.mock.calls.find(([name]) => name.startsWith("flame"))?.[2]).toBe(110);
    expect(emit).not.toHaveBeenCalled();
    shatterIce(game, enemy);
    expect(emit).toHaveBeenCalledTimes(5);
  });

  it("减弱动态时保留静态标记，不添加余烬和碎冰", () => {
    const { game, enemy, draw, emit } = fixture();
    game.settings.reduceMotion = true;
    drawEnemyStatus(game, enemy, 36);
    const initial = draw.mock.calls.slice();
    draw.mockClear();
    game.run!.runT += 0.3;
    drawEnemyStatus(game, enemy, 36);
    expect(draw.mock.calls).toEqual(initial);
    expect(initial.map(([name]) => name)).toEqual(["iceShell", "crystal", expect.stringMatching(/^flame/)]);
    shatterIce(game, enemy);
    expect(emit).not.toHaveBeenCalled();
  });

  it("死亡、首领部件、淡出或离屏目标不留标记", () => {
    const { game, enemy, draw } = fixture();
    for (const state of [{ dead: true }, { part: "valve" }, { mind: { phase: "fade" } }, { x: 1000 }]) {
      drawEnemyStatus(game, { ...enemy, ...state } as Enemy, 36);
    }
    expect(draw).not.toHaveBeenCalled();
  });
});
