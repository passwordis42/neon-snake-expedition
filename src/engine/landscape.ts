import type { Game } from "./Game";
import { guardDialogClick } from "./input";
import "../styles/landscape.css";

// 一些浏览器只有只读的方向信息。即使支持 lock，也可能只允许在全屏中调用。
const orientation = () => screen.orientation as (ScreenOrientation & {
  lock?: (direction: "landscape") => Promise<void>;
}) | undefined;

function portrait(g: Game) {
  // 只读 resize 已更新的值。每帧不重新测量画布，也不影响窄窗口的桌面玩家。
  return g.viewW < g.viewH && document.documentElement.classList.contains("touch-ui");
}

export class LandscapeMode {
  blocked = false;
  private dialog?: HTMLDialogElement;
  private pending = false;
  private failed = false;
  private session = 0;
  private ownsLock = false;
  private ownsFullscreen = false;
  private overAnimation = false;

  constructor() {
    // 转场的键盘监听器在捕获阶段工作，不能让方向提示下的按键跳过转场。
    window.addEventListener("keydown", e => {
      if (this.blocked) e.stopImmediatePropagation();
    }, true);
    document.addEventListener("fullscreenchange", () => {
      if (this.ownsFullscreen && !document.fullscreenElement) this.resetNative();
      if (this.blocked) this.bringToFront();
    });
  }

  /** 只由真实操作发起。权限请求、自动旋转和游戏时钟互不等待。 */
  async request(g: Game): Promise<void> {
    const axis = orientation();
    if (!portrait(g) || this.pending || !axis?.lock || navigator.userActivation?.isActive === false) return;
    const id = ++this.session;
    this.pending = true;
    this.failed = false;
    this.updateAction();
    try {
      const root = document.documentElement;
      if (!document.fullscreenElement && document.fullscreenEnabled && root.requestFullscreen) {
        await root.requestFullscreen();
        // 请求期间玩家可能已经返回机库。只退出本次申请的全屏。
        if (id !== this.session) {
          if (!this.pending && !this.ownsFullscreen && document.fullscreenElement === root) {
            await document.exitFullscreen();
          }
          return;
        }
        this.ownsFullscreen = document.fullscreenElement === root;
      }
      await axis.lock("landscape");
      if (id === this.session) this.ownsLock = true;
      else if (!this.pending && !this.ownsLock) axis.unlock();
    } catch {
      if (id === this.session) this.failed = true;
    } finally {
      if (id === this.session) {
        this.pending = false;
        this.updateAction();
      }
    }
  }

  /** 方向暂挂不修改 play / pause 等原状态，也不提交合体或跳过地图转场。 */
  sync(g: Game): boolean {
    const animation = g.flight.active || g.assembly.active;
    const onField = !!g.run && (g.state === "play" || g.state === "cutin" || animation || !!g.range);
    const block = (onField || g.touchTutorial.active) && portrait(g);
    if (block !== this.blocked) {
      this.blocked = block;
      g.clearCombatInput();
      g.camPadStale = true;
      if (!g.range) g.syncTouchChrome();
      if (block) {
        this.dialog = this.createDialog(g);
        this.updateAction();
        this.bringToFront();
      } else this.hide();
    } else if (block && animation && !this.overAnimation) {
      // 同一帧里出发后才创建转场的原生 dialog，确保方向提示仍在最上层。
      this.bringToFront();
    }
    this.overAnimation = animation;
    return block;
  }

  release(): void {
    this.hide();
    this.resetNative();
  }

  private resetNative(): void {
    this.session++;
    this.failed = this.pending = false;
    if (this.ownsLock) {
      this.ownsLock = false;
      try { orientation()?.unlock(); } catch { /* 浏览器可能已随退出全屏解锁 */ }
    }
    if (this.ownsFullscreen && document.fullscreenElement === document.documentElement) {
      void document.exitFullscreen().catch(() => {});
    }
    this.ownsFullscreen = false;
    this.updateAction();
  }

  private hide(): void {
    this.blocked = false;
    this.dialog?.close();
    this.dialog?.remove();
    this.dialog = undefined;
  }

  private bringToFront(): void {
    const dialog = this.dialog;
    if (!dialog) return;
    if (dialog.open) dialog.close();
    dialog.showModal();
  }

  private updateAction(): void {
    if (!this.dialog) return;
    const button = this.dialog.querySelector<HTMLButtonElement>(".landscape-auto")!;
    button.hidden = !orientation()?.lock;
    button.disabled = this.pending;
    button.textContent = this.pending ? "正在切换…" : this.failed ? "重试自动横屏" :
      document.fullscreenEnabled && !document.fullscreenElement ? "全屏横玩" : "自动横屏";
    this.dialog.querySelector(".landscape-hint")!.textContent = this.failed
      ? "浏览器未能自动转屏。请关闭方向锁，手动横握手机。"
      : "如果画面没有旋转，请关闭手机的方向锁。";
  }

  private createDialog(g: Game) {
    const dialog = document.createElement("dialog");
    dialog.className = "landscape-guide";
    dialog.setAttribute("aria-labelledby", "landscape-title");
    dialog.setAttribute("aria-describedby", "landscape-note");
    guardDialogClick(dialog);
    dialog.oncancel = e => e.preventDefault();
    dialog.innerHTML = `
      <div class="landscape-copy">
        <svg viewBox="0 0 144 104" aria-hidden="true" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <rect x="47" y="5" width="50" height="94" rx="8" stroke="currentColor" stroke-dasharray="4 6" opacity=".35"/>
          <g stroke="var(--cyan)">
            <rect x="20" y="29" width="104" height="50" rx="9" fill="#0c1825"/>
            <path d="M30 47v14m84-14v14"/>
            <path d="M54 54h8l6-10 9 20 6-10h8" stroke="var(--acid)"/>
          </g>
          <path stroke="var(--acid)" d="M35 11Q9 15 8 45m-6-8 6 8 8-7m93 55q26-4 27-34m6 8-6-8-8 7"/>
        </svg>
        <h2 id="landscape-title" tabindex="-1" autofocus>请横握手机</h2>
        <p id="landscape-note">计时已暂停，转到横屏自动继续。</p>
        <p class="landscape-hint" aria-live="polite"></p>
        <button type="button" class="landscape-auto"></button>
        <button type="button" class="alt">${g.touchTutorial.practice ? "返回设置" : g.range ? "退出测试场" : g.run?.daily ? "退出每日挑战" : "返回机库"}</button>
      </div>`;
    dialog.querySelector<HTMLButtonElement>(".landscape-auto")!.onclick = () => void this.request(g);
    dialog.querySelector<HTMLButtonElement>(".alt")!.onclick = () => {
      if (g.touchTutorial.practice) {
        g.touchTutorial.close();
        this.release();
        return;
      }
      if (!g.range) return g.showMenu();
      this.release();
      document.getElementById("rangeExit")?.click();
    };
    document.getElementById("app")!.append(dialog);
    return dialog;
  }
}
