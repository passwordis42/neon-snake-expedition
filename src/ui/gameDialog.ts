/** 部分内置浏览器能创建 dialog，却缺少原生模态层。仍保留教程、转场和选项的退出按钮。 */
export function showGameDialog(dialog: HTMLDialogElement): void {
  if (dialog.hasAttribute("open")) return;
  if (typeof dialog.showModal === "function" && typeof dialog.close === "function") {
    try { dialog.showModal(); return; } catch { /* WebView 禁用原生模态层 */ }
  }
  const veil = document.createElement("div");
  veil.className = "dialog-veil";
  dialog.before(veil);
  dialog.setAttribute("open", "");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.classList.add("inline-modal");
  dialog.addEventListener("close", () => veil.remove(), { once:true });
  dialog.querySelector<HTMLElement>("[autofocus],button")?.focus({preventScroll:true});
}

export function closeGameDialog(dialog?: HTMLDialogElement | null): void {
  if (!dialog?.hasAttribute("open")) return;
  if (!dialog.classList.contains("inline-modal")) return dialog.close();
  dialog.removeAttribute("open");
  dialog.dispatchEvent(new Event("close"));
}
