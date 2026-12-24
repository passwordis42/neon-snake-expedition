import { Game } from "./engine/Game";

const game = new Game();
const app = document.getElementById("app")!;

// 浏览器工具栏伸缩时，布局视口可能不变。只更新容器，画布和所有面板共用它的实际尺寸。
function syncVisibleHeight(): void {
  const height = Math.floor(Math.min(window.innerHeight, window.visualViewport?.height || window.innerHeight));
  if (height <= 0 || app.style.getPropertyValue("--visible-height") === height + "px") return;
  app.style.setProperty("--visible-height", height + "px");
  if (typeof ResizeObserver === "undefined" && game.engineReady) game.resize();
}
syncVisibleHeight();
window.visualViewport?.addEventListener("resize", syncVisibleHeight);
window.addEventListener("resize", syncVisibleHeight);
window.addEventListener("pageshow", syncVisibleHeight);

// 动态视口或安全区单独变化时，也要重算镜头为触控按钮留出的空间。
if (typeof ResizeObserver !== "undefined") {
  const viewport = new ResizeObserver(() => {
    if (!game.engineReady) return;
    if (game.viewW !== app.clientWidth || game.viewH !== app.clientHeight) game.resize();
    else game.camPadStale = true;
  });
  viewport.observe(app);
  viewport.observe(document.getElementById("touch")!);
}

game.boot().catch((err) => {
  const overlay = document.getElementById("overlay");
  if (overlay) {
    overlay.classList.remove("hidden");
    overlay.innerHTML = `<div class="panel"><h2>启动失败</h2><div class="sub">${String(err)}</div></div>`;
  }
});
