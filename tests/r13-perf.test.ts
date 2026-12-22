import { describe, expect, it } from "vitest";
import { COIL } from "../src/config/movement";
import { WEATHER } from "../src/config/r12";
import { R13_AUDIO, R13_PERF, V10_KEYS } from "../src/config/r13";
import { REQUIRED_HANDDRAWN } from "../src/assets/LayeredSpriteRegistry";
import { AUDIO_MIX } from "../src/config/r6";
import { AudioBus } from "../src/engine/audio";
import { detectCoilFromBody } from "../src/gameplay/coil";
import { weatherDrawAlpha } from "../src/gameplay/r12";
import { runR13Stress, wallCoilLoop, wallJitterBody } from "../src/gameplay/r13";

describe("R13 性能基准、贴墙盘绕与音频淡入淡出", () => {
  it("V10 五枚协议勋章与弱点准星进入手绘清单", () => {
    expect(V10_KEYS).toHaveLength(5);
    expect(REQUIRED_HANDDRAWN).toEqual(expect.arrayContaining([...V10_KEYS]));
    expect(REQUIRED_HANDDRAWN.length).toBeGreaterThanOrEqual(115);
  });

  it("BGM 淡入淡出落在 180–260ms，混音总线声明一致", () => {
    expect(R13_AUDIO.bgmFade).toBeGreaterThanOrEqual(0.18);
    expect(R13_AUDIO.bgmFade).toBeLessThanOrEqual(0.26);
    expect(AUDIO_MIX.bgmFade).toBe(0.22);
    const bus = new AudioBus();
    expect(bus.mixInfo().fade).toBe(0.22);
    bus.setEnabled(false);
    bus.playBgm("combat");
    bus.playBgm("boss");
    bus.setEnabled(true);
    bus.setBgmOn(false);
    bus.setBgmOn(true);
    bus.playBgm("shop");
    bus.playBgm("settle");
    bus.stopBgm();
  });

  it("天气透明度上限 0.18，减弱动效不超过 25%", () => {
    expect(WEATHER.alpha).toBe(0.18);
    expect(WEATHER.reduceMul).toBe(0.25);
    expect(weatherDrawAlpha(1, 1, false)).toBeLessThanOrEqual(0.18);
    expect(weatherDrawAlpha(1, 1, true)).toBeLessThanOrEqual(0.18);
  });

  it("贴墙闭合保持原面积/节数门槛，抖动不触发", () => {
    expect(detectCoilFromBody(wallCoilLoop())).not.toBeNull();
    expect(detectCoilFromBody(wallJitterBody())).toBeNull();
    expect(COIL.minArea).toBe(22000);
    expect(COIL.minSegments).toBe(8);
  });

  it("600 帧满载均值低于 2ms 且无泄漏/NaN", () => {
    const r = runR13Stress(R13_PERF.frames);
    expect(r.frames).toBe(600);
    expect(r.enemies).toBe(65);
    expect(r.bullets).toBe(220);
    expect(r.weather).toBeGreaterThan(0);
    expect(r.gizmos).toBeGreaterThan(0);
    expect(r.leaked).toBe(false);
    expect(r.nan).toBe(false);
    expect(r.avgMs).toBeLessThan(R13_PERF.avgMsMax);
    expect(r.p95Ms).toBeGreaterThan(0);
    console.log(`R13 perf avg=${r.avgMs.toFixed(3)}ms p95=${r.p95Ms.toFixed(3)}ms max=${r.maxMs.toFixed(3)}ms`);
  });
});
