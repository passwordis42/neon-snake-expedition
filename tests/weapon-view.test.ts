import { describe, expect, it } from "vitest";
import { BASE_WEAPON_IDS, EVOS } from "../src/config/weapons";
import { MOUNTS, mountPose } from "../src/engine/weaponView";
import { pickupDisplayWidth } from "../src/gameplay/r15";

const seg = { x: 100, y: 150, ang: 0.3, aim: Math.PI / 2, paralyzed: false, recoil: 0 };

describe("挂载位置和拾取物显示", () => {
  it("全部炮台以本节为轴，长枪向瞄准方向前伸，后坐不会滑出轴座", () => {
    const ids = [...BASE_WEAPON_IDS, ...EVOS.map((ev) => ev.to)];
    expect(Object.keys(MOUNTS).sort()).toEqual(ids.sort());
    for (const id of ids) {
      const p = mountPose(id, seg, 1, false);
      const fired = mountPose(id, { ...seg, recoil: 1 }, 1, false);
      expect(p.x).toBeCloseTo(seg.x);
      expect(p.y).toBeCloseTo(seg.y + MOUNTS[id].forward);
      expect(p.y - fired.y).toBeLessThanOrEqual(6);
      expect(MOUNTS[id].muzzle).toBeLessThanOrEqual(MOUNTS[id].forward + p.size / 2);
    }
    expect(MOUNTS.sniper.muzzle).toBeGreaterThan(MOUNTS.shotgun.muzzle);
    expect(mountPose("mine", seg, 1, false).rotation).toBe(seg.ang);
    expect(mountPose("laser", seg, 1, false).rotation).toBe(seg.aim);
  });

  it("两套旋刃反向运转，瘫痪或减弱动态时停转", () => {
    for (const id of ["blade", "thousand"] as const) {
      expect(mountPose(id, seg, 1, false).rotation).not.toBe(0);
      expect(mountPose(id, seg, 1, true)).toEqual(mountPose(id, seg, 2, true));
      expect(mountPose(id, { ...seg, paralyzed: true }, 1, false).rotation).toBe(0);
    }
    expect(MOUNTS.blade.rotor! * MOUNTS.thousand.rotor!).toBeLessThan(0);
    expect(mountPose("sniper", { ...seg, recoil: 1 }, 1, true)).toEqual(mountPose("sniper", seg, 1, true));
  });

  it("只放大武器箱，芯片和普通拾取物保留原尺寸", () => {
    expect(["crate", "relic", "apple", "coin", "gem"].map(pickupDisplayWidth)).toEqual([46, 38, 26, 19, 19]);
  });
});
