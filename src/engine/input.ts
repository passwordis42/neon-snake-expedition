import { headingFromKeys } from "../gameplay/movement";

/** 进入和退出阈值分开，手指在分界附近轻微抖动时不会反复触发。 */
const STICK = { center: 0.25, steer: 0.35, hold: 0.15, boost: 0.90, cruise: 0.72 };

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
  stickMode: "idle" | "move" | "boost" | "coil" = "idle";
  get stickActive(): boolean { return this.stickMode !== "idle"; }
  lastStickAng: number | null = null;
  dashPressedAt = -Infinity;
  private centerT: number | null = null;
  private tap = false;
  private boostBlocked = false;
  private strikeAngle: number | null = null;

  beginMoveStick(): void {
    this.stickMode = "move";
    this.centerT = 0;
    this.tap = true;
    this.boostBlocked = false;
    this.stickX = this.stickY = 0;
    this.lastStickAng = null;
  }

  moveStick(x: number, y: number): void {
    if (!this.stickActive) return;
    const radius = Math.hypot(x, y);
    if (radius > STICK.center) this.tap = false;
    if (radius >= STICK.steer) this.centerT = null;
    else if (radius <= STICK.center) this.centerT ??= 0;
    this.stickX = this.centerT === null ? x : 0;
    this.stickY = this.centerT === null ? y : 0;

    if (this.stickMode === "coil") {
      if (radius >= STICK.boost) {
        // 发射方向取越过外圈的这一刻，快速推出又抬指也不丢失。
        this.strikeAngle = Math.atan2(y, x);
        this.coiling = false;
        this.stickMode = "move";
        this.boostBlocked = true;
      }
      return;
    }
    if (radius <= STICK.cruise) {
      this.boostBlocked = false;
      this.stickMode = "move";
    } else if (radius >= STICK.boost && !this.boostBlocked) {
      this.stickMode = "boost";
    }
  }

  /** 用战斗时间累计，穿过圆心转向时不会触发盘踞。 */
  tickMoveStick(dt: number): void {
    if (this.stickMode !== "move" || this.centerT === null || this.centerT >= STICK.hold || this.coiling) return;
    this.centerT += dt;
    if (this.centerT + 1e-6 < STICK.hold) return;
    this.centerT = STICK.hold;
    this.tap = false;
    this.stickMode = "coil";
    this.coil("touch");
  }

  /** 破盾或起手被拒后，先离开中心再回中才会重新尝试。 */
  rejectStickCoil(): void {
    if (this.stickMode !== "coil") return;
    this.stickMode = "move";
    this.coiling = false;
  }

  endMoveStick(cancelled = false): void {
    if (cancelled) this.strikeAngle = null;
    if (!this.stickActive) return;
    if (this.tap && !cancelled && !this.coiling) this.coil("touch");
    if (this.coilBy === "touch") {
      this.coiling = false;
      if (cancelled) this.coilPressed = false;
    }
    this.stickMode = "idle";
    this.stickX = this.stickY = 0;
    this.lastStickAng = null;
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
    this.endMoveStick(true);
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
