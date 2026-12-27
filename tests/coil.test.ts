import { describe, expect, it } from "vitest";
import { COIL, STRIKE } from "../src/config/coil";
import { ARENA, MOVE, TRAIL } from "../src/config/movement";
import { SEG, type SegKind } from "../src/config/segments";
import { coilReach, createRig, moveStrike } from "../src/engine/coilControl";
import type { Game } from "../src/engine/Game";
import { absorb, blocksCharge, buildSpiral, cancelCoil, carveLane, chargeLevel, createCoil, gatherPose, lengthMul, shieldUp, strikeDamage, strikeDistance, strikeSpan, strikeStep, tickCoil, strikeReady, unwindPose, unwindSpeed, type CoilEvent, type CoilState } from "../src/gameplay/coil";
import { followOffsets, PathTrail, sampleBody } from "../src/gameplay/path";
import { emptyTerrain, pushOutOfWalls } from "../src/gameplay/terrain";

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

  it("短按松手也完成收拢，随后缓步离开", () => {
    const c = createCoil();
    run(c, true, 0.1);
    expect(run(c, false, 0.4)).toEqual(["scatter"]);
    expect(c.amt).toBe(0);
  });

  it("渲染帧间按下又松开的极短点击也收拢一次", () => {
    const c = createCoil();
    expect(tickCoil(c, false, DT, 3, true)).toBe("start");
    expect(c.amt).toBeGreaterThan(0);
    expect(shieldUp(c)).toBe(true);
    expect(run(c, false, 0.5)).toEqual(["scatter"]);
    expect(c.hp).toBeLessThan(1 - COIL.startCost);
    expect(c.phase).toBe("idle");
    expect(c.strikeLeft).toBe(0);
  });

  it.each([15, 30, 60, 120])("%i 帧下按满 0.4 秒才出现弹射，提前挡弹也不会误发", fps => {
    const dt = 1 / fps;
    for (const early of [true, false]) {
      const c = createCoil();
      for (let frame = 0; frame < Math.round(COIL.holdTime * fps) - Number(early); frame++) tickCoil(c, true, dt);
      if (early) absorb(c, 0.01, 1);
      expect(c.phase).toBe("hold");
      expect(strikeReady(c)).toBe(!early);
      expect(tickCoil(c, false, dt)).toBe(early ? "scatter" : "strike");
      if (early) expect(c.charge).toBe(0);
      else expect(c.power).toBeCloseTo(COIL.holdMax);
    }
  });

  it("暂停时放开短按不会在恢复缓冲期自动攒满", () => {
    const c = createCoil();
    run(c, true, 0.25);
    expect(c.phase).toBe("gather");
    c.grace = COIL.resumeGrace;
    expect(run(c, false, COIL.resumeGrace + 0.1)).toEqual(["coiled", "scatter"]);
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

  it("破盾恢复后同一帧内松开再按，也能重新盘踞", () => {
    const c = createCoil();
    run(c, true, 0.4);
    absorb(c, 2);
    run(c, true, COIL.breakT + COIL.startMin / COIL.regen + 3);
    expect(tickCoil(c, true, DT)).toBeNull();
    expect(tickCoil(c, true, DT, 3, true)).toBe("start");
  });

  it("挡弹越多蓄力越高，只靠等待攒不满", () => {
    const c = createCoil();
    run(c, true, 4);
    expect(c.charge).toBeCloseTo(COIL.holdMax, 5);
    expect(chargeLevel(c.charge)).toBe(1);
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

  it.each([3, 8, 28])("%i 节轻点收身，蛇头转向牵出，尾端原地等待且不会拉断", count => {
    const body = kinds.slice(0, count + 1);
    const offsets = followOffsets(body);
    const arc = offsets.at(-1)!;
    const trail = buildSpiral(arc + 240, Math.PI, 1);
    const unwind = { start: trail.length, anchors: sampleBody(trail, body) };
    expect(unwindSpeed(trail, unwind)).toBe(COIL.exitSpeed);
    let prev = unwind.anchors;
    for (let m = 2; m < arc; m += 2) {
      const a = m / 220;
      trail.push(220 * Math.sin(a), 220 * (1 - Math.cos(a)));
      const pose = unwindPose(trail, body, unwind)!;
      const tail = pose[count];
      const pin = unwind.anchors[count];
      if (m <= arc / 3) {
        expect(tail.x).toBeCloseTo(pin.x, 5);
        expect(tail.y).toBeCloseTo(pin.y, 5);
      }
      for (let i = 1; i <= count; i++) {
        const gap = Math.hypot(pose[i].x - pose[i-1].x, pose[i].y - pose[i-1].y);
        expect(gap).toBeLessThanOrEqual(offsets[i] - offsets[i-1] + 1e-7);
        expect(Math.hypot(pose[i].x - prev[i].x, pose[i].y - prev[i].y)).toBeLessThan(5);
      }
      prev = pose;
    }
    const last = trail.points.at(-1)!;
    trail.push(last.x + 6, last.y);
    expect(unwindPose(trail, body, unwind)).toBeNull();
    expect(unwindSpeed(trail, unwind)).toBe(1);
    const end = sampleBody(trail, body);
    expect(Math.hypot(end[count].x - prev[count].x, end[count].y - prev[count].y)).toBeLessThan(7);
  });

  it("弹幕开出安全通道，其余方向不变", () => {
    const dirs = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
    const open = carveLane(dirs, 0.1, 0.5);
    expect(open.length).toBeLessThan(dirs.length);
    expect(open.length).toBeGreaterThanOrEqual(9);
  });
});

describe("蓄力出击", () => {
  it("相同蓄力下长蛇冲得更远，超过 24 节后仍随身长增长", () => {
    for (const charge of [0, 0.2, 1]) {
      expect(strikeDistance(charge, 3)).toBeLessThan(strikeDistance(charge, 8));
      expect(strikeDistance(charge, 8)).toBeLessThan(strikeDistance(charge, 24));
      expect(strikeDistance(charge, 24)).toBeLessThan(strikeDistance(charge, 99));
    }
    const span = SEG.head.radius + TRAIL.firstGap + 7 * TRAIL.bodyGap + SEG.normal.radius;
    expect(strikeDistance(0, 8)).toBeCloseTo(span + STRIKE.clearance);
    expect(strikeDistance(1, 8)).toBeCloseTo(span * 1.24 + STRIKE.clearance + STRIKE.chargeDistance);
  });

  it.each([0, 1, 3, 8, 24, 28, 40])("%i 节混装，最低蓄力也能把蛇尾完全带过起点", (count) => {
    const body = Array.from({ length: count + 1 }, (_, i) => {
      const kind: SegKind = i ? i % 2 ? "weapon" : "ultimate" : "head";
      return { kind, radius: SEG[kind].radius };
    });
    const offsets = followOffsets(body.map(s => s.kind));
    const length = offsets.at(-1)! + body.at(-1)!.radius + body[0].radius;
    expect(strikeSpan(body)).toBe(length);
    const c = createCoil();
    run(c, true, 0.4);
    expect(tickCoil(c, false, DT, body)).toBe("strike");
    expect(c.strikeLeft).toBeGreaterThanOrEqual(length + STRIKE.clearance);
    expect(c.strikeLeft).toBeCloseTo(strikeDistance(COIL.holdMax, body));
    expect(strikeDistance(1, body)).toBeGreaterThan(c.strikeLeft);
  });

  it.each([30, 60, 120])("%i 帧下同一落点，速度逐帧下降并衔接常速", (fps) => {
    const c = createCoil();
    run(c, true, 0.5);
    c.charge = 0.61;
    const expected = strikeDistance(c.charge, 13);
    const dt = 1 / fps;
    let distance = 0;
    let speed = Infinity;
    for (let i = 0; i < fps; i++) {
      // 起跳后失去身体节，已瞄准的落点不变。
      const event = tickCoil(c, false, dt, i === 0 ? 13 : 3);
      const go = strikeStep(c, dt, MOVE.baseSpeed);
      c.strikeLeft -= go;
      distance += go;
      const frameSpeed = (go + Math.max(0, -c.strikeT) * MOVE.baseSpeed) / dt;
      expect(frameSpeed).toBeLessThan(speed);
      expect(frameSpeed).toBeGreaterThanOrEqual(MOVE.baseSpeed - 1e-6);
      speed = frameSpeed;
      if (event === "land") break;
    }
    expect(c.phase).toBe("idle");
    expect(speed - MOVE.baseSpeed).toBeLessThan(10);
    expect(distance).toBeCloseTo(expected, 7);
  });

  it("满蓄力爆震对齐预览，跨地形、护墙、岩体和场边都只结算一次", () => {
    for (const mode of ["open", "rock", "edge"]) {
      const h = { x: mode === "edge" ? ARENA.width - ARENA.margin - 100 : 500, y: 500, radius: SEG.head.radius };
      const terrain = emptyTerrain();
      const wall = { id: 1, x: 700, y: 450, w: 42, h: 120, hp: 100, maxHp: 100, shakeT: 0, indestructible: mode === "rock" };
      terrain.walls.push(wall);
      const coil = createRig();
      run(coil.s, true, 0.5);
      coil.s.charge = 1;
      if (mode === "edge") coil.aim = Math.PI / 4;
      const bursts: number[] = [];
      const g = {
        coil, terrain, run: { segs: [h, ...Array(8).fill({ kind: "normal", radius: SEG.normal.radius })], wave: 1 },
        enemies: [], bossParts: [], trail: new PathTrail(),
        fxs: { ring() {} }, talent: () => 0, dmgMul: () => 1, protocolMods: () => ({ dmgAdd: 0 }),
        explode: (x: number) => bursts.push(x),
        collideHeadWalls: () => {
          const hit = pushOutOfWalls(terrain, h.x, h.y, h.radius);
          if (!hit.wall) return false;
          if (!hit.wall.indestructible) {
            hit.wall.hp = 0;
            return false;
          }
          h.x = hit.x;
          return true;
        },
      } as unknown as Game;
      const expected = h.x + coilReach(g) * Math.cos(coil.aim);
      for (let i = 0; i < 100; i++) {
        const dt = i % 2 ? 0.031 : 0.011;
        tickCoil(coil.s, false, dt, 8);
        moveStrike(g, dt, i < 7 ? 240 : 175);
        if (coil.s.phase === "idle") break;
      }
      expect(coil.s.phase).toBe("idle");
      expect(bursts).toHaveLength(1);
      expect(Math.abs(bursts[0] - expected)).toBeLessThan(0.5);
      expect(h.x).toBeCloseTo(mode === "edge" ? ARENA.width - ARENA.margin : mode === "rock" ? wall.x - h.radius : 500 + strikeDistance(1, 8), 6);
    }
  });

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
