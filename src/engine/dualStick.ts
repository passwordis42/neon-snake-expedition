import type { Game } from "./Game";

/** 只在按下时划分左右半屏；跨过中线、按钮或另一根手指后仍由原指针控制。 */
export function bindDualStick(g: Game): void {
  const app = document.getElementById("app")!;
  const makeStick = (id: string) => {
    const root = document.getElementById(id)!;
    return {
      root, ring: root.querySelector<HTMLElement>(".stick-ring")!, knob: root.querySelector<HTMLElement>(".stick-knob")!,
      pointer: null as number | null, x: 0, y: 0, radius: 0,
    };
  };
  const move = makeStick("stick");
  const aim = makeStick("aimStick");
  const input = g.input;
  const owner = (id: number) => move.pointer === id ? move : aim.pointer === id ? aim : null;

  function release(stick: typeof move): void {
    if (stick.pointer === null) return;
    const id = stick.pointer;
    stick.pointer = null;
    if (app.hasPointerCapture(id)) app.releasePointerCapture(id);
    stick.root.classList.remove("live");
    stick.ring.style.transform = "";
    stick.knob.style.transform = "";
    if (stick === move) {
      input.stickActive = false;
      input.stickX = input.stickY = 0;
      input.lastStickAng = null;
    }
    // 松开瞄准杆后保留最后的射击方向，方便拇指去按加速或盘踞。
  }
  input.resetSticks = () => { release(move); release(aim); };

  app.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !g.run || !g.acceptsCombatInput()) return;
    if (!(e.target instanceof Element) || !e.target.closest("#stage, .combat-stick")) return;
    const stick = e.clientX < g.viewW / 2 ? move : aim;
    if (stick.pointer !== null) return;
    e.preventDefault();
    app.setPointerCapture(e.pointerId);
    stick.pointer = e.pointerId;
    stick.x = e.clientX;
    stick.y = e.clientY;
    const box = stick.root.getBoundingClientRect();
    stick.radius = Math.max(28, box.width * 0.36);
    stick.ring.style.transform = `translate(${stick.x - box.left - box.width / 2}px, ${stick.y - box.top - box.height / 2}px)`;
    stick.root.classList.add("live");
    if (stick === move) {
      input.stickActive = true;
    } else {
      // 点按时直接朝按下处射击；开始拖动后按相对摇杆位移瞄准。
      const head = g.run.segs[0];
      const dx = stick.x - (head.x - g.cam.x) * g.zoom - g.viewW / 2;
      const dy = stick.y - (head.y - g.cam.y) * g.zoom - g.viewH / 2;
      input.mouseAim = false;
      if (Math.hypot(dx, dy) > 2) input.touchAim = Math.atan2(dy, dx);
    }
  });
  app.addEventListener("pointermove", (e) => {
    const stick = owner(e.pointerId);
    if (!stick) return;
    const dx = e.clientX - stick.x;
    const dy = e.clientY - stick.y;
    const d = Math.hypot(dx, dy);
    const scale = d <= 5 ? 0 : Math.min(1, stick.radius / d);
    stick.knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    if (stick === move) {
      input.stickX = dx * scale / stick.radius;
      input.stickY = dy * scale / stick.radius;
    } else if (scale) {
      input.touchAim = Math.atan2(dy, dx);
    }
  });
  const end = (e: PointerEvent) => {
    const stick = owner(e.pointerId);
    if (stick) release(stick);
  };
  app.addEventListener("pointerup", end);
  app.addEventListener("pointercancel", end);
  app.addEventListener("lostpointercapture", end);
}
