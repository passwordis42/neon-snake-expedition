import { describe, expect, it } from "vitest";
import { ARENA } from "../src/config/movement";
import { RIFT_POCKETS, ROUTE_IDS } from "../src/config/r4";
import { layoutRocks } from "../src/gameplay/caves";
import { pickRift } from "../src/gameplay/r4";
import { mulberry32 } from "../src/gameplay/r8";
import { rollDistrict } from "../src/gameplay/r15";
import { layoutTerrain, wallAt } from "../src/gameplay/terrain";

describe("随机战区", () => {
  it("按波次和蛇身状态抽取，每种战区与裂隙都能出现，旧档仅在原候选中抽取", () => {
    const rng = mulberry32(1138);
    const draw = (wave: number, hp: number, offline = false) =>
      Array.from({ length: 200 }, () => rollDistrict(wave,0,hp,offline,rng));
    expect(new Set(draw(1,1))).toEqual(new Set(["black_market_zone","rift_zone"]));
    expect(new Set(draw(2,.7))).toEqual(new Set(ROUTE_IDS));
    expect(new Set(Array.from({ length: 100 }, () => pickRift(rng)))).toEqual(new Set(RIFT_POCKETS));
    for (const list of [draw(1,.4),draw(5,1,true)]) {
      const repairs = list.filter(id => id === "repair_zone").length;
      expect(repairs).toBeGreaterThan(72);
      expect(repairs).toBeLessThan(128);
    }
    expect(rollDistrict(1,0,.9,false,rng,["repair_zone","elite_zone"])).toBe("repair_zone");
  });

  it("每张图的交互布局不同，四章中央落点和首领出生点都不会卡入墙中", () => {
    const x = ARENA.width / 2, y = ARENA.height / 2;
    const keep = [{ x, y, r: 210 }, { x:x+280, y, r: 100 }];
    for (let chapter = 0; chapter < 4; chapter++) {
      const layout = new Set<string>();
      for (const id of [undefined,"repair_zone","elite_zone","black_market_zone",...RIFT_POCKETS] as const) {
        const rng = mulberry32(156);
        const rocks = !id || id.endsWith("_zone") ? layoutRocks(chapter,rng) : { rocks: [], caves: [] };
        const t = layoutTerrain(chapter,rng,keep,rocks,id);
        expect(t.district).toBe(id);
        expect(wallAt(t,x,y,85)).toBeNull();
        expect(wallAt(t,x+280,y,46)).toBeNull();
        layout.add(JSON.stringify(t.walls.map(w => [w.x,w.y,w.w,w.h])));
        for (const items of [t.walls,t.pools,t.barrels]) expect(new Set(items.map(o=>o.id)).size).toBe(items.length);
      }
      expect(layout.size).toBe(8);
    }
  });
});
