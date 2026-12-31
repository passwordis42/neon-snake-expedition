import { RESTART } from "../config/segments";
import { guardDialogClick } from "../engine/input";
import { repairCostOf } from "../gameplay/r4";
import { BAY } from "../gameplay/repairBay";
import { closeGameDialog, showGameDialog } from "./gameDialog";
import { svgIcon } from "./icons";

export function openRepairRules(trigger: HTMLButtonElement, delay: number, reduceMotion: boolean) {
  if (document.querySelector(".repair-rules[open]")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "panel repair-rules";
  dialog.setAttribute("aria-labelledby", "repair-title");
  guardDialogClick(dialog);
  dialog.innerHTML = `
    <header><h2 id="repair-title">${svgIcon("repair", 26)}修复规则</h2>
      <button type="button" class="alt" autofocus>返回战报</button>
    </header>
    <div class="repair-body" tabindex="0">
      <dl>
        <div><dt>回盾等待</dt><dd>${Number(delay.toFixed(2))} 秒</dd></div>
        <div><dt>武器与辅助重启</dt><dd>${Math.round(RESTART.weapon*100)}%</dd></div>
        <div><dt>终极武器重启</dt><dd>${Math.round(RESTART.ultimate*100)}%</dd></div>
      </dl>
      <p>各节先扣盾，再扣血。停止受击后独立回盾，再次受击会重新计时。</p>
      <p>耐久归零时，普通节和重甲节会脱落，装备会停机。把装备修到上方对应的耐久比例，就能重新启动。</p>
      <dl class="repair-methods">
        <div><dt>苹果</dt><dd>先补蛇头，剩余治疗量优先重启停机装备，再修受损装备、重甲节和普通节。</dd></div>
        <div><dt>修复无人机</dt><dd>优先修蛇头，其次是停机装备和受损蛇身。升级为双机后可同时修两处。</dd></div>
        <div><dt>中央补给站</dt><dd>进入「维修与芯片」一键修满现有各节并重启装备。费用按损伤和热度计算，${repairCostOf(1,0)} 金起。</dd></div>
        <div><dt>首领维修台</dt><dd>在绿圈内盘踞 ${BAY.hold} 秒，消耗 ${BAY.gold} 金，金币不足时消耗 ${BAY.ult}% 大招能量。留在圈内修复武器和辅助，优先重启武器。</dd></div>
      </dl>
    </div>`;

  const close = () => closeGameDialog(dialog);
  dialog.querySelector("button")!.onclick = close;
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); close(); }
  };
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close();
  };
  const panel = trigger.closest<HTMLElement>(".settle-panel")!;
  dialog.addEventListener("close", () => {
    dialog.remove();
    panel.inert = false;
    if (trigger.isConnected) trigger.focus({ preventScroll:true });
  }, { once:true });
  document.getElementById("app")!.append(dialog);
  showGameDialog(dialog);
  // 在内置浏览器的非原生弹层中，也不能穿透到同蛇再来一局。
  panel.inert = true;
  if (!reduceMotion && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    dialog.animate?.([{opacity:0,transform:"translateY(10px)"},{opacity:1,transform:"none"}],
      {duration:160,easing:"ease-out"});
  }
}
