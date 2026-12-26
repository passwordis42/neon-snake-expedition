import type { Line } from "../gameplay/dispatch";

function escapeText(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function dispatchHtml(lines: readonly Line[]): string {
  if (!lines.length) return "";
  return `<div class="dispatch" aria-label="九号线通讯">${lines.map(({speaker, text}) =>
    `<div class="transmission" data-channel="${speaker === "敌台" ? "enemy" : speaker === "调度台" ? "command" : speaker === "机务" ? "crew" : "pilot"}"><b>${escapeText(speaker)}</b><span>${escapeText(text)}</span></div>`
  ).join("")}</div>`;
}

export function showDispatch(line?: Line, urgent = false): void {
  const hud = document.getElementById("battleDispatch");
  if (!hud || (!line && hud.hidden)) return;
  hud.classList.toggle("urgent", urgent);
  hud.innerHTML = line ? dispatchHtml([line]) : "";
  hud.hidden = !line;
}
