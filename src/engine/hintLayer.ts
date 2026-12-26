/** 触屏下给战场通讯、操作提示和短提示定位。桌面沿用样式表里的位置。 */

import { shieldUp } from "../gameplay/coil";
import type { ScreenBox } from "../gameplay/camera";
import { HINT_GAP, hintSlots, placeHint, snakeCost, type HintKind, type HintSlot, type KeepOut } from "../gameplay/hintPlace";
import type { Game } from "./Game";
import { stickTravel } from "./dualStick";

const HINTS: { kind: HintKind; id: string }[] = [
  { kind: "dispatch", id: "battleDispatch" },
  { kind: "guide", id: "microGuide" },
  { kind: "toast", id: "r14Toast" },
];
const CHROME = ".hud-tl, .hud-tc, .hud-tr, .boss-hud, .minimap, .map-toggle, #autoAttackBtn, .hud-tr-actions, .segstrip, .combat-stick .stick-ring, .stick-status, #ultBtn, #tailBtn, #coilBtn, #coilStatus, #eventBar, #achToast";
const PLACED = ["left", "top", "bottom", "transform", "width", "max-width", "display"];
/** 山洞停留计时圈的外沿，画在蛇头周围 */
const CAVE_RING = 45;
const HEAD_WEIGHT = 1000;

export class HintLayer {
  private slot: Partial<Record<HintKind, HintSlot["id"]>> = {};
  private sizes = new Map<string, { w: number; h: number }>();

  place(g: Game): void {
    const shown = HINTS.map((h) => ({ ...h, el: document.getElementById(h.id)! })).filter(({ kind, el }) => {
      if (!el.hidden && !el.classList.contains("hidden")) return true;
      delete this.slot[kind];
      return false;
    });
    if (!shown.length) return;
    if (!g.isTouchUi() || !g.run) {
      for (const { el } of shown) for (const p of PLACED) el.style.removeProperty(p);
      return;
    }
    const boxes = (sel: string): ScreenBox[] => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    const [aim] = boxes("#aimStick");
    const [safe] = boxes("#hud");
    // 开局头几帧控件还没排好，不能让通讯闪到触控键上。
    if (!aim || !safe || !boxes(".segstrip").length) {
      for (const {kind,el} of shown) if (kind === "dispatch") el.style.display = "none";
      return;
    }
    const chrome = boxes(CHROME);
    // 推到外圈时杆芯会伸出圆环，预留它在任意方向能到达的范围。
    for (const stick of document.querySelectorAll(".combat-stick.live")) {
      const ring = stick.querySelector(".stick-ring")!.getBoundingClientRect();
      const knob = stick.querySelector(".stick-knob")!.getBoundingClientRect();
      const extra = stickTravel(ring.width, stick.id === "aimStick") + knob.width / 2 - ring.width / 2;
      if (extra > 0) chrome.push({
        left:ring.left-extra, right:ring.right+extra, top:ring.top-extra, bottom:ring.bottom+extra,
      });
    }
    // DOMRect 的边界是原型属性，展开对象不会复制它们。
    if (safe.top > 0) chrome.push({ left:0, right:g.viewW, top:0, bottom:safe.top });
    if (safe.bottom < g.viewH) chrome.push({ left:0, right:g.viewW, top:safe.bottom, bottom:g.viewH });
    const buttonsLeft = aim.left;
    const keep = this.snake(g);
    const dispatch = shown.some(h => h.kind === "dispatch");
    // 蛇头靠边时，仍为中心瞄准区留出空间。
    if (dispatch) keep.push({ x:g.viewW/2, y:g.viewH/2, r:Math.min(g.viewH,g.viewW)*.08, weight:HEAD_WEIGHT/4 });
    const placed: ScreenBox[] = [];
    for (const { kind, el } of shown) {
      const slots = hintSlots(kind, g.viewW, g.viewH, buttonsLeft, safe);
      // 三条信息并存时，给次级提示留一个窄栏，避免被挤到蛇头或盘踞护盾上。
      if (dispatch && kind !== "dispatch" && g.viewW > g.viewH) {
        slots.push({id:"top", from:"top", x:safe.left + HINT_GAP.chrome, align:"left", maxW:126});
      }
      const height = kind === "dispatch" && g.viewH >= g.viewW ? safe.top + (safe.bottom-safe.top)*.44 : g.viewH;
      const spot = placeHint(slots, (maxW) => this.measure(g, el, maxW), height, chrome, placed, keep, this.slot[kind] ?? null);
      // 极小窗口内暂时无处可放时，下次 HUD 刷新再试，避免沿用上次坐标。
      if (!spot || (dispatch && snakeCost(spot.box, [keep[0]]) >= HEAD_WEIGHT)) {
        el.style.display = "none";
        continue;
      }
      el.style.display = "";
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
      Object.assign(el.style, { display:"", width: "max-content", maxWidth: `${maxW}px` });
      const b = el.getBoundingClientRect();
      size = { w: Math.ceil(b.width), h: Math.ceil(b.height) };
      this.sizes.set(key, size);
    }
    return size;
  }
}
