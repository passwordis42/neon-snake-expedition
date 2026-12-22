import { describe, expect, it } from "vitest";
import { SAVE_KEY_V2, SAVE_KEY_V3, loadAndMigrate, migrateV2 } from "../src/save/migrate";

class Mem {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

describe("存档迁移", () => {
  it("把 v2 蛇魂、解锁与进化树无损迁到 v3，且保留 v2 原文", () => {
    const v2 = {
      souls: 260,
      meta: { hp: 2, slots: 1, soul: 3 },
      chars: { neon: true, ember: true },
      char: "ember",
      sound: false,
      stats: { runs: 9, wins: 1, bestWave: 12, bosses: 3, kills: 800, endless: 2 },
      evos: { stormgun: true },
    };
    const storage = new Mem();
    storage.setItem(SAVE_KEY_V2, JSON.stringify(v2));
    const migrated = loadAndMigrate(storage);
    expect(migrated.version).toBe(3);
    expect(migrated.souls).toBe(260);
    expect(migrated.meta.hp).toBe(2);
    expect(migrated.meta.slots).toBe(1);
    expect(migrated.chars.ember).toBe(true);
    expect(migrated.char).toBe("ember");
    expect(migrated.evos.stormgun).toBe(true);
    expect(migrated.migratedFrom).toBe("v2");
    expect(storage.getItem(SAVE_KEY_V2)).toBe(JSON.stringify(v2));
    expect(JSON.parse(storage.getItem(SAVE_KEY_V3)!).souls).toBe(260);
  });

  it("已有 v3 时不再覆盖", () => {
    const storage = new Mem();
    storage.setItem(SAVE_KEY_V2, JSON.stringify({ souls: 1 }));
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ version: 3, souls: 99, meta: {}, chars: { neon: true }, char: "neon", sound: true, stats: {}, evos: {}, heat: 0 }));
    expect(loadAndMigrate(storage).souls).toBe(99);
  });

  it("migrateV2 对空对象给出默认进度", () => {
    const d = migrateV2({});
    expect(d.souls).toBe(0);
    expect(d.chars.neon).toBe(true);
    expect(d.char).toBe("neon");
  });

  it("v3 热度字段向后兼容，缺省为 Heat 0", () => {
    const storage = new Mem();
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ version: 3, souls: 12, meta: {}, chars: { neon: true }, char: "neon", sound: true, stats: {}, evos: {} }));
    const data = loadAndMigrate(storage);
    expect(data.heat).toBe(0);
    expect(data.heatMax).toBe(0);
    expect(data.heatTest).toBe(false);
  });

  it("旧 v3 无 achievements 字段时补默认值且不丢蛇魂", () => {
    const storage = new Mem();
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ version: 3, souls: 77, meta: { hp: 1 }, chars: { neon: true, frost: true }, char: "frost", sound: true, stats: { runs: 2, wins: 1, bestWave: 20 }, evos: { stormgun: true }, heat: 2, heatMax: 3 }));
    const data = loadAndMigrate(storage);
    expect(data.souls).toBe(77);
    expect(data.chars.frost).toBe(true);
    expect(data.heat).toBe(2);
    expect(data.achievements.first_win.unlocked).toBe(false);
    expect(data.achievements.endless_30.claimed).toBe(false);
    expect(data.stats.endlessBest).toBe(0);
    expect(data.evoPoints).toBe(0);
    expect(data.gloryHeat10).toBe(false);
    expect(data.bestRank).toBe("");
    expect(data.coilEver).toBe(false);
    expect(data.guideDone).toBe(false);
    expect(data.daily.lastDate).toBe("");
    expect(data.daily.history).toEqual([]);
    expect(data.selectedProtocol).toBe("standard");
  });
});
