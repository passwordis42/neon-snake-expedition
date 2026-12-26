/** 触屏提示的落位：在几个固定槽位里挑一个，避开状态栏和按钮，尽量不压住蛇。 */

import type { ScreenBox } from "./camera";

/** 提示能待的地方：从屏幕上沿或下沿往里排，遇到控件就让过去 */
export interface HintSlot {
  id: "top" | "bottom" | "left" | "right" | "wide";
  from: "top" | "bottom";
  /** align 对应的那条边（或中线）的横坐标 */
  x: number;
  align: "left" | "center" | "right";
  maxW: number;
}

/** 蛇身上的一个圆，屏幕坐标。蛇头和护盾的 weight 远大于普通蛇节 */
export interface KeepOut {
  x: number;
  y: number;
  r: number;
  weight: number;
}

export interface HintSpot {
  slot: HintSlot;
  box: ScreenBox;
}

export type HintKind = "guide" | "toast" | "dispatch";

/** 提示与控件的间距、两条提示之间的间距、与蛇的间距。位置随 HUD 每 80 毫秒重算一次，蛇的间距要盖过这段时间的位移 */
export const HINT_GAP = { chrome: 12, hint: 8, snake: 24 } as const;
const SIDE_W = 250;

/** 按优先级排好的槽位。竖屏上下两处；横屏太矮，改用左右两侧。 */
export function hintSlots(
  kind: HintKind, viewW: number, viewH: number, buttonsLeft: number,
  safe: ScreenBox = { left:0, top:0, right:viewW, bottom:viewH },
): HintSlot[] {
  if (kind === "dispatch") {
    // 播报从上方贴边向下排。竖屏让出右侧小地图与操作列，横屏让出中间视野。
    const width = safe.right - safe.left;
    const wide = Math.floor(width * (viewH >= viewW ? .72 : .30)) - HINT_GAP.chrome;
    const left: HintSlot = { id:"left", from:"top", x:safe.left + HINT_GAP.chrome, align:"left", maxW:Math.min(340, wide) };
    const right: HintSlot = { ...left, id:"right", x:safe.right - HINT_GAP.chrome, align:"right" };
    // 双指都落在上方时，窄屏可能只剩一行高度，允许利用两杆下方的整行空间。
    const row: HintSlot = { ...left, id:"wide", maxW:width - 2 * HINT_GAP.chrome };
    return viewH >= viewW ? [left, { ...left, id:"top", maxW:Math.floor(width * .35) }, right, row] : [left, right];
  }
  const mid = { x: viewW / 2, align: "center", maxW: viewW / 2 } as const;
  const bottom: HintSlot = { id: "bottom", from: "bottom", ...mid };
  if (viewH >= viewW) {
    // 右上角的小地图展开时，左上方仍有空位，不把提示挤到蛇头上。
    const slots: HintSlot[] = [bottom, { id: "top", from: "top", ...mid }];
    if (viewH <= 740) slots.push({ id: "left", from: "top", x: HINT_GAP.chrome, align: "left", maxW: Math.floor(viewW * .6) });
    return slots;
  }
  // 窄横屏给蛇头留出中间区域。右侧提示可放在摇杆上方，实际碰到摇杆时由 slotBox 让开。
  const maxW = Math.min(SIDE_W, Math.floor(viewW / 3) - 6);
  const rightEdge = maxW < SIDE_W ? viewW : buttonsLeft;
  const left: HintSlot = { id: "left", from: "top", x: HINT_GAP.chrome, align: "left", maxW };
  const right: HintSlot = { id: "right", from: "top", x: rightEdge - HINT_GAP.chrome, align: "right", maxW };
  return kind === "guide" ? [bottom, left, right] : [left, right, bottom];
}

/** 从槽位起点往里推，直到不碰任何控件；推出屏幕就返回 null。 */
export function slotBox(slot: HintSlot, w: number, h: number, viewH: number, chrome: ScreenBox[], hints: ScreenBox[]): ScreenBox | null {
  const left = slot.align === "left" ? slot.x : slot.align === "right" ? slot.x - w : slot.x - w / 2;
  const down = slot.from === "top";
  const blocks = [...chrome.map((b) => ({ b, gap: HINT_GAP.chrome })), ...hints.map((b) => ({ b, gap: HINT_GAP.hint }))];
  let top = down ? HINT_GAP.chrome : viewH - HINT_GAP.chrome - h;
  for (let i = 0; i <= blocks.length; i++) {
    const hit = blocks.find(({ b, gap }) => left < b.right + gap && left + w > b.left - gap && top < b.bottom + gap && top + h > b.top - gap);
    if (!hit) return top >= 0 && top + h <= viewH ? { left, right: left + w, top, bottom: top + h } : null;
    top = down ? hit.b.bottom + hit.gap : hit.b.top - hit.gap - h;
  }
  return null;
}

/** 真正压住按全额算，只是贴得太近按一成算：没有完全空着的位置时，贴近好过压住 */
export function snakeCost(box: ScreenBox, keep: KeepOut[]): number {
  let cost = 0;
  for (const k of keep) {
    const dx = Math.max(box.left - k.x, 0, k.x - box.right);
    const dy = Math.max(box.top - k.y, 0, k.y - box.bottom);
    const d = Math.hypot(dx, dy) - k.r;
    if (d < HINT_GAP.snake) cost += d < 0 ? k.weight : k.weight * 0.1;
  }
  return cost;
}

/** 当前槽位不碍事就不动；要挪时挑压得最少的，至少减半才值得挪，免得来回跳。 */
export function placeHint(
  slots: HintSlot[],
  size: (maxW: number) => { w: number; h: number },
  viewH: number,
  chrome: ScreenBox[],
  hints: ScreenBox[],
  keep: KeepOut[],
  current: HintSlot["id"] | null,
): HintSpot | null {
  let best: (HintSpot & { cost: number }) | null = null;
  let stay: (HintSpot & { cost: number }) | null = null;
  for (const slot of slots) {
    const { w, h } = size(slot.maxW);
    const box = slotBox(slot, w, h, viewH, chrome, hints);
    if (!box) continue;
    const spot = { slot, box, cost: snakeCost(box, keep) };
    if (slot.id === current) stay = spot;
    if (!best || spot.cost < best.cost) best = spot;
  }
  return stay && best && stay.cost <= best.cost * 2 ? stay : best;
}
