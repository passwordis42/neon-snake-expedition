import { describe, expect, it } from "vitest";
import { ARENA } from "../src/config/movement";
import { NO_PAD, clampCamera, keepCoilVisible, touchCameraPad, type ScreenBox } from "../src/gameplay/camera";

const box = (left: number, top: number, w: number, h: number): ScreenBox => ({ left, top, right: left + w, bottom: top + h });

describe("镜头边界", () => {
  it("没有触屏控件时，镜头正好停在场地边缘", () => {
    const low = clampCamera(-999, -999, 1280, 720, 1.125, NO_PAD);
    const high = clampCamera(9999, 9999, 1280, 720, 1.125, NO_PAD);
    expect(low.x).toBeCloseTo(1280 / 2.25);
    expect(low.y).toBeCloseTo(720 / 2.25);
    expect(high.x).toBeCloseTo(ARENA.width - 1280 / 2.25);
    expect(high.y).toBeCloseTo(ARENA.height - 720 / 2.25);
  });

  it("竖屏只在底部让位，场地下沿停在最高的控件上方", () => {
    const pad = touchCameraPad(390, 844, box(16, 724, 104, 104), [box(186, 706, 56, 56), box(318, 772, 56, 56)], box(105, 644, 180, 44));
    expect(pad).toEqual({ left: 0, right: 0, bottom: 200 });
    const cam = clampCamera(1800, 9999, 390, 844, 0.92, pad);
    expect((ARENA.height - cam.y) * 0.92 + 422).toBeCloseTo(644);
    expect(clampCamera(1800, 1200, 390, 844, 0.92, pad)).toEqual({ x: 1800, y: 1200 });
  });

  it("竖屏顶部为首领血条、波次提示和刘海让位，不改变场地内部相机", () => {
    const pad = { ...NO_PAD, top: 152, bottom: 194 };
    const top = clampCamera(1600, 0, 390, 844, .75, pad);
    expect((48-top.y)*.75+422).toBeCloseTo(188);
    expect(clampCamera(1600, 1100, 390, 844, .75, pad)).toEqual({x:1600,y:1100});
  });

  it("横屏从左右两侧让位，底部只让蛇节条；没有蛇节条也不出错", () => {
    const stick = box(12, 270, 108, 108);
    const buttons = [box(640, 238, 56, 56), box(782, 322, 56, 56)];
    const pad = touchCameraPad(844, 390, stick, buttons, box(300, 342, 200, 42));
    expect(pad).toEqual({ left: 120, right: 204, bottom: 48 });
    const cam = clampCamera(9999, 1200, 844, 390, 0.92, pad);
    expect((ARENA.width - cam.x) * 0.92 + 422).toBeCloseTo(640);
    expect(touchCameraPad(844, 390, stick, buttons, null).bottom).toBe(0);
  });
});

it("小屏长蛇盘踞的护盾完整避开左右边缘和下沿按钮，屏幕中间不移动镜头",()=>{
  const pad={...NO_PAD,top:108,bottom:240};
  const zoom=.68, radius=105;
  for (const x of [48,1800,3552]) {
    const head={x,y:2352};
    const cam=clampCamera(x,2400,320,568,zoom,pad);
    keepCoilVisible(cam,head,radius,320,568,zoom,pad);
    const cx=(x-cam.x)*zoom+160,cy=(head.y-cam.y)*zoom+284;
    expect(cx-radius*zoom).toBeGreaterThanOrEqual(3.99);
    expect(cx+radius*zoom).toBeLessThanOrEqual(316.01);
    expect(cy+radius*zoom).toBeLessThanOrEqual(324.01);
    expect(cy-radius*zoom).toBeGreaterThanOrEqual(111.99);
  }
  const cam={x:1800,y:1200};
  keepCoilVisible(cam,{x:1800,y:1200},40,320,568,zoom,pad);
  expect(cam).toEqual({x:1800,y:1200});
});
