import { MOVE_RING_EXTRA, TOUCH_COIL_DEAD } from "./input";
import type { Game } from "./Game";
import { COIL } from "../config/coil";
import { strikeReady } from "../gameplay/coil";

/** 左杆以外圈为速度阈值，右杆保持短行程。提示避让也按同一行程计算。 */
export function stickTravel(width: number, aim: boolean): number {
  return width * (aim ? 0.36 : 0.5);
}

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
  move.ring.style.inset = -MOVE_RING_EXTRA + "px";
  const aim = makeStick("aimStick");
  const input = g.input;
  const coil = document.getElementById("coilBtn")!;
  let press: {id:number; x:number; y:number} | null = null;

  function finishCoil(cancelled: boolean) {
    if (!press) return;
    const id = press.id;
    press = null;
    input.endTouchCoil(cancelled);
    if (coil.hasPointerCapture?.(id)) coil.releasePointerCapture?.(id);
    delete coil.dataset.held;
    for (const prop of ["--anchor-x","--anchor-y","--cancel-size"]) coil.style.removeProperty(prop);
    app.classList.remove("coil-focus");
    drawCoilButton(g);
    g.hints.place(g);
  }

  coil.addEventListener("pointerdown", e => {
    if (e.button !== 0 || press || input.coiling || !g.acceptsCombatInput() ||
        g.state !== "play" || g.bossCutin || g.flight.active) return;
    e.preventDefault();
    press = { id:e.pointerId, x:e.clientX, y:e.clientY };
    try { coil.setPointerCapture?.(press.id); } catch { /* 触摸的隐式捕获仍可用 */ }
    coil.dataset.held = "true";
    app.classList.add("coil-focus");
    const origin = coil.getBoundingClientRect();
    coil.style.setProperty("--anchor-x", (press.x - origin.left) + "px");
    coil.style.setProperty("--anchor-y", (press.y - origin.top) + "px");
    coil.style.setProperty("--cancel-size", (2 * TOUCH_COIL_DEAD) + "px");
    input.beginTouchCoil();
    drawCoilButton(g);
    g.hints.place(g);
  });
  // 旧内置浏览器可能不支持显式捕获。拖出按钮甚至越过左杆也只跟踪最初的指针。
  window.addEventListener("pointermove", e => {
    if (!press || press.id !== e.pointerId) return;
    input.moveTouchCoil(e.clientX - press.x, e.clientY - press.y);
    drawCoilButton(g);
  });
  window.addEventListener("pointerup", e => {
    if (!press || press.id !== e.pointerId) return;
    input.moveTouchCoil(e.clientX - press.x, e.clientY - press.y);
    finishCoil(!g.acceptsCombatInput());
  });
  const cancel = (e:PointerEvent) => { if (press?.id === e.pointerId) finishCoil(true); };
  window.addEventListener("pointercancel", cancel);
  coil.addEventListener("lostpointercapture", cancel);
  coil.addEventListener("contextmenu", e => e.preventDefault());
  const owner = (id: number) => move.pointer === id ? move : aim.pointer === id ? aim : null;

  function release(stick: typeof move, cancelled = true): void {
    if (stick.pointer === null) return;
    const id = stick.pointer;
    stick.pointer = null;
    if (app.hasPointerCapture?.(id)) app.releasePointerCapture?.(id);
    stick.root.classList.remove("live");
    stick.ring.style.transform = "";
    stick.knob.style.transform = "";
    if (stick === move) {
      input.endMoveStick();
      stick.root.removeAttribute("data-mode");
      document.getElementById("stickStatus")!.textContent = "";
    }
    if (stick === aim) {
      input.touchAiming = false;
      if (cancelled) input.touchFireTap = false;
    }
    // 手动模式保留最后的射向，自动模式恢复各武器独立寻敌。
    g.hints.place(g);
  }
  input.resetSticks = () => { release(move); release(aim); finishCoil(true); };

  app.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !g.run || !g.acceptsCombatInput()) return;
    if (!(e.target instanceof Element) || !e.target.closest("#stage, .combat-stick")) return;
    const stick = e.clientX < g.viewW / 2 ? move : aim;
    if (stick.pointer !== null || (stick === aim && press)) return;
    g.syncTouchChrome();
    const box = stick.root.getBoundingClientRect();
    if (!box.width) return;
    e.preventDefault();
    // 某些内置浏览器只支持触摸的隐式捕获。仍然可以通过冒泡接收该手指的移动。
    try { app.setPointerCapture?.(e.pointerId); } catch { /* 继续使用隐式捕获 */ }
    stick.pointer = e.pointerId;
    stick.x = e.clientX;
    stick.y = e.clientY;
    stick.radius = stickTravel(stick.ring.getBoundingClientRect().width, stick === aim);
    const portrait = g.viewH > g.viewW;
    if (portrait) {
      // 窄屏双指接近中线时，两个提示各留在所属半区。
      const inset = 47;
      const center = g.viewW / 2;
      const x = stick === move ? Math.max(inset, Math.min(center-inset, stick.x))
        : Math.max(center+inset, Math.min(g.viewW-inset, stick.x));
      stick.ring.style.setProperty("--label-offset", (x-stick.x)+"px");
    }
    // 触点贴着底栏时只上移圆环的绘制位置，方向与加速阈值仍按实际落指点计算。
    const strip = portrait ? document.querySelector(".segstrip")?.getBoundingClientRect() : undefined;
    const reach = Math.max(box.height/2, stick.radius + stick.knob.offsetHeight/2);
    const ringY = strip?.height ? Math.min(stick.y, strip.top-reach-6) : stick.y;
    stick.ring.style.transform = `translate(${stick.x - box.left - box.width / 2}px, ${ringY - box.top - box.height / 2}px)`;
    stick.root.classList.add("live");
    if (stick === move) {
      input.beginMoveStick();
      // 靠近左边沿落指时，让整条提示仍然落在安全区中。
      if (!portrait) stick.ring.style.setProperty("--label-offset", Math.max(0, box.left + 39 - stick.x) + "px");
      stick.ring.classList.toggle("hint-below", stick.y < stick.radius + 51);
    } else {
      input.touchAiming = true;
      input.touchFireTap = !g.touchAutoAttack();
      if (!portrait) stick.ring.style.setProperty("--label-offset", Math.min(0,g.viewW - 46 - stick.x) + "px");
      stick.ring.classList.toggle("hint-below", stick.y < stick.radius + 55);
      // 点按时直接朝按下处射击；开始拖动后按相对摇杆位移瞄准。
      const head = g.run.segs[0];
      const dx = stick.x - (head.x - g.cam.x) * g.zoom - g.viewW / 2;
      const dy = stick.y - (head.y - g.cam.y) * g.zoom - g.viewH / 2;
      input.mouseAim = false;
      if (Math.hypot(dx, dy) > 2) input.touchAim = Math.atan2(dy, dx);
    }
    // 落指即重排，拖动期间不必逐次读取布局。
    g.hints.place(g);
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
      input.moveStick(dx * scale / stick.radius, dy * scale / stick.radius);
    } else {
      if (scale) input.touchAim = Math.atan2(dy, dx);
    }
  });
  const end = (e: PointerEvent) => {
    const stick = owner(e.pointerId);
    if (stick) release(stick, e.type !== "pointerup");
  };
  app.addEventListener("pointerup", end);
  app.addEventListener("pointercancel", end);
  app.addEventListener("lostpointercapture", end);
}

