import { describe, expect, it } from "vitest";
import { AUDIO_MIX, JUICE, V6_KEYS } from "../src/config/r6";
import { FUSION } from "../src/config/segments";
import { CHIP_RULES } from "../src/config/chips";
import { ENDLESS_SHOP } from "../src/config/r5";
import { SNAKES } from "../src/config/snakes";
import { REQUIRED_HANDDRAWN } from "../src/assets/LayeredSpriteRegistry";
import { gradeRun, recoilOffset, runHighWaveStress, snakeBalanceReport } from "../src/gameplay/r6";
import { fusionThresholdOf } from "../src/gameplay/chips";
import { endlessShopPrice } from "../src/gameplay/r5";
import { AudioBus } from "../src/engine/audio";

describe("R6 勋章、手感、混音与压测", () => {
  it("V6 十枚勋章进入手绘必装清单", () => {
    expect(V6_KEYS).toHaveLength(10);
    expect(REQUIRED_HANDDRAWN).toEqual(expect.arrayContaining([...V6_KEYS]));
    expect(REQUIRED_HANDDRAWN.length).toBeGreaterThanOrEqual(90);
  });

  it("结算评级综合波次、无伤、盘绕与 Heat", () => {
    expect(gradeRun({ wavesCleared: 20, flawlessWaves: 16, coilKills: 24, heat: 8, win: true })).toBe("S");
    expect(gradeRun({ wavesCleared: 12, flawlessWaves: 4, coilKills: 6, heat: 2, win: false })).toBe("A");
    expect(gradeRun({ wavesCleared: 3, flawlessWaves: 0, coilKills: 0, heat: 0, win: false })).toBe("B");
  });

  it("炮塔后坐力峰值 2.5px，盘绕减伤与融合阈值符合调参单", () => {
    expect(recoilOffset(JUICE.recoilMs / 1000)).toBeCloseTo(2.5, 5);
    expect(JUICE.coilHitstop).toBe(0.045);
    expect(JUICE.coilGuard).toBe(0.35);
    expect(JUICE.coilGuardDr).toBe(0.5);
    expect(JUICE.partHitstop).toBe(0.06);
    expect(FUSION.normalThreshold).toBe(9);
    expect(fusionThresholdOf([])).toBe(9);
    expect(fusionThresholdOf(["early_fuse"])).toBe(6);
    expect(CHIP_RULES.fuseEarly).toBe(6);
  });

  it("五蛇被动与无尽商店防穿模数值落地", () => {
    expect(SNAKES.neon.passive).toContain("2.5");
    expect(SNAKES.ember.passive).toContain("+12%");
    expect(SNAKES.frost.hp).toBe(150);
    expect(SNAKES.frost.passive).toContain("+25%");
    expect(SNAKES.frost.ultDesc).toContain("40%");
    expect(ENDLESS_SHOP.nano.maxCount).toBe(10);
    expect(ENDLESS_SHOP.overclock.priceStep).toBe(15);
    expect(endlessShopPrice("overclock", 2)).toBe(48 + 30);
  });

  it("混音总线指标与 AudioBus 声明一致", () => {
    const bus = new AudioBus();
    expect(bus.mixInfo()).toEqual({
      threshold: -14,
      ratio: 6,
      attack: 0.003,
      release: 0.12,
      maxVoices: 12,
      fade: 0.22,
    });
    expect(AUDIO_MIX.shootGapMs).toBeGreaterThanOrEqual(35);
    expect(AUDIO_MIX.shootGapMs).toBeLessThanOrEqual(55);
    expect(AUDIO_MIX.pitchJitter).toBeCloseTo(0.06, 5);
  });

  it("高波次满载 600 帧无泄露、无 NaN 且单帧均值低于 4ms", () => {
    const r = runHighWaveStress(600);
    expect(r.frames).toBe(600);
    expect(r.enemies).toBe(65);
    expect(r.bullets).toBe(220);
    expect(r.particles).toBeLessThanOrEqual(180);
    expect(r.leaked).toBe(false);
    expect(r.nan).toBe(false);
    expect(r.avgMs).toBeLessThan(4);
  });

  it("五条机甲蛇通关强度极差不超过 1.25 倍", () => {
    const report = snakeBalanceReport();
    expect(report.rows).toHaveLength(5);
    for (const row of report.rows) {
      expect(row.earlyMax).toBeLessThan(14);
      expect(row.midFused).toBe(true);
    }
    expect(report.ratio).toBeLessThanOrEqual(1.25);
  });
});
