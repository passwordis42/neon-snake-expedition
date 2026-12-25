import { showGameDialog, closeGameDialog } from "../ui/gameDialog";
import type { Game } from "./Game";
import { Input, guardDialogClick } from "./input";
import { createCoil, strikeReady, tickCoil } from "../gameplay/coil";
import { TutorialArt } from "./touchTutorialArt";
import "../styles/touchTutorial.css";

const KEY = "neonSnakeArmed_dualStick_v1";
const stages = {
  move:   [1, "左手移动", "按住左半屏，朝任意方向拖动。"],
  aim:    [2, "右手瞄准", "左手保持移动，同时滑动右半屏瞄准。"],
  boost:  [3, "推满加速", "左拇指向外推到黄圈边缘，保持片刻。"],
  center: [4, "回到圆心", "沿虚线滑回绿色圆心，停住别松手。"],
  charge: [4, "盘踞蓄力", "按住圆心，等蓄力环充满。"],
  launch: [5, "推出冲刺", "左手朝想去的方向推满。抬手会取消。"],
  done:   [5, "训练完成", "左杆回中蓄力，推满冲刺。右杆按住圆心，缓行连击。"],
} as const;

export type LessonStage = keyof typeof stages;
export type PracticeStick = { id: number | null; x: number; y: number; dx: number; dy: number };
function stick(): PracticeStick { return { id: null, x: 0, y: 0, dx: 0, dy: 0 }; }

/** 练习使用独立输入和盘踞状态机。真正的波次在教学退出后才开始。 */
export class TouchTutorial {
  private remembered?: boolean;
  private lesson?: Lesson;

  get learned() {
    if (this.remembered !== undefined) return this.remembered;
    try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
  }
  forget() {
    this.remembered = false;
    try { localStorage.removeItem(KEY); } catch { /* 无存储权限时只在本次会话生效 */ }
  }
  get active() { return !!this.lesson; }
  get practice() { return !!this.lesson?.practice; }
  step(dt: number) { this.lesson?.step(dt); }
  resetPointers() { this.lesson?.resetPointers(); }
  close() {
    this.lesson?.dispose();
    this.lesson = undefined;
  }

  open(g: Game, practice = false) {
    if (this.active || g.range) return;
    g.clearCombatInput();
    this.lesson = new Lesson(g, practice, completed => {
      if (!practice || completed) {
        this.remembered = true;
        try { localStorage.setItem(KEY, "1"); } catch { /* 不阻止开战 */ }
      }
      this.close();
      if (!practice) g.startWave();
    });
  }
}

class Lesson {
  private readonly dialog = document.createElement("dialog");
  private readonly move = stick();
  private readonly aim = stick();
  private readonly input = new Input();
  private readonly art: TutorialArt;
  private readonly cancel = new AbortController();
  private coil = createCoil();
  private stage: LessonStage = "move";
  private elapsed = 0;
  private boosted = 0;
  private angle = 0;
  private heading = 0;

  constructor(private readonly g: Game, readonly practice: boolean, finish: (completed: boolean) => void) {
    const dialog = this.dialog;
    dialog.className = "touch-lesson";
    dialog.setAttribute("aria-labelledby", "lesson-title");
    dialog.innerHTML = `
      <canvas aria-hidden="true"></canvas>
      <div class="lesson-safe">
        <div class="lesson-meter"><b>双指训练</b><span></span><div>${"<i></i>".repeat(5)}</div></div>
        <div class="lesson-copy" aria-live="polite">
          <h2 id="lesson-title" autofocus tabindex="-1"></h2><p></p>
        </div>
        <button type="button" class="alt lesson-leave">${practice ? "返回设置" : "跳过教学"}</button>
        <div class="lesson-footer"><b>左手 · 移动</b><span>练习期间不计时、不消耗资源</span><b>右手 · 瞄准</b></div>
        <button type="button" class="lesson-finish" hidden>${practice ? "完成练习" : "开始战斗"}</button>
      </div>`;
    guardDialogClick(dialog);
    const leave = dialog.querySelector<HTMLButtonElement>(".lesson-leave")!;
    leave.onclick = () => finish(false);
    dialog.querySelector<HTMLButtonElement>(".lesson-finish")!.onclick = () => finish(true);
    dialog.oncancel = e => e.preventDefault();
    window.addEventListener("keydown", e => e.stopImmediatePropagation(), { capture: true, signal: this.cancel.signal });
    document.getElementById("app")!.append(dialog);
    showGameDialog(dialog);
    this.art = new TutorialArt(g, dialog.querySelector("canvas")!);
    this.setStage("move");
    this.bind();
    this.step(0);
  }

