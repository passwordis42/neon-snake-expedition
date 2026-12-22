import { headingFromKeys, mouseAimHeading } from "../gameplay/movement";

export class Input {
  keys = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  mouseAim = false;
  mouseMoved = false;
  dashing = false;
  stickX = 0;
  stickY = 0;
  stickActive = false;
  pointerWorld = { x: 0, y: 0 };

  attach(target: HTMLElement): void {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      if (e.code === "Space") {
        this.dashing = true;
        e.preventDefault();
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Space") this.dashing = false;
    });
    target.addEventListener("mousemove", (e) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.mouseMoved = true;
      this.mouseAim = true;
    });
    target.addEventListener("mousedown", (e) => {
      if (e.button === 2) this.mouseAim = !this.mouseAim;
    });
    target.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.dashing = false;
      this.stickActive = false;
    });
  }

  desiredHeading(headX: number, headY: number, camX: number, camY: number, viewW: number, viewH: number, zoom = 1): number | null {
    if (this.stickActive && (this.stickX !== 0 || this.stickY !== 0)) {
      return Math.atan2(this.stickY, this.stickX);
    }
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
