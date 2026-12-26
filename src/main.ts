import { Game } from "./engine/Game";
import { developerModeEnabled, rangeUrl, restoreDeveloperMode, trialUrl } from "./gameplay/developerMode";
import { SAVE_KEY_V2, SAVE_KEY_V3 } from "./save/migrate";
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
  const search = new URLSearchParams(location.search);
  const requested = search.get("range") === "1";
  const trial = !requested && search.get("trial") === "1" && developerModeEnabled();
  if (search.has("trial") && !trial) history.replaceState(history.state, "", requested ? rangeUrl(true) : trialUrl(false));
  const range = requested ? new (await import("./engine/weaponRange")).WeaponRange() : null;
  game = new Game(range, trial);

  // 旧页面从往返缓存中恢复时，重新读取已验证权限和最新的永久解锁记录。
  window.addEventListener("pageshow", async e => {
    if (!e.persisted) return;
    await restoreDeveloperMode();
    if (game.trial && !developerModeEnabled()) return location.replace(trialUrl(false));
    if (game.range) return location.reload();
    if (!game.trial && document.querySelector(".menu-panel")) game.showMenu();
    const row = document.querySelector(".developer-row");
    if (row && !game.trial) row.outerHTML = developerSetting();
  });
  window.addEventListener("storage", e => {
    if (game.range && !developerModeEnabled() && e.storageArea === localStorage &&
        (e.key === null || e.key === SAVE_KEY_V2 || e.key === SAVE_KEY_V3)) location.reload();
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
