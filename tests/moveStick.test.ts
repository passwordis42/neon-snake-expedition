import { describe, expect, it } from "vitest";
import { COIL } from "../src/config/coil";
import { Input, TOUCH_COIL_DEAD } from "../src/engine/input";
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
    return stepCoil(g, input.desiredHeading(), dt);
  };
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) frame();
  };
  return { input, coil, frame, run };
}

describe("左杆移动和右侧独立盘踞键", () => {
  it("外圈 96% 才加速，回到 78% 解除，临界抖动保持原速度", () => {
    const input = new Input();
    input.beginMoveStick();
    input.moveStick(.95, 0);
    expect(input.dashing).toBe(false);
    input.moveStick(.96, 0);
    expect(input.dashing).toBe(true);
    input.moveStick(0, -.79);
    expect(input.dashing).toBe(true);
    input.moveStick(.78, 0);
    expect(input.dashing).toBe(false);
    input.moveStick(.8, .6);
    expect(input.dashing).toBe(true);
    input.endMoveStick();
    expect(input.dashing).toBe(false);
  });

  it("左杆轻点、原地停留、反向和回中都不盘踞", () => {
    const { input, coil, frame, run } = fixture();
    input.beginMoveStick();
    input.endMoveStick();
    expect(frame()).toBe("free");
    input.beginMoveStick();
    run(1);
    input.moveStick(.65,0);
    frame();
    input.moveStick(-.8,0);
    frame();
    input.moveStick(0,0);
    run(.75);
    expect(input.desiredHeading()).toBe(Math.PI);
    expect(input.coiling).toBe(false);
    expect(coil.s.phase).toBe("idle");
    input.endMoveStick();
    expect(frame()).toBe("free");
  });

  it("轻点盘踞即使发生在两帧之间也能收身，不改变移动或射向", () => {
    const { input, coil, frame, run } = fixture();
    input.touchAim = .48;
    input.beginMoveStick();
    input.moveStick(.4,0);
    input.beginTouchCoil();
    input.endTouchCoil();
    expect(frame()).toBe("coil");
    run(COIL.gather);
    expect(coil.s.phase).toBe("idle");
    expect(coil.unwind).toBeDefined();
    expect(input.touchAim).toBe(.48);
    expect(input.stickActive).toBe(true);
  });

  it("持按中可以反复改向。左手松开不影响盘踞，松开右手才沿最终方向冲刺", () => {
    const { input, coil, frame, run } = fixture();
    input.beginMoveStick();
    input.moveStick(1,0);
    input.beginTouchCoil();
    input.moveTouchCoil(0, TOUCH_COIL_DEAD);
    run(.7);
    expect(strikeReady(coil.s)).toBe(true);
    expect(coil.aim).toBeCloseTo(Math.PI / 2);
    input.endMoveStick();
    input.moveTouchCoil(-31,0);
    expect(frame()).toBe("coil");
    expect(coil.aim).toBeCloseTo(Math.PI);
    input.moveTouchCoil(24,-32);
    input.endTouchCoil();
    expect(frame()).toBe("strike");
    expect(coil.aim).toBeCloseTo(Math.atan2(-32,24));
    expect(input.takeStickStrike()).toBeNull();
  });

  it.each([.25, .65])("拖动后持按 %s 秒，未蓄满只展开，蓄满才冲刺", seconds => {
    const { input, coil, frame, run } = fixture();
    input.beginTouchCoil();
    input.moveTouchCoil(40,0);
    run(seconds);
    expect(coil.s.phase).not.toBe("strike");
    input.endTouchCoil();
    frame();
    run(.1);
    expect(coil.s.phase === "strike").toBe(seconds > COIL.holdTime);
    expect(input.dashing).toBe(false);
  });

  it.each(["原地松手", "手抖", "回中", "丢触", "暂停", "刚松手就暂停"])("蓄满后%s只展开，不误冲刺", kind => {
    const { input, coil, frame, run } = fixture();
    input.beginTouchCoil();
    run(.6);
    expect(strikeReady(coil.s)).toBe(true);
    if (kind !== "原地松手") input.moveTouchCoil(-42,0);
    if (kind === "手抖") input.moveTouchCoil(TOUCH_COIL_DEAD - 1,0);
    if (kind === "回中") input.moveTouchCoil(0,0);
    if (kind !== "暂停") input.endTouchCoil(kind === "丢触");
    if (kind.includes("暂停")) input.clearAll();
    coil.s.grace = COIL.resumeGrace;
    expect(frame()).toBe("free");
    expect(coil.unwind).toBeDefined();
    expect(coil.s.phase).toBe("idle");
    expect(coil.s.strikeLeft).toBe(0);
    expect(input.touchCoilAngle).toBeNull();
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
    input.beginTouchCoil();
    run(.2);
    expect(input.coiling).toBe(false);
    coil.s.hp = 1;
    run(.6);
    expect(coil.s.phase).toBe("idle");
    input.endTouchCoil();
    input.beginTouchCoil();
    run(.2);
    expect(coil.s.phase).toBe("gather");
  });
});
