import { Game } from "./engine/Game";

const game = new Game();
game.boot().catch((err) => {
  const overlay = document.getElementById("overlay");
  if (overlay) {
    overlay.classList.remove("hidden");
    overlay.innerHTML = `<div class="panel"><h2>启动失败</h2><div class="sub">${String(err)}</div></div>`;
  }
});
