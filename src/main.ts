import { Game } from "./engine/Game";
import { developerModeEnabled, rangeUrl, restoreDeveloperMode } from "./gameplay/developerMode";
import { developerSetting } from "./ui/developerMode";

let game: Game;
const app = document.getElementById("app")!;

// 浏览器工具栏伸缩时，布局视口可能不变。只更新容器，画布和所有面板共用它的实际尺寸。
function syncVisibleHeight(): void {
  const height = Math.floor(Math.min(window.innerHeight, window.visualViewport?.height || window.innerHeight));
  if (height <= 0 || app.style.getPropertyValue("--visible-height") === height + "px") return;
  app.style.setProperty("--visible-height", height + "px");
  if (typeof ResizeObserver === "undefined" && game?.engineReady) game.resize();
}
syncVisibleHeight();
window.visualViewport?.addEventListener("resize", syncVisibleHeight);
window.addEventListener("resize", syncVisibleHeight);
window.addEventListener("pageshow", syncVisibleHeight);

// 动态视口或安全区单独变化时，也要重算镜头为触控按钮留出的空间。
if (typeof ResizeObserver !== "undefined") {
  const viewport = new ResizeObserver(() => {
    if (!game?.engineReady) return;
    if (game.viewW !== app.clientWidth || game.viewH !== app.clientHeight) game.resize();
    else game.camPadStale = true;
  });
  viewport.observe(app);
  viewport.observe(document.getElementById("touch")!);
}

async function boot(): Promise<void> {
  await restoreDeveloperMode();
  const requested = new URLSearchParams(location.search).get("range") === "1";
  if (requested && !developerModeEnabled()) history.replaceState(history.state, "", rangeUrl(false));
  const range = requested && developerModeEnabled() ? new (await import("./engine/weaponRange")).WeaponRange() : null;
  game = new Game(range);

  // 历史页面可能恢复自往返缓存，不能沿用缓存时的开发者状态。
  window.addEventListener("pageshow", async e => {
    if (!e.persisted) return;
    if (game.range) {
      if (!developerModeEnabled()) location.replace(rangeUrl(false));
      return;
    }
    await restoreDeveloperMode();
    if (document.querySelector(".menu-panel") && !!document.querySelector(".range-entry") !== developerModeEnabled()) {
      game.showMenu();
    }
    const row = document.querySelector(".developer-row");
    if (row) row.outerHTML = developerSetting();
  });
  await game.boot();
}

boot().catch((err) => {
  const overlay = document.getElementById("overlay");
  if (overlay) {
    overlay.classList.remove("hidden");
    overlay.innerHTML = `<div class="panel"><h2>启动失败</h2><div class="sub">${String(err)}</div></div>`;
  }
});
