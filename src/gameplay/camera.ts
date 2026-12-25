/** 镜头边界：触屏控件盖住的屏幕边缘要让出来，蛇走到场地边上才不会躲在按钮底下。 */

import { ARENA } from "../config/movement";
import { clamp } from "./math";

/** 屏幕边缘被控件占用的宽度，单位是屏幕像素 */
export interface CameraPad {
  left: number;
  right: number;
  bottom: number;
  top?: number;
}

export interface ScreenBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const NO_PAD: CameraPad = { left: 0, right: 0, bottom: 0 };

/**
 * 竖屏控件排在底部，整条让出来；横屏太矮，底部只让出蛇节条，摇杆和按钮从左右两侧让。
 */
export function touchCameraPad(viewW: number, viewH: number, stick: ScreenBox, buttons: ScreenBox[], strip: ScreenBox | null): CameraPad {
  const above = (boxes: ScreenBox[]) => (boxes.length ? Math.max(0, viewH - Math.min(...boxes.map((b) => b.top))) : 0);
  const bars = strip ? [strip] : [];
  if (viewH >= viewW) return { left: 0, right: 0, bottom: above([stick, ...buttons, ...bars]) };
  return { left: Math.max(0, stick.right), right: Math.max(0, viewW - Math.min(viewW, ...buttons.map((b) => b.left))), bottom: above(bars) };
}

export function clampCamera(x: number, y: number, viewW: number, viewH: number, zoom: number, pad: CameraPad): { x: number; y: number } {
  const halfW = viewW / (2 * zoom);
  const halfH = viewH / (2 * zoom);
  return {
    x: clamp(x, halfW - pad.left / zoom, ARENA.width - halfW + pad.right / zoom),
    y: clamp(y, halfH - (pad.top || 0) / zoom, ARENA.height - halfH + pad.bottom / zoom),
  };
}
