import { describe, expect, it } from "vitest";
import { RangeMeter } from "../src/gameplay/rangeMeter";
import { SaveManager } from "../src/save/SaveManager";

describe("测试场", () => {
  it("按战斗时间统计近三秒，合并同帧伤害但保留单次峰值", () => {
    const meter = new RangeMeter();
    meter.tick(16);
    meter.hit(12);
    meter.hit(16);
    meter.tick(0);
    expect(meter.dps).toBe(28);
    meter.tick(2);
    meter.hit(8);
    expect(meter.dps).toBe(18);
    for (let n=0;n<60;n++) meter.tick(1/60);
    expect(meter.dps).toBeCloseTo(8/3);
    meter.tick(2);
    expect(meter.dps).toBe(0);
    expect(meter.total).toBe(36);
    expect(meter.peak).toBe(16);
  });

  it("异常读数不污染统计，停止射击后重新命中仍采用三秒滑动窗口", () => {
    const meter = new RangeMeter();
    for (const value of [-12,0,NaN,Infinity]) meter.hit(value);
    expect(meter.total).toBe(0);
    meter.hit(10);
    meter.tick(20);
    meter.hit(6);
    expect(meter.dps).toBe(2);
    expect(meter.total).toBe(16);
    expect(meter.peak).toBe(10);
  });

  it("无存储模式不读取、保存、重置或继承任何远征进度", () => {
    const session = new SaveManager(null);
    session.data.stats.kills = 9999;
    session.data.souls = 100;
    session.persist();
    session.finishRun();
    expect(session.resume()).toBeNull();
    expect(session.resetProgress()).toBe(false);
    const next = new SaveManager(null);
    expect(next.data.stats.kills).toBe(0);
    expect(next.data.souls).toBe(0);
  });
});