/** 状态标识贴在浮动圆环外面，让拇指按着中心时仍能看清蓄力进度和释放条件。 */
export function drawStickStatus(g: Game): void {
  const root = document.getElementById("stick")!;
  const label = document.getElementById("stickStatus")!;
  const c = g.coil.s;
  drawCoilButton(g);
  let mode = "move", text = "";
  if (g.input.stickMode === "boost" && c.phase === "idle") {
    mode = g.dashHeld ? "boost" : "drained";
    text = g.dashHeld ? "加速中" : "能量恢复中";
  }
  if (label.textContent !== text) label.textContent = text;
  if (root.dataset.mode !== mode) root.dataset.mode = mode;
}

/** 收拢不等于可以发射。方向指示和实战共用同一阈值，回中可安全松手。 */
function drawCoilButton(g: Game) {
  const btn = document.getElementById("coilBtn")!;
  const hint = document.getElementById("coilStatus")!;
  const s = g.coil.s;
  const aiming = g.input.touchCoilAngle !== null;
  const held = !!btn.dataset.held;
  const charging = held && g.input.coiling && (s.phase === "gather" || s.phase === "hold");
  const ready = charging && strikeReady(s);
  const mode = s.phase === "broken" || (s.phase === "idle" && s.hp < COIL.startMin)
    ? "drained" : ready ? "ready" : held ? "charge" : "idle";
  const text = !held ? "" : mode === "drained" ? "护盾恢复中" : ready
    ? aiming ? "松手冲刺" : btn.hasAttribute("data-aimed") ? "松手取消" : "拖动选向" : "按住蓄力";
  if (hint.textContent !== text) hint.textContent = text;
  if (btn.dataset.mode !== mode) btn.dataset.mode = mode;
  if (held) {
    btn.style.setProperty("--charge", Math.min(100, Math.round(s.heldT * 100 / COIL.holdTime)) + "%");
    btn.classList.toggle("directed", aiming);
    if (aiming) {
      btn.dataset.aimed = "true";
      btn.style.setProperty("--direction", g.input.touchCoilAngle + "rad");
    }
  } else if (btn.style.length) {
    delete btn.dataset.aimed;
    btn.classList.remove("directed");
    btn.style.removeProperty("--charge");
    btn.style.removeProperty("--direction");
  }
}
