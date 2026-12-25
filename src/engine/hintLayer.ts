/** 触屏下给操作提示和短提示定位。规则在 gameplay/hintPlace.ts，桌面沿用样式表里的位置。 */

import { shieldUp } from "../gameplay/coil";
import type { ScreenBox } from "../gameplay/camera";
import { hintSlots, placeHint, type HintKind, type HintSlot, type KeepOut } from "../gameplay/hintPlace";
import type { Game } from "./Game";

const HINTS: { kind: HintKind; id: string }[] = [
  { kind: "guide", id: "microGuide" },
  { kind: "toast", id: "r14Toast" },
];
const CHROME = ".hud-tl, .hud-tc, .hud-tr, .segstrip, #stick, #aimStick, #skillArc button, #eventBar, #achToast";
const PLACED = ["left", "top", "bottom", "transform", "width", "max-width"];
/** 山洞停留计时圈的外沿，画在蛇头周围 */
const CAVE_RING = 45;
const HEAD_WEIGHT = 1000;

export class HintLayer {
  private slot: Partial<Record<HintKind, HintSlot["id"]>> = {};
  private sizes = new Map<string, { w: number; h: number }>();

  place(g: Game): void {
    const shown = HINTS.map((h) => ({ ...h, el: document.getElementById(h.id)! })).filter(({ kind, el }) => {
      if (!el.classList.contains("hidden")) return true;
      delete this.slot[kind];
      return false;
    });
    if (!shown.length) return;
    if (!g.isTouchUi() || !g.run) {
      for (const { el } of shown) for (const p of PLACED) el.style.removeProperty(p);
      return;
    }
    const boxes = (sel: string): ScreenBox[] => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    const buttons = boxes("#skillArc button");
    // 开局头几帧控件还没排好，先用样式表里的位置，等下一次刷新再定
    if (!buttons.length || !boxes(".segstrip").length) return;
    const chrome = boxes(CHROME);
    const buttonsLeft = Math.min(...buttons.map((b) => b.left));
    const keep = this.snake(g);
    const placed: ScreenBox[] = [];
    for (const { kind, el } of shown) {
      const spot = placeHint(hintSlots(kind, g.viewW, g.viewH, buttonsLeft), (maxW) => this.measure(g, el, maxW), g.viewH, chrome, placed, keep, this.slot[kind] ?? null);
      if (!spot) continue;
      this.slot[kind] = spot.slot.id;
      placed.push(spot.box);
      Object.assign(el.style, { left: `${spot.box.left}px`, top: `${spot.box.top}px`, bottom: "auto", transform: "none", width: "max-content", maxWidth: `${spot.slot.maxW}px` });
    }
  }

  private snake(g: Game): KeepOut[] {
    const z = g.zoom;
    const [head] = g.run!.segs;
    const reach = Math.max(head.radius, g.tactics.cave ? CAVE_RING : 0, shieldUp(g.coil.s) ? g.coil.r : 0);
    return g.run!.segs.map((s) => ({
      x: (s.x - g.cam.x) * z + g.viewW / 2,
      y: (s.y - g.cam.y) * z + g.viewH / 2,
      r: (s === head ? reach : s.radius) * z,
      weight: s === head ? HEAD_WEIGHT : 1,
    }));
  }

  /** 同一段文字在同一宽度下只量一次 */
  private measure(g: Game, el: HTMLElement, maxW: number): { w: number; h: number } {
    const key = `${g.viewW}x${g.viewH}|${maxW}|${el.id}|${el.textContent}`;
    let size = this.sizes.get(key);
    if (!size) {
      Object.assign(el.style, { width: "max-content", maxWidth: `${maxW}px` });
      const b = el.getBoundingClientRect();
      size = { w: Math.ceil(b.width), h: Math.ceil(b.height) };
      this.sizes.set(key, size);
    }
    return size;
  }
}
