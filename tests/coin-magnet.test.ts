import { describe, it, expect, vi } from "vitest";
import { CoinMagnet } from "../src/engine/coinMagnet";
import type { Enemy, Game } from "../src/engine/Game";
import { emptyTerrain } from "../src/gameplay/terrain";

const grunt = { x: 850, y: 740, xp: 1, gold: .3 } as Enemy;
function field() {
  return {
    run: { wave: 0, segs: [{ x: 800, y: 700 }], runT: 0, gold: 2 },
    touchTutorial: { active: false }, pickups: [], terrain: emptyTerrain(),
    settings: { reduceMotion: false }, audio: { pick: vi.fn() },
    sprites: { put: vi.fn() }, fxs: { draw: vi.fn(), ring: vi.fn() }, zoom: 1,
    collect: vi.fn(), showBanner: vi.fn(),
  } as unknown as Game;
}

describe("金币磁铁", () => {
  it("单次概率 0.5%，同一波主图与异界共用上限，未拾取时不再叠放", () => {
    const g = field(), magnet = new CoinMagnet();
    magnet.roll = () => .005;
    magnet.drop(g, grunt);
    expect(g.pickups).toHaveLength(0);
    magnet.roll = () => .00499;
    magnet.drop(g, grunt);
    expect(g.pickups[0]).toMatchObject({ kind: "magnet" });
    g.run!.wave++;
    magnet.drop(g, grunt);
    expect(g.pickups).toHaveLength(1);
    g.pickups = [];
    magnet.drop(g, { ...grunt, elite: true });
    expect(g.pickups).toHaveLength(1);
    g.pickups = [];
    g.phase = "pocket";
    magnet.drop(g, grunt);
    expect(g.pickups).toHaveLength(0);
  });

  it("不为首领、分身、测试靶或无掉落单位投骰，也不在操作练习里掉落", () => {
    const g = field(), magnet = new CoinMagnet();
    magnet.roll = vi.fn(() => 0);
    for (const variant of [{ boss:true }, { noLoot:true }, { part:"core" as const }, { clone:true }, { splitChild:true }, { xp:0, gold:0 }]) {
      magnet.drop(g, { ...grunt, ...variant });
    }
    magnet.drop({ ...g, range:{} } as unknown as Game, grunt);
    magnet.drop({ ...g, touchTutorial:{ active:true } } as unknown as Game, grunt);
    expect(magnet.roll).not.toHaveBeenCalled();
    expect(g.pickups).toHaveLength(0);
  });

  it("相同种子的磁铁序列可重复", () => {
    const sample = (seed:number) => Array.from({length:100}, new CoinMagnet(seed).roll);
    expect(sample(601)).toEqual(sample(601));
    expect(sample(601)).not.toEqual(sample(602));
  });

  it("金币结算没有数量上限，动画限制 16 枚，转场后不会在新地图重新播放", () => {
    const g = field(), magnet = new CoinMagnet();
    g.pickups = Array.from({length: 300}, (_,i)=>({ x:i, y:100, kind:"coin", v:i+1 }));
    g.pickups.push({x:100, y:100, kind:"apple", v:1});
    magnet.collect(g);
    expect(g.collect).toHaveBeenCalledTimes(300);
    expect(g.pickups.map(p=>p.kind)).toEqual(["apple"]);
    expect(g.audio.pick).toHaveBeenCalledOnce();
    g.run!.runT += .18;
    magnet.draw(g);
    expect(g.sprites.put).toHaveBeenCalledTimes(16);
    g.terrain = emptyTerrain();
    magnet.draw(g);
    expect(g.sprites.put).toHaveBeenCalledTimes(16);
  });
});
