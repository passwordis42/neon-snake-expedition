import { closeGameDialog, showGameDialog } from "./gameDialog";
import { bayIcon } from "./launchBay";

const groups = {
  lab:    { title: "机库整备", icon: "tools", actions: ["meta", "labTab"] },
  mode:   { title: "远征模式", icon: "compass", actions: ["daily", "endlessHome", "range", "trial"] },
  record: { title: "个人档案", icon: "archive", actions: ["codex", "achs"] },
  skills: { title: "技能", icon: "info", actions: [] },
} as const;

export function bayShortcuts(unread: number) {
  return `<nav class="bay-shortcuts" aria-label="机库功能">${(["lab","mode","record"] as const).map(key => {
    const { icon, title } = groups[key];
    const hint = key === "lab" && unread ? `<i class="bay-unread" aria-label="${unread} 枚新芯片"></i>` : "";
    return `<button class="bay-toggle" data-act="bayGroup" data-group="${key}" data-arg="${key}"
      aria-haspopup="dialog">${bayIcon(icon)}${title}${hint}</button>`;
  }).join("")}</nav>`;
}

/** 直接使用机库已有控件，保留协议、解锁状态、续局条件以及所有事件处理。 */
export function openBaySheet(panel: HTMLElement, key: string) {
  if (!Object.hasOwn(groups, key) || panel.querySelector(".bay-sheet")) return;
  const trigger = panel.querySelector<HTMLButtonElement>(`.bay-toggle[data-group="${key}"]`);
  if (!trigger?.offsetWidth) return;
  const group = groups[key as keyof typeof groups];
  const heading = key === "skills" ? panel.querySelector(".identity b")!.textContent : group.title;
  const sheet = document.createElement("dialog");
  sheet.className = "bay-sheet";
  sheet.dataset.group = key;
  sheet.setAttribute("aria-labelledby", "bay-heading");
  sheet.innerHTML = `<section class="bay-drawer">
    <header>${bayIcon(group.icon)}<h2 id="bay-heading">${heading}</h2>
      <button class="bay-close" data-act="bayClose" type="button" aria-label="关闭" autofocus>${bayIcon("close")}</button>
    </header>
    <div class="bay-content"></div>
  </section>`;
  const body = sheet.querySelector<HTMLElement>(".bay-content")!;
  const slots = new Map<Comment, HTMLElement>();
  function move(selector: string, into = body) {
    for (const el of panel.querySelectorAll<HTMLElement>(selector)) {
      const slot = document.createComment("bay");
      el.replaceWith(slot);
      slots.set(slot, el);
      into.append(el);
    }
  }
  if (key === "skills") move("#snakeSummary .spec-line");
  if (key === "mode") {
    move(".bay-protocol");
    move(".heat-capsule");
  }
  if (group.actions.length) {
    const nav = document.createElement("nav");
    nav.className = "bay-nav";
    body.append(nav);
    for (const act of group.actions) move(`.bay-nav [data-act="${act}"]`, nav);
  }
  if (key === "record") {
    move(".menu-foot");
    move('[data-act="newGame"]');
  }
  if (key === "mode") move('[data-act="exitTrial"]');
  panel.append(sheet);
  sheet.onclick = e => { if (e.target === sheet) closeGameDialog(sheet); };
  sheet.onkeydown = e => {
    e.stopPropagation();
    if (e.code === "Escape") { e.preventDefault(); closeGameDialog(sheet); }
  };
  sheet.onclose = () => {
    for (const [slot, el] of slots) slot.replaceWith(el);
    sheet.remove();
    trigger.focus({preventScroll:true});
  };
  showGameDialog(sheet);
}
