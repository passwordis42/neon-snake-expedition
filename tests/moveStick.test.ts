import { describe, expect, it } from "vitest";
import { COIL } from "../src/config/coil";
import { Input } from "../src/engine/input";
import { createRig, stepCoil } from "../src/engine/coilControl";
import type { Game } from "../src/engine/Game";
import { strikeReady } from "../src/gameplay/coil";
import { PathTrail } from "../src/gameplay/path";

const dt = 1 / 60;

function fixture() {
  const input = new Input(), coil = createRig();
  const noop = () => {};
  const g = {
    input, coil, run: { heading: 0, segs: [
      { kind: "head", x: 500, y: 500, radius: 22 },
      { kind: "normal", x: 470, y: 500, radius: 14 },
      { kind: "tail", x: 440, y: 500, radius: 14 },
    ] },
    trail: new PathTrail(), bullets: [], enemies: [],
    protocolMods: () => ({ coilRegenAdd: 0 }),
    audio: { coilUp: noop, coilCharge: noop, coilDenied: noop, strike: noop },
    fxs: { ring: noop, sparks: noop },
    noteFirstToast: noop, kickCamera: noop, addShake: noop, showBanner: noop,
  } as unknown as Game;
  const frame = () => {
    input.tickMoveStick(dt);
    return stepCoil(g, input.desiredHeading(), dt);
  };
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) frame();
  };
  return { input, coil, frame, run };
}

describe("左杆加速与盘踞", () => {
  it("外圈加速、回中巡航，两道分界均防抖，快速反向不会盘踞", () => {
    const input = new Input();
    expect(input.stickMode).toBe("idle");
    input.beginMoveStick();
    input.moveStick(.89, 0);
    expect(input.dashing).toBe(false);
    input.moveStick(.9, 0);
    expect(input.stickMode).toBe("boost");
    input.moveStick(.73, 0);
    expect(input.dashing).toBe(true);
    input.moveStick(.72, 0);
    expect(input.dashing).toBe(false);
    input.moveStick(.25, 0);
    input.tickMoveStick(.12);
    input.moveStick(-.35, 0);
    input.tickMoveStick(.2);
    expect(input.desiredHeading()).toBe(Math.PI);
    input.moveStick(-.27, 0);
    input.tickMoveStick(.2);
    expect(input.stickMode).toBe("move");
    input.moveStick(-.25, 0);
    input.tickMoveStick(.1);
    input.moveStick(.33, 0);
    input.tickMoveStick(.05);
    expect(input.stickMode).toBe("coil");
    expect(input.desiredHeading()).toBe(Math.PI);
  });

  it("点击左半屏能快速收身，正常拖动抬起或取消点击不会盘踞", () => {
    const { input, coil, frame, run } = fixture();
    input.touchAim = .48;
    input.beginMoveStick();
    input.endMoveStick(true);
    expect(frame()).toBe("free");
    input.beginMoveStick();
    input.moveStick(0, .5);
    input.moveStick(0, 0);
    input.endMoveStick();
    expect(frame()).toBe("free");
    input.beginMoveStick();
    input.endMoveStick();
    expect(frame()).toBe("coil");
    run(COIL.gather);
    expect(coil.s.phase).toBe("idle");
    expect(coil.unwind).toBeDefined();
    expect(input.touchAim).toBe(.48);
  });

  it("蓄满后可继续盘踞、中段预瞄，外推和抬手同帧仍按越圈方向冲刺", () => {
    const { input, coil, frame, run } = fixture();
    input.beginMoveStick();
    run(.14);
    expect(coil.s.phase).toBe("idle");
    run(.9);
    expect(strikeReady(coil.s)).toBe(true);
    input.moveStick(0, .6);
    expect(frame()).toBe("coil");
    expect(coil.aim).toBeCloseTo(Math.PI / 2);
    input.moveStick(-.8, -.6);
    input.endMoveStick();
    expect(frame()).toBe("strike");
    expect(coil.aim).toBeCloseTo(Math.atan2(-.6,-.8));
    expect(input.dashing).toBe(false);
  });

  it.each([.25, .65])("按住 %s 秒后推满不会额外加速，收回再推可加速", seconds => {
    const { input, coil, frame, run } = fixture();
    input.beginMoveStick();
    run(seconds);
    const ready = strikeReady(coil.s);
    input.moveStick(1, 0);
    frame();
    expect(coil.s.phase === "strike").toBe(ready);
    input.moveStick(.93, 0);
    run(1);
    expect(coil.s.phase).toBe("idle");
    expect(input.dashing).toBe(false);
    input.moveStick(.72, 0);
    input.moveStick(1, 0);
    expect(input.dashing).toBe(true);
  });

  it.each(["抬手", "丢触", "暂停", "刚推就取消"])("蓄满后%s只展开，恢复后不误冲刺", kind => {
    const { input, coil, frame, run } = fixture();
    input.beginMoveStick();
    run(.6);
    expect(strikeReady(coil.s)).toBe(true);
    if (kind === "刚推就取消") input.moveStick(-1, 0);
    if (kind === "暂停") input.clearAll();
    else input.endMoveStick(kind !== "抬手");
    coil.s.grace = COIL.resumeGrace;
    expect(frame()).toBe("free");
    expect(coil.unwind).toBeDefined();
    expect(coil.s.phase).toBe("idle");
    expect(coil.s.strikeLeft).toBe(0);
    expect(input.stickMode).toBe("idle");
    expect(input.dashing).toBe(false);
  });

  it("键盘持续加速与松键冲刺仍各自生效", () => {
    const { input, frame, run } = fixture();
    input.dashing = true;
    input.beginMoveStick();
    input.moveStick(.5,0);
    input.endMoveStick();
    expect(input.dashing).toBe(true);
    input.dashing = false;
    input.coil("key");
    run(.45);
    input.coiling = false;
    expect(frame()).toBe("strike");
  });

  it("护盾不足时不误报盘踞状态，持续按住也不会反复尝试", () => {
    const { input, coil, run } = fixture();
    coil.s.hp = .1;
    input.beginMoveStick();
    run(.2);
    expect(input.stickMode).toBe("move");
    coil.s.hp = 1;
    run(.6);
    expect(coil.s.phase).toBe("idle");
    input.moveStick(.5, 0);
    input.moveStick(0, 0);
    run(.2);
    expect(coil.s.phase).toBe("gather");
  });
});