  dispose() {
    this.cancel.abort();
    closeGameDialog(this.dialog);
    this.dialog.remove();
  }

  private setStage(stage: LessonStage) {
    this.stage = stage;
    this.elapsed = 0;
    const [index, title, hint] = stages[stage];
    const dialog = this.dialog;
    dialog.dataset.stage = stage;
    dialog.querySelector("h2")!.textContent = title;
    dialog.querySelector("p")!.textContent = hint;
    dialog.querySelector(".lesson-meter span")!.textContent = "0" + index + " / 05";
    dialog.querySelectorAll("i").forEach((el, n) => el.classList.toggle("lit", n < index));
    if (stage === "done") {
      dialog.querySelector<HTMLButtonElement>(".lesson-leave")!.hidden = true;
      dialog.querySelector<HTMLButtonElement>(".lesson-finish")!.hidden = false;
    }
    if (stage !== "move" && stage !== "charge") this.g.audio.confirm();
  }

  resetPointers() {
    this.input.clearAll();
    for (const s of [this.move, this.aim]) {
      if (s.id !== null && this.dialog.hasPointerCapture?.(s.id)) this.dialog.releasePointerCapture?.(s.id);
      s.id = null;
    }
    this.coil = createCoil();
    this.boosted = 0;
    if (this.stage === "charge" || this.stage === "launch" || this.stage === "center") this.setStage("boost");
  }

  private bind() {
    const dialog = this.dialog;
    const owner = (id: number) => this.move.id === id ? this.move : this.aim.id === id ? this.aim : null;
    dialog.onpointerdown = e => {
      if ((e.target as Element).closest("button") || this.stage === "done") return;
      const s = e.clientX < this.g.viewW / 2 ? this.move : this.aim;
      if (s.id !== null) return;
      e.preventDefault();
      try { dialog.setPointerCapture?.(e.pointerId); } catch { /* 部分内置浏览器仅支持隐式捕获 */ }
      Object.assign(s, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
      if (s === this.move) this.input.beginMoveStick();
    };
    dialog.onpointermove = e => {
      const s = owner(e.pointerId);
      if (!s || this.stage === "done") return;
      const x = e.clientX - s.x, y = e.clientY - s.y;
      const length = Math.hypot(x, y);
      const scale = length <= 5 ? 0 : 1 / Math.max(this.art.radius, length);
      s.dx = x * scale;
      s.dy = y * scale;
      if (s === this.move) {
        this.input.moveStick(s.dx, s.dy);
        if (length > 5) this.heading = Math.atan2(y, x);
        if (this.stage === "move" && this.input.desiredHeading() !== null) this.setStage("aim");
      } else if (length > 5) {
        this.angle = Math.atan2(y, x);
        if (this.stage === "aim" && this.input.stickActive && this.input.desiredHeading() !== null) this.setStage("boost");
      }
    };
    const release = (e: PointerEvent) => {
      const s = owner(e.pointerId);
      if (!s) return;
      s.id = null;
      if (s === this.move) {
        this.input.endMoveStick(e.type !== "pointerup" || this.stage !== "launch");
        // 推出后立刻抬指也要保留这次冲刺，等下一帧按正式逻辑消费。
        if (this.stage === "center") this.setStage("boost");
        this.boosted = 0;
      }
    };
    dialog.onpointerup = dialog.onpointercancel = dialog.onlostpointercapture = release;
  }

  step(dt: number) {
    if (document.hidden) return;
    this.elapsed += dt;
    const input = this.input;
    if (this.stage === "boost") {
      this.boosted = input.dashing ? this.boosted + dt : 0;
      if (this.boosted >= 0.12) this.setStage("center");
    }
    if (this.stage === "center" || this.stage === "charge" || this.stage === "launch") {
      input.tickMoveStick(dt);
      const push = input.takeStickStrike();
      this.coil.hp = 1; // 练习允许无限次尝试。
      const event = tickCoil(this.coil, input.coiling, dt, 3, input.coilPressed, 1,
        input.coiling ? "normal" : push === null ? "cancel" : "push");
      input.coilPressed = false;
      if (event === "strike" && push !== null) {
        this.heading = push;
        this.setStage("done");
      } else if (input.coiling) {
        if (this.stage === "center") this.setStage("charge");
        if (this.stage === "charge" && strikeReady(this.coil)) this.setStage("launch");
      } else if (this.stage !== "center") {
        this.coil = createCoil();
        this.setStage("boost");
      }
    }
    this.art.draw(this.stage, this.elapsed, dt, this.move, this.aim, this.heading, this.angle, this.coil, input.dashing);
  }
}
