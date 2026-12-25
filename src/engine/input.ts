import { headingFromKeys, mouseAimHeading } from "../gameplay/movement";

export type SkillId = "dash" | "q" | "e" | "ult";

/** 触屏选卡在 pointerup 生效，随后浏览器发出的 click 可能落到新打开的对话框。 */
export function guardDialogClick(dialog: HTMLDialogElement) {
  let pressed = false;
  dialog.addEventListener("pointerdown", () => { pressed = true; });
  dialog.addEventListener("pointercancel", () => { pressed = false; });
  dialog.addEventListener("click", e => {
    // 键盘及辅助功能触发的点击不需要 pointerdown。
    if (!pressed && e.detail > 0) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    pressed = false;
  }, true);
}

export class Input {
  keys = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  mouseAim = false;
  mouseMoved = false;
  dashing = false;
  /** 盘踞键是否按住，以及由什么按下：决定出击朝指针还是朝移动方向 */
  coiling = false;
  /** 松开再按可能都发生在两次模拟之间，保留按下边沿。 */
  coilPressed = false;
  coilBy: "pointer" | "key" | "touch" = "key";
  stickX = 0;
  stickY = 0;
  stickActive = false;
  lastStickAng: number | null = null;
  pointerWorld = { x: 0, y: 0 };
  pressedAt: Record<SkillId, number> = { dash: 0, q: 0, e: 0, ult: 0 };
  ultQueued = false;
  qQueued = false;
  eQueued = false;

  attach(target: HTMLElement): void {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
        this.dashing = true;
        this.mark("dash");
        e.preventDefault();
      }
      if (e.code === "KeyF" && !e.repeat) this.coil("key");
      if (e.code === "KeyQ") this.mark("q");
      if (e.code === "KeyE") this.mark("e");
      if (e.code === "KeyR") this.mark("ult");
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") this.dashing = false;
      if (e.code === "KeyF" && this.coilBy === "key") this.coiling = false;
    });
    target.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.coil("pointer");
    });
    window.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse" && e.button === 0 && this.coilBy === "pointer") this.coiling = false;
    });
    target.addEventListener("mousemove", (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.mouseMoved = true;
      this.mouseAim = true;
    });
    target.addEventListener("mousedown", (e) => {
      if (e.button === 2) {
        this.mark("ult");
        e.preventDefault();
      }
    });
    target.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => {
      this.clearAll();
    });
  }

  coil(by: "pointer" | "key" | "touch"): void {
    if (this.coiling) return;
    this.coiling = true;
    this.coilPressed = true;
    this.coilBy = by;
  }

  clearAll(): void {
    this.keys.clear();
    this.dashing = false;
    this.coiling = false;
    this.coilPressed = false;
    this.stickX = 0;
    this.stickY = 0;
    this.stickActive = false;
    this.lastStickAng = null;
    this.ultQueued = false;
    this.qQueued = false;
    this.eQueued = false;
    this.pressedAt = { dash: 0, q: 0, e: 0, ult: 0 };
  }

  mark(id: SkillId, now = performance.now() / 1000): void {
    this.pressedAt[id] = now;
    if (id === "q") this.qQueued = true;
    if (id === "e") this.eQueued = true;
    if (id === "ult") this.ultQueued = true;
  }

  buffered(id: SkillId, now: number, window = 0.1): boolean {
    return this.pressedAt[id] > 0 && now - this.pressedAt[id] <= window;
  }

  consume(id: SkillId): void {
    this.pressedAt[id] = 0;
    if (id === "q") this.qQueued = false;
    if (id === "e") this.eQueued = false;
    if (id === "ult") this.ultQueued = false;
  }

  desiredHeading(headX: number, headY: number, camX: number, camY: number, viewW: number, viewH: number, zoom = 1): number | null {
    if (this.stickActive && (this.stickX !== 0 || this.stickY !== 0)) {
      this.lastStickAng = Math.atan2(this.stickY, this.stickX);
      return this.lastStickAng;
    }
    if (this.stickActive && this.lastStickAng !== null) return this.lastStickAng;
    const key = headingFromKeys(this.keys);
    if (key !== null) return key;
    if (this.mouseAim && this.mouseMoved) {
      const wx = (this.mouseX - viewW / 2) / zoom + camX;
      const wy = (this.mouseY - viewH / 2) / zoom + camY;
      this.pointerWorld = { x: wx, y: wy };
      return mouseAimHeading(headX, headY, wx, wy);
    }
    return null;
  }
}
