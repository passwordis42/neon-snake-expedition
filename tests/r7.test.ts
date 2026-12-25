import { describe, expect, it } from "vitest";
import { REQUIRED_HANDDRAWN } from "../src/assets/LayeredSpriteRegistry";
import { V7_KEYS, ZONE_BANNER } from "../src/config/r7";
import { previewShopPurchase, resolveHotkey, shouldShowMicroGuide, startGuide, tickGuide, volumeTier } from "../src/gameplay/r7";
import { SAVE_KEY_V3, loadAndMigrate } from "../src/save/migrate";

class Mem {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

describe("R7 横幅、羁绊预览、微引导与快捷键", () => {
  it("V7 六枚横幅进入手绘必装清单", () => {
    expect(V7_KEYS).toHaveLength(6);
    expect(REQUIRED_HANDDRAWN).toEqual(expect.arrayContaining([...V7_KEYS]));
    expect(ZONE_BANNER.elite_zone).toBe("zones/zone_elite");
    expect(ZONE_BANNER.repair_zone).toBe("zones/zone_supply");
    expect(ZONE_BANNER.black_market_zone).toBe("zones/zone_combat");
    expect(ZONE_BANNER.rift_zone).toBe("zones/zone_mystery");
  });

  it("购买第二件同流派武器会预览 2 件羁绊门槛", () => {
    const segs = [
      { kind: "head", weaponId: null, weaponLv: 1 },
      { kind: "weapon", weaponId: "blaster" as const, weaponLv: 1 },
      { kind: "normal", weaponId: null, weaponLv: 1 },
    ];
    const badges = previewShopPurchase(segs, "shotgun");
    expect(badges.some((b) => b.label === "触发 2件动能羁绊")).toBe(true);
  });

  it("购入可与邻节形成超导时亮出邻接共鸣徽章", () => {
    const segs = [
      { kind: "head", weaponId: null, weaponLv: 1 },
      { kind: "weapon", weaponId: "frost" as const, weaponLv: 1 },
      { kind: "normal", weaponId: null, weaponLv: 1 },
    ];
    const badges = previewShopPurchase(segs, "tesla");
    expect(badges.some((b) => b.label === "+邻接元素共鸣")).toBe(true);
  });

  it("首局引导仅在未撞击且未完成引导时启动，撞击或满 8 秒后结束", () => {
    expect(shouldShowMicroGuide({ ramEver: false, guideDone: false })).toBe(true);
    expect(shouldShowMicroGuide({ ramEver: true, guideDone: false })).toBe(false);
    expect(shouldShowMicroGuide({ ramEver: false, guideDone: true })).toBe(false);
    let g = startGuide({ phase: "idle", elapsed: 0, fade: 0 }, { ramEver: false, guideDone: false });
    expect(g.phase).toBe("in");
    g = tickGuide(g, 0.3, false);
    expect(g.phase).toBe("hold");
    g = tickGuide(g, 8, false);
    expect(g.phase === "out" || g.phase === "done").toBe(true);
    g = tickGuide({ phase: "hold", elapsed: 1, fade: 1 }, 0.1, true);
    expect(g.phase).toBe("out");
    g = tickGuide(g, 0.4, true);
    expect(g.phase).toBe("done");
  });

  it("快捷键状态机覆盖三选一、补给站与 Esc 关闭", () => {
    expect(resolveHotkey("choice", "Digit2")).toEqual({ type: "choice", index: 2 });
    expect(resolveHotkey("choice", "Digit4")).toEqual({ type: "choice", index: 4 });
    expect(resolveHotkey("choice", "Digit5")).toEqual({ type: "none" });
    expect(resolveHotkey("shop", "KeyR")).toEqual({ type: "shopReroll" });
    expect(resolveHotkey("shop", "Enter")).toEqual({ type: "shopNext" });
    expect(resolveHotkey("shop", "Space")).toEqual({ type: "shopNext" });
    expect(resolveHotkey("play", "Escape")).toEqual({ type: "togglePause" });
    expect(resolveHotkey("pause", "Escape")).toEqual({ type: "resume" });
    expect(resolveHotkey("settings", "Escape")).toEqual({ type: "closeModal" });
    expect(resolveHotkey("modal", "Escape")).toEqual({ type: "closeModal" });
    expect(resolveHotkey("play", "KeyR")).toEqual({ type: "none" });
    expect(resolveHotkey("settle", "Enter")).toEqual({ type: "settleRetry" });
  });

  it("旧 v3 缺 ramEver/guideDone 时默认 false，音量档位可回推", () => {
    const storage = new Mem();
    storage.setItem(SAVE_KEY_V3, JSON.stringify({ version: 3, souls: 9, meta: {}, chars: { neon: true }, char: "neon", sound: true, stats: { runs: 2 }, evos: {} }));
    const data = loadAndMigrate(storage);
    expect(data.ramEver).toBe(false);
    expect(data.guideDone).toBe(false);
    expect(data.souls).toBe(9);
    expect(volumeTier(0.4)).toBe(40);
    expect(volumeTier(0.85)).toBe(85);
    expect(volumeTier(1)).toBe(100);
  });
});
