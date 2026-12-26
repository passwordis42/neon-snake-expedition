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

/** 竖屏长蛇收拢时，护盾可能大于场地的 48 像素留边。以屏幕坐标校正必要的偏移。 */
export function keepCoilVisible(
  cam:{x:number;y:number}, head:{x:number;y:number}, radius:number,
  width:number, height:number, zoom:number, pad:CameraPad
):void {
  if (!pad.top || width>=height) return;
  const inset=radius*zoom+4;
  const dx=Math.min(inset,width/2);
  const dy=Math.min(inset,Math.max(0,(height-pad.bottom-pad.top)/2));
  const x=(head.x-cam.x)*zoom+width/2, y=(head.y-cam.y)*zoom+height/2;
  cam.x+=(x-clamp(x,dx,width-dx))/zoom;
  cam.y+=(y-clamp(y,pad.top+dy,height-pad.bottom-dy))/zoom;
}
