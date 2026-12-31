import { waveLabel } from "../config/campaign";
import { SNAKES, type SnakeId } from "../config/snakes";
import { guardDialogClick } from "../engine/input";
import { STAGES, type Checkpoint } from "../save/expedition";
import { playBayMotion } from "./bayMotion";
import { closeGameDialog, showGameDialog } from "./gameDialog";
import { bayIcon } from "./launchBay";

/** 保留机库、模式抽屉或难度页原位，确认前不改动任何进度。 */
export function openCampaignRestart(trigger: HTMLButtonElement, point: Checkpoint, pilot: SnakeId, restart: () => boolean) {
  if (document.querySelector(".restart-dialog")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "panel restart-dialog";
  dialog.setAttribute("aria-labelledby","restart-title");
  dialog.setAttribute("aria-describedby","restart-info");
  const current = point.stage === "wave" ? "波次 "+waveLabel(point.run.wave) : STAGES[point.stage];
  dialog.innerHTML = `
    <h2 id="restart-title">${bayIcon("restart")}重新开始主线？</h2>
    <div id="restart-info">
      <p>放弃<b>${SNAKES[point.run.char].name} · ${current}</b>的进度和未结算奖励，使用<b>${SNAKES[pilot].name}</b>从 1-1 出发。</p>
      <p>保留蛇魂、进化、武器研发、芯片等全部局外养成和无尽进度。</p>
    </div>
    <div role="alert"></div>
    <footer><button type="button" class="alt" autofocus>取消</button>
      <button type="button" class="restart-confirm">放弃本局并重开</button></footer>`;
  guardDialogClick(dialog);
  const overlay = document.getElementById("overlay")!;
  const [cancel,confirm] = dialog.querySelectorAll("button");
  const close = () => closeGameDialog(dialog);
  cancel.onclick = close;
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); close(); }
  };
  confirm.onclick = () => {
    if (!dialog.hasAttribute("open") || confirm.disabled) return;
    confirm.disabled = true;
    if (restart()) close();
    else dialog.querySelector("[role=alert]")!.textContent = "进度已变化或无法更新存档。请取消后刷新页面再试。";
  };
  dialog.addEventListener("close", () => {
    if (dialog.classList.contains("inline-modal")) overlay.inert = false;
    dialog.remove();
    if (trigger.isConnected) trigger.focus({preventScroll:true});
  }, {once:true});
  document.getElementById("app")!.append(dialog);
  showGameDialog(dialog);
  if (dialog.classList.contains("inline-modal")) overlay.inert = true;
  playBayMotion(dialog,[{opacity:0,transform:"translateY(10px)"},{opacity:1,transform:"none"}],160);
}
