import { showGameDialog, closeGameDialog } from "./gameDialog";
import { developerModeEnabled, disableDeveloperMode, enableDeveloperMode } from "../gameplay/developerMode";
import { guardDialogClick } from "../engine/input";
import { svgIcon } from "./icons";

export function developerSetting(): string {
  const enabled = developerModeEnabled();
  return `<div class="set-row developer-row">
    <span>开发者模式<small aria-live="polite">${enabled ? "已开启 · 测试场全开放，首页可试玩全解锁远征" : "已关闭 · 测试场仅开放已解锁武器"}</small></span>
    <button class="${enabled ? "set-on" : "alt"}" data-act="setDeveloper" aria-pressed="${enabled}">${enabled ? "关闭" : "开启"}</button>
  </div>`;
}

export function toggleDeveloperMode(): void {
  const row = document.querySelector<HTMLElement>(".settings-panel .developer-row");
  if (!row || document.querySelector(".developer-dialog[open]")) return;
  const refresh = () => {
    row.outerHTML = developerSetting();
    document.querySelector<HTMLButtonElement>(".developer-row button")?.focus({ preventScroll: true });
  };
  if (developerModeEnabled()) {
    disableDeveloperMode();
    refresh();
    return;
  }

  const dialog = document.createElement("dialog");
  guardDialogClick(dialog);
  dialog.className = "panel developer-dialog";
  dialog.setAttribute("aria-labelledby","developer-title");
  dialog.innerHTML = `<form method="dialog" autocomplete="off">
    <h2 id="developer-title">${svgIcon("lock", 23)}开启开发者模式</h2>
    <p class="sub">验证后可测试所有武器和天赋，并在首页进入全解锁远征。仅在本标签页生效，试玩进度独立。</p>
    <input type="password" autofocus aria-label="开发者密码" placeholder="请输入开发者密码" maxlength="128"
      autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" aria-describedby="developer-error">
    <div id="developer-error" role="alert"></div>
    <div class="developer-actions"><button type="button" class="alt">取消</button><button type="submit">验证并开启</button></div>
  </form>`;

  const input = dialog.querySelector("input")!;
  const error = dialog.querySelector<HTMLElement>("#developer-error")!;
  const submit = dialog.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const open = () => dialog.hasAttribute("open") && dialog.isConnected && row.isConnected;
  const reject = (message: string) => {
    input.readOnly = false;
    input.value = "";
    error.textContent = message;
    input.setAttribute("aria-invalid","true");
    input.focus();
  };
  input.oninput = () => { error.textContent = ""; input.removeAttribute("aria-invalid"); };
  // 密码输入不触发暂停、静音、战术键等全局快捷键。Esc 仍由原生弹窗处理。
  dialog.onkeydown = e => e.stopPropagation();
  dialog.addEventListener("close", () => { input.value = ""; dialog.remove(); }, { once:true });
  dialog.querySelector("button")!.onclick = () => closeGameDialog(dialog);
  dialog.querySelector("form")!.onsubmit = async e => {
    e.preventDefault();
    if (submit.disabled) return;
    if (!input.value) return reject("请输入密码");
    submit.disabled = input.readOnly = true;
    submit.textContent = "验证中…";
    try {
      const ok = await enableDeveloperMode(input.value, open);
      if (!open()) return;
      if (ok) {
        closeGameDialog(dialog);
        refresh();
      } else reject("密码错误，请重新输入");
    } catch {
      if (open()) reject("无法验证，请使用 HTTPS 并允许浏览器存储");
    } finally {
      input.value = "";
      submit.disabled = input.readOnly = false;
      submit.textContent = "验证并开启";
    }
  };
  row.after(dialog);
  showGameDialog(dialog);
}
