/** 触屏下给战场通讯、操作提示和短提示定位。桌面沿用样式表里的位置。 */

import { shieldUp } from "../gameplay/coil";
import type { ScreenBox } from "../gameplay/camera";
import { hintSlots, placeHint, snakeCost, type HintKind, type HintSlot, type KeepOut } from "../gameplay/hintPlace";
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

  private readonly queued = new Set<HintKind>();

  waiting(kind: HintKind): boolean { return this.queued.has(kind); }

  place(g: Game): void {
    this.queued.clear();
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
    // 触屏只亮一条。危险优先，原有的对白与教学文案留在各自节点等待。
    const dispatch = shown.find(h => h.kind === "dispatch");
    const guide = shown.find(h => h.kind === "guide");
    const toast = shown.find(h => h.kind === "toast");
    const urgent = dispatch?.el.classList.contains("urgent") || dispatch?.el.hasAttribute("data-threat");
    const alarm = toast?.el.classList.contains("warn") || toast?.el.classList.contains("p2");
    const dragging = g.input.coiling && g.input.coilBy === "touch";
    const current = alarm ? toast : urgent ? dispatch : dragging ? undefined : toast || guide || dispatch;
    for (const h of shown) if (h !== current) {
      h.el.style.display = "none";
      this.queued.add(h.kind);
    }
    if (!current) return;
    const { kind, el } = current;
    const boxes = (sel: string): ScreenBox[] => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    const [aim] = boxes("#aimStick");
    const [safe] = boxes("#hud");
    // 开局头几帧控件还没排好，不能让通讯闪到触控键上。
    if (!aim || !safe || !boxes(".segstrip").length) {
      el.style.display = "none";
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
    const keep = this.snake(g);
    // 给蛇头的下一个移动位置和手瞄中心留出余量，定位时使用同一条顶部通道。
    const h = keep[0], lead = Math.min(64, g.viewW * .12);
    const ahead = { x:h.x+Math.cos(g.run.heading)*lead, y:h.y+Math.sin(g.run.heading)*lead, r:h.r*.75, weight:HEAD_WEIGHT };
    keep.push(ahead);
    keep.push({ x:g.viewW/2, y:g.viewH/2, r:Math.min(g.viewH,g.viewW)*.08, weight:HEAD_WEIGHT/4 });
    const slots = hintSlots("dispatch", g.viewW, g.viewH, aim.left, safe);
    const height = g.viewH >= g.viewW ? safe.top + (safe.bottom-safe.top)*.44 : g.viewH;
    const spot = placeHint(slots, (maxW) => this.measure(g, el, maxW), height, chrome, [], keep, this.slot[kind] ?? null);
    if (!spot || snakeCost(spot.box, [h,ahead]) >= HEAD_WEIGHT) {
      el.style.display = "none";
      return;
    }
    el.style.display = "";
    this.slot[kind] = spot.slot.id;
    Object.assign(el.style, { left: `${spot.box.left}px`, top: `${spot.box.top}px`, bottom: "auto", transform: "none", width: "max-content", maxWidth: `${spot.slot.maxW}px` });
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
