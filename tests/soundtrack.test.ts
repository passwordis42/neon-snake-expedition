import { describe, expect, it } from "vitest";
import { battleTrack } from "../src/engine/music";

describe("远征曲目编号", () => {
  for (const [wave, map] of [[0,"M01"], [5,"M02"], [10,"M03"], [15,"M04"], [20,"M01"], [35,"M04"]] as const) {
    it("地图 " + wave, () => {
      for (let n = 0; n < 4; n++) expect(battleTrack(wave+n, null)).toBe(map);
    });
  }

  for (const [wave, boss] of [[4,"B01"], [9,"B02"], [14,"B03"], [19,"B04"], [24,"B05"], [29,"B01"], [34,"B02"], [39,"B03"], [44,"B04"], [49,"B05"]] as const) {
    it("首领和阶段 " + wave, () => {
      expect(battleTrack(wave, "elite_zone")).toBe(boss + "-1");
      expect(battleTrack(wave, null, undefined, true)).toBe(boss + "-2");
    });
  }

  it("战区用独立曲，裂隙返航后恢复原战区", () => {
    expect(battleTrack(2, "elite_zone")).toBe("Z01");
    expect(battleTrack(2, "repair_zone")).toBe("Z02");
    expect(battleTrack(2, "black_market_zone")).toBe("Z03");
    expect(battleTrack(2, "rift_zone")).toBe("M01");
    for (const [id, key] of [["treasure","R01"],["orchard","R02"],["trial","R03"],["cursed","R04"]] as const) {
      expect(battleTrack(2, "repair_zone", id)).toBe(key);
      expect(battleTrack(24, null, id, true)).toBe(key);
    }
  });
});
