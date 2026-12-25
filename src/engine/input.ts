import { headingFromKeys } from "../gameplay/movement";

/** 进入和退出阈值分开，手指在分界附近轻微抖动时不会反复触发。 */
const STICK = { boost: .96, cruise: .78 };
/** 相对按下位置计算，避免拇指自然抖动触发冲刺。单位为 CSS 像素。 */
export const TOUCH_COIL_DEAD = 18;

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
  touchAiming = false;
  // 点按可能在两帧之间完成。只保留到下一次战斗更新，不能跨暂停或盘踞蓄积。
  touchFireTap = false;
  melee = false;
  meleeTap = false;
  private aimCenterT: number | null = null;
  private mouseButtons = 0;

  /** 右杆停在原点才出刀。拖出内圈立即交还瞄准，松手不改变最后射向。 */
  aimCenter(radius: number): void {
    if (radius < .28) this.aimCenterT ??= 0;
    if (radius >= .42) {
      this.aimCenterT = null;
      this.melee = !!(this.mouseButtons & 2);
    }
  }

  tickMelee(dt: number): void {
    if (this.aimCenterT === null || this.aimCenterT >= .25) return;
    this.aimCenterT += dt;
    if (this.aimCenterT + 1e-6 >= .25) {
      this.aimCenterT = .25;
      this.melee = this.meleeTap = true;
    }
  }
  resetSticks?: () => void;
  private keyDash = false;
  get dashing(): boolean { return this.keyDash || this.stickMode === "boost"; }
  set dashing(held: boolean) { this.keyDash = held; }
  /** 盘踞键是否按住，以及由什么按下：决定出击朝指针还是朝移动方向 */
  coiling = false;
  /** 松开再按可能都发生在两次模拟之间，保留按下边沿。 */
  coilPressed = false;
  coilBy: "pointer" | "key" | "touch" = "key";
  stickX = 0;
  stickY = 0;
  stickMode: "idle" | "move" | "boost" = "idle";
  get stickActive(): boolean { return this.stickMode !== "idle"; }
  lastStickAng: number | null = null;
  dashPressedAt = -Infinity;
  touchCoilAngle: number | null = null;
  private strikeAngle: number | null = null;

  beginMoveStick(): void {
    this.stickMode = "move";
    this.stickX = this.stickY = 0;
    this.lastStickAng = null;
  }

  moveStick(x: number, y: number): void {
    if (!this.stickActive) return;
    const radius = Math.hypot(x, y);
    this.stickX = x;
    this.stickY = y;
    if (radius <= STICK.cruise) this.stickMode = "move";
    else if (radius >= STICK.boost) this.stickMode = "boost";
  }

  endMoveStick(): void {
    this.stickMode = "idle";
    this.stickX = this.stickY = 0;
    this.lastStickAng = null;
  }

  beginTouchCoil(): void {
    if (this.coiling) return;
    this.strikeAngle = this.touchCoilAngle = null;
    this.coil("touch");
  }

  moveTouchCoil(dx: number, dy: number): void {
    if (this.coilBy !== "touch" || !this.coiling) return;
    this.touchCoilAngle = Math.hypot(dx, dy) >= TOUCH_COIL_DEAD ? Math.atan2(dy, dx) : null;
  }

  endTouchCoil(cancelled = false): void {
    if (this.coilBy !== "touch") return;
    // 只在松开时提交最终指向。抬起左手、滑过其他按钮都不影响这次手势。
    this.strikeAngle = cancelled || !this.coiling ? null : this.touchCoilAngle;
    this.touchCoilAngle = null;
    this.coiling = false;
    if (cancelled) this.coilPressed = false;
  }

  takeStickStrike(): number | null {
    const angle = this.strikeAngle;
    this.strikeAngle = null;
    return angle;
  }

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
    // 蓄力时拖出画布也保持瞄准，避免浏览器把拖动识别成框选或拖图。
    let mouseId: number | null = null;
    const cancelDrag = (e: Event) => { if (enabled() || mouseId !== null) e.preventDefault(); };
    target.addEventListener("dragstart", cancelDrag);
    target.addEventListener("selectstart", cancelDrag);
    target.addEventListener("mousedown", cancelDrag);
    // 鼠标按住第一键后再加按另一键时，浏览器可能只派发 pointermove。
    const buttons = (mask:number) => {
      if ((mask & 1) && !(this.mouseButtons & 1)) this.coil("pointer");
      if (!(mask & 1) && this.coilBy === "pointer") this.coiling = false;
      if ((mask & 2) && !(this.mouseButtons & 2)) this.meleeTap = true;
      this.mouseButtons = mask;
      this.melee = !!(mask & 2) || this.aimCenterT === .25;
    };
    target.addEventListener("pointermove", (e) => {
      aim(e);
      if (e.pointerId === mouseId && enabled() && e.buttons !== this.mouseButtons) buttons(e.buttons);
    });
    target.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || ![0,2].includes(e.button) || !enabled()) return;
      e.preventDefault();
      mouseId = e.pointerId;
      if (e.isTrusted && (e.buttons & 3)) target.setPointerCapture(e.pointerId);
      aim(e);
      buttons(e.buttons || (e.button === 2 ? 2 : 1));
    });
    const release = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.pointerId !== mouseId) return;
      mouseId = null;
      buttons(0);
      if (e.type !== "pointerup") this.meleeTap = false;
    };
    target.addEventListener("lostpointercapture", release);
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
    this.melee = this.meleeTap = false;
    this.mouseButtons = 0;
    this.aimCenterT = null;
    this.dashing = false;
    this.coiling = false;
    this.coilPressed = false;
    this.endMoveStick();
    this.touchFireTap = this.touchAiming = false;
    this.touchCoilAngle = this.strikeAngle = null;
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
