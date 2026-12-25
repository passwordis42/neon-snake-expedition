import { headingFromKeys } from "../gameplay/movement";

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
  touchAim: number | null = null;
  resetSticks?: () => void;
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
  dashPressedAt = -Infinity;

  attach(target: HTMLElement, enabled: () => boolean): void {
    window.addEventListener("keydown", (e) => {
      if (!enabled()) return;
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
        this.dashing = true;
        this.dashPressedAt = performance.now() / 1000;
        e.preventDefault();
      }
      if (e.code === "KeyF" && !e.repeat) this.coil("key");
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
        this.dashing = this.keys.has("Space") || this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
      }
      if (e.code === "KeyF" && this.coilBy === "key") this.coiling = false;
    });
    // 只处理真实鼠标指针，忽略浏览器为首个触点补发的鼠标事件。
    const aim = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !enabled()) return;
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.mouseAim = true;
      this.touchAim = null;
    };
    target.addEventListener("pointermove", aim);
    target.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || !enabled()) return;
      aim(e);
      this.coil("pointer");
    });
    const release = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && this.coilBy === "pointer") this.coiling = false;
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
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
    this.dashPressedAt = -Infinity;
    this.mouseAim = false;
    this.touchAim = null;
    this.resetSticks?.();
  }

  desiredHeading(): number | null {
    if (this.stickActive && (this.stickX !== 0 || this.stickY !== 0)) {
      this.lastStickAng = Math.atan2(this.stickY, this.stickX);
      return this.lastStickAng;
    }
    if (this.stickActive && this.lastStickAng !== null) return this.lastStickAng;
    return headingFromKeys(this.keys);
  }
}
