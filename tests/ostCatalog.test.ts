import { describe, expect, it } from "vitest";
import { OST_GROUPS, OST_TRACKS } from "../src/ui/ostCatalog";

describe("机库原声带", () => {
  it("每首背景音乐只收录一次，不混入 ST 短提示音", () => {
    const files = Object.keys(import.meta.glob("../public/audio/ost/*.mp3"))
      .map(path => path.split("/").pop()!)
      .filter(file => !file.startsWith("ST"));
    expect(OST_TRACKS.map(track => track.id + ".mp3").sort()).toEqual(files.sort());
  });

  it("按场景分组，首领两阶段可分辨，未加载音频也能显示完整曲名和时长", () => {
    expect(OST_GROUPS.map(group => OST_TRACKS.filter(track => track.group === group).length))
      .toEqual([4, 7, 10, 4]);
    expect(new Set(OST_TRACKS.map(track => track.scene)).size).toBe(OST_TRACKS.length);
    for (const track of OST_TRACKS) {
      expect(track.title.trim()).not.toBe("");
      expect(track.duration).toBeGreaterThan(0);
      if (track.group === "首领") expect(track.scene).toContain(track.id.endsWith("-1") ? "一阶段" : "二阶段");
    }
  });
});
