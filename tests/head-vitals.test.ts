import { describe, expect, it } from "vitest";
import { VitalVisibility, vitalsBox } from "../src/gameplay/headVitals";
import { NO_PAD } from "../src/gameplay/camera";
import { recharge } from "../src/gameplay/segmentShields";

describe("蛇头双条",()=>{
  it("独立蓝盾受击、回充、回满淡出与低血常亮",()=>{
    const vis = new VitalVisibility();
    const h = {kind:"head" as const,hp:100,maxHp:100,shield:50,shieldMax:50,shieldDelay:0};
    expect(vis.alpha(h,0)).toBe(0);
    h.shield=30;h.shieldDelay=4;
    expect(vis.alpha(h,1)).toBeCloseTo(1);
    recharge(h,5);
    expect(vis.alpha(h,6)).toBeCloseTo(.78);
    recharge(h,2);
    expect(vis.alpha(h,6.2)).toBeGreaterThan(0);
    expect(vis.alpha(h,8)).toBe(0);
    h.hp=34;
    expect(vis.alpha(h,80)).toBeCloseTo(1);
    expect(vis.alpha(h,90)).toBeCloseTo(1);
    h.hp=35;
    expect(vis.alpha(h,91)).toBe(0);
  });
  it("直接扣血也亮起，新远征不继承显示状态",()=>{
    const vis = new VitalVisibility(), h={hp:45,maxHp:45};
    vis.alpha(h,0);
    h.hp=40;
    expect(vis.alpha(h,1)).toBeCloseTo(1);
    expect(vis.alpha(h,2)).toBeCloseTo(1);
    expect(vis.alpha({...h},0)).toBe(0);
  });
  it("方向箭头留空，顶部与面板遮挡时改至下方，左右边缘不越界",()=>{
    const box=vitalsBox(640,360,1.45,1280,720,NO_PAD,[],false);
    expect(box.bottom).toBeLessThan(360-39*1.45);
    expect(vitalsBox(640,360,1.45,1280,720,NO_PAD,[box],false).top).toBeGreaterThan(360+39*1.45);
    expect(vitalsBox(12,37,.75,390,844,NO_PAD,[],false).left).toBeGreaterThan(0);
    expect(vitalsBox(12,37,.75,390,844,NO_PAD,[],false).top).toBeGreaterThan(37);
    expect(vitalsBox(830,195,.92,844,390,NO_PAD,[],true).right).toBeLessThan(844);
    expect(vitalsBox(422,195,.92,844,390,NO_PAD,[],true).bottom).toBeLessThan(195-60*.92);
  });
});
