import { describe, expect, it } from "vitest";
import { COIL, STRIKE } from "../src/config/coil";
import type { SegKind } from "../src/config/segments";
import { absorb, blocksCharge, buildSpiral, cancelCoil, carveLane, chargeLevel, createCoil, gatherPose, lengthMul, shieldUp, strikeDamage, strikeDistance, tickCoil, type CoilEvent, type CoilState } from "../src/gameplay/coil";
import { followOffsets, PathTrail, sampleBody } from "../src/gameplay/path";

const DT = 1 / 60;
function run(c: CoilState, held: boolean, sec: number): CoilEvent[] {
  const out: CoilEvent[] = [];
  for (let t = 0; t < sec - 1e-9; t += DT) {
    const e = tickCoil(c, held, DT);
    if (e) out.push(e);
  }
  return out;
}

describe("盘踞护盾", () => {
  it("按住收拢，松开出击，落地后回到自由移动", () => {
    const c = createCoil();
    expect(run(c, true, 0.4)).toEqual(["start", "coiled"]);
    expect(c.phase).toBe("hold");
    expect(shieldUp(c)).toBe(true);
    expect(run(c, false, 0.6)).toEqual(["strike", "land"]);
    expect(c.phase).toBe("idle");
  });

  it("收拢完成前松开只会散开", () => {
    const c = createCoil();
    run(c, true, 0.1);
    expect(run(c, false, 0.4)).toEqual(["scatter"]);
    expect(c.amt).toBe(0);
  });

  it("什么都不挡也会自己耗尽并破裂，不能一直缩着", () => {
    const c = createCoil();
    const ev = run(c, true, 1 / COIL.drain + 1);
    expect(ev).toContain("break");
    expect(c.phase === "broken" || c.hp < COIL.startMin).toBe(true);
  });

  it("破裂后有破绽期，期间不能盘踞；恢复到起手门槛才能再开", () => {
    const c = createCoil();
    run(c, true, 0.4);
    expect(absorb(c, 2)).toBe(true);
    expect(c.phase).toBe("broken");
    expect(run(c, true, COIL.breakT - 0.1)).toEqual([]);
    expect(run(c, true, 0.2)).toContain("recover");
    expect(shieldUp(c)).toBe(false);
    run(c, false, 0.1);
    expect(tickCoil(c, true, DT)).toBe("denied");
    run(c, false, COIL.startMin / COIL.regen + 0.2);
    expect(tickCoil(c, true, DT)).toBe("start");
  });

  it("破盾后一直按着不会自动再开，松开重按才行", () => {
    const c = createCoil();
    run(c, true, 0.4);
    absorb(c, 2);
    run(c, true, COIL.breakT + COIL.startMin / COIL.regen + 3);
    expect(c.phase).toBe("idle");
    expect(c.hp).toBeGreaterThan(COIL.startMin);
    run(c, false, 0.05);
    expect(tickCoil(c, true, DT)).toBe("start");
  });

  it("挡弹越多蓄力越高，只靠等待攒不满", () => {
    const c = createCoil();
    run(c, true, 4);
    expect(c.charge).toBeCloseTo(COIL.holdMax, 5);
    expect(chargeLevel(c.charge)).toBe(0);
    for (let i = 0; i < 5; i++) absorb(c, 0.02, COIL.chargeBullet);
    expect(chargeLevel(c.charge)).toBe(3);
    expect(strikeDamage(3, 1, 1)).toBeCloseTo(strikeDamage(3, 0, 1) * (1 + STRIKE.chargeMul));
    expect(strikeDistance(1)).toBeGreaterThan(strikeDistance(0) * 2);
  });

  it("升级或暂停期间松手，恢复后有缓冲，不会立刻弹出去", () => {
    const c = createCoil();
    run(c, true, 0.5);
    c.grace = COIL.resumeGrace;
    expect(run(c, false, COIL.resumeGrace - 0.1)).toEqual([]);
    expect(c.phase).toBe("hold");
    run(c, true, 0.1);
    expect(c.grace).toBe(0);
    expect(run(c, false, 0.05)).toEqual(["strike"]);
  });

  it("位置突变会取消盘踞但保留护盾余量", () => {
    const c = createCoil();
    run(c, true, 1);
    const hp = c.hp;
    cancelCoil(c);
    expect(c.phase).toBe("idle");
    expect(c.hp).toBe(hp);
  });
});

describe("盘踞几何", () => {
  const kinds: SegKind[] = ["head", ...Array.from({ length: 28 }, (_, i): SegKind => (i % 5 === 4 ? "ultimate" : "normal"))];

  it("最长蛇身也收得进屏幕，且不互相穿插", () => {
    const len = followOffsets(kinds).at(-1)!;
    const spiral = buildSpiral(len + 60, Math.PI, 1);
    const pose = sampleBody(spiral, kinds);
    const far = Math.max(...pose.map((p) => Math.hypot(p.x, p.y)));
    expect(far).toBeLessThan(115);
    for (let i = 0; i < pose.length; i++) for (let j = i + 2; j < pose.length; j++) expect(Math.hypot(pose[i].x - pose[j].x, pose[i].y - pose[j].y)).toBeGreaterThan(18);
  });

  it("收拢首尾与真实轨迹、螺旋位完全重合，过程没有跳变", () => {
    const trail = new PathTrail();
    for (let i = 0; i <= 260; i++) trail.push(i * 5, Math.sin(i / 14) * 60);
    const head = trail.points.at(-1)!;
    const spiral = buildSpiral(1000, 2, -1);
    const start = gatherPose(trail, spiral, kinds, head, 0, 100);
    const end = gatherPose(trail, spiral, kinds, head, 1, 100);
    followOffsets(kinds).forEach((d, i) => {
      const a = trail.sampleBehind(d);
      const b = spiral.sampleBehind(d);
      expect(Math.hypot(start[i].x - a.x, start[i].y - a.y)).toBeLessThan(0.01);
      expect(Math.hypot(end[i].x - head.x - b.x, end[i].y - head.y - b.y)).toBeLessThan(0.01);
    });
    const steps = Math.round(COIL.gather * 60);
    let prev = start;
    for (let k = 1; k <= steps; k++) {
      const now = gatherPose(trail, spiral, kinds, head, k / steps, 100);
      now.forEach((p, i) => expect(Math.hypot(p.x - prev[i].x, p.y - prev[i].y)).toBeLessThan(150));
      prev = now;
    }
  });

  it("弹幕开出安全通道，其余方向不变", () => {
    const dirs = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
    const open = carveLane(dirs, 0.1, 0.5);
    expect(open.length).toBeLessThan(dirs.length);
    expect(open.length).toBeGreaterThanOrEqual(9);
  });
});

describe("出击撞上障碍", () => {
  it("没有标记的墙默认可以撞碎，indestructible 的墙会挡停", () => {
    const plain = { id: 1, x: 0, y: 0, w: 88, h: 42, hp: 150, maxHp: 150, shakeT: 0 };
    expect(blocksCharge(plain)).toBe(false);
    expect(blocksCharge({ ...plain, indestructible: false })).toBe(false);
    expect(blocksCharge({ ...plain, indestructible: true })).toBe(true);
  });

  it("身体越长护盾越厚", () => {
    expect(lengthMul(8)).toBeCloseTo(1);
    expect(lengthMul(27)).toBeGreaterThan(1.4);
  });
});
