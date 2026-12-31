import { closeGameDialog, showGameDialog } from "./gameDialog";
import { bayIcon } from "./launchBay";
import { bayMotion, playBayMotion } from "./bayMotion";

const groups = {
  lab:    { title: "机库整备", icon: "tools", actions: ["meta", "labTab"] },
  mode:   { title: "模式选择", icon: "compass", actions: ["daily", "endlessHome", "range", "trial"] },
  record: { title: "个人战绩", icon: "archive", actions: ["codex", "achs"] },
} as const;
const tabs = Object.keys(groups) as (keyof typeof groups)[];
type Group = keyof typeof groups | "skills";

export function bayShortcuts(unread: number, archiveButton: string) {
  return `<nav class="bay-shortcuts" aria-label="机库功能">${tabs.map(key => {
    const { icon, title } = groups[key];
    const hint = key === "lab" && unread ? `<i class="bay-unread" aria-label="${unread} 枚新芯片"></i>` : "";
    return `<button class="bay-toggle" data-act="bayGroup" data-group="${key}" data-arg="${key}"
      aria-haspopup="dialog">${bayIcon(icon)}${title}${hint}</button>`;
  }).join("")}${archiveButton}</nav>`;
}

// 抽屉复用机库控件，切回桌面时按原顺序归位。内容区滚动与拖动手柄互不争抢。
function sheetContent(panel: HTMLElement, body: HTMLElement, key: Group) {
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
  else {
    // 移动同一个出击按钮，保留所选机体、锁定状态、存档位置和加载进度。
    if (key === "mode") move(".save-actions .start-btn");
    const nav = document.createElement("nav");
    nav.className = "bay-nav";
    body.append(nav);
    for (const act of groups[key].actions) move(`.menu-actions .bay-nav [data-act="${act}"]`, nav);
    if (key === "record") {
      move(".menu-foot");
      move('[data-act="newGame"]');
    }
    if (key === "mode") {
      move('[data-act="exitTrial"]');
      const setup = document.createElement("section");
      setup.className = "bay-new-run";
      setup.innerHTML = "<h3>新局设置<small>续局沿用原设置</small></h3>";
      body.append(setup);
      move(".bay-protocol", setup);
      move(".heat-capsule", setup);
    }
  }
  return () => {
    for (const [slot, el] of slots) slot.replaceWith(el);
    body.replaceChildren();
  };
}

function bindGrip(grip: HTMLElement, drawer: HTMLElement, dismiss: () => void) {
  let drag: { id: number; y: number; start: number } | undefined;
  const reset = () => {
    drag = undefined;
    const from = drawer.style.transform;
    drawer.style.transform = "";
    if (from) playBayMotion(drawer, [{transform:from}, {transform:"none"}], 195);
  };
  grip.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id:e.pointerId, y:e.clientY, start:e.timeStamp };
    grip.setPointerCapture(e.pointerId);
  };
  grip.onpointermove = e => {
    if (e.pointerId !== drag?.id) return;
    const dy = Math.max(0, e.clientY - drag.y);
    if (bayMotion()) drawer.style.transform = `translateY(${dy}px)`;
  };
  grip.onpointerup = e => {
    if (e.pointerId !== drag?.id) return;
    const dy = e.clientY - drag.y;
    if (dy > 68 || (dy > 28 && dy > (e.timeStamp - drag.start) * .45)) {
      drag = undefined;
      dismiss();
    } else reset();
  };
  grip.onlostpointercapture = () => { if (drag) reset(); };
}

const closing = new WeakMap<HTMLDialogElement, () => void>();
export function closeBaySheet(panel: HTMLElement) {
  const sheet = panel.querySelector<HTMLDialogElement>(".bay-sheet");
  if (sheet) closing.get(sheet)?.();
}

export function openBaySheet(panel: HTMLElement, key: string) {
  if (!(key === "skills" || Object.hasOwn(groups, key)) || panel.querySelector(".bay-sheet")) return;
  const trigger = (id: string) => panel.querySelector<HTMLButtonElement>(`.bay-toggle[data-group="${id}"]`)!;
  if (!trigger(key)?.offsetWidth) return;
  let current = key as Group;
  const skills = key === "skills";
  const sheet = document.createElement("dialog");
  sheet.className = "bay-sheet";
  const title = panel.querySelector(".identity b")!.textContent!;
  const code = panel.querySelector(".unit-code")!.textContent!;
  const label = skills ? `<span class="unit-code">${code}</span><h2>${title}</h2>`
    : `<nav class="bay-tabs" aria-label="机库功能">${tabs.map(tab =>
      `<button type="button" data-section="${tab}">${bayIcon(groups[tab].icon)}${groups[tab].title}</button>`).join("")}</nav>`;
  sheet.innerHTML = `<section class="bay-drawer">
    <div class="bay-grip" aria-hidden="true"></div>
    <header>${label}<button class="bay-close" data-act="bayClose" type="button" aria-label="收起" autofocus>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="m4 8 8 8 8-8" stroke="currentColor" stroke-width="2.3"/></svg>
    </button></header>
    <div class="bay-content"></div>
  </section>`;
  const drawer = sheet.querySelector<HTMLElement>(".bay-drawer")!;
  const body = sheet.querySelector<HTMLElement>(".bay-content")!;
  const buttons = [...sheet.querySelectorAll<HTMLButtonElement>("[data-section]")];
  let restore: (() => void) | undefined;
  let leaving = false;
  function select(next: Group) {
    if (leaving || (restore && next === current)) return;
    const direction = next === "skills" || current === "skills" ? 0 : Math.sign(tabs.indexOf(next) - tabs.indexOf(current));
    const top = drawer.getBoundingClientRect().top;
    restore?.();
    current = next;
    sheet.dataset.group = current;
    sheet.setAttribute("aria-label", current === "skills" ? title + "技能" : groups[current].title);
    buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(current === tabs[i]));
      if (current === tabs[i]) sheet.style.setProperty("--tab", String(i));
    });
    restore = sheetContent(panel, body, current);
    body.scrollTop = 0;
    if (direction) {
      // 保持页签的视觉位置连续，内容沿切换方向滑入。中途再次切换可直接接管。
      drawer.getAnimations?.().forEach(a => a.cancel());
      const dy = top - drawer.getBoundingClientRect().top;
      if (dy) playBayMotion(drawer, [{transform:`translateY(${dy}px)`}, {transform:"none"}], 240);
      playBayMotion(body, [{transform:`translateX(${direction * 24}px)`,opacity:0}, {transform:"none",opacity:1}], 220);
    }
  }
  function dismiss() {
    if (leaving) return;
    leaving = true;
    const { transform, opacity } = getComputedStyle(drawer);
    const distance = Math.max(52, drawer.getBoundingClientRect().top - drawer.offsetTop + 40);
    panel.classList.remove("bay-expanded");
    sheet.classList.add("leaving");
    const exit = playBayMotion(drawer, [
      {transform, opacity},
      {transform:landscape() ? "translateX(-32px)" : `translateY(${distance}px)`, opacity:0},
    ], 190, "cubic-bezier(.32,0,.5,1)");
    const finish = () => closeGameDialog(sheet);
    if (exit) exit.finished.then(finish, finish);
    else finish();
  }
  const landscape = () => matchMedia("(orientation:landscape)").matches;
  buttons.forEach((button, i) => { button.onclick = () => select(tabs[i]); });
  bindGrip(sheet.querySelector(".bay-grip")!, drawer, dismiss);
  closing.set(sheet, dismiss);
  sheet.onclick = e => { if (e.target === sheet) dismiss(); };
  sheet.oncancel = e => { e.preventDefault(); dismiss(); };
  sheet.onkeydown = e => {
    e.stopPropagation();
    if (e.code === "Escape") { e.preventDefault(); dismiss(); }
  };
  sheet.onclose = () => {
    restore?.();
    panel.classList.remove("bay-expanded");
    sheet.remove();
    trigger(current)?.focus({preventScroll:true});
  };
  select(current);
  panel.append(sheet);
  panel.classList.add("bay-expanded");
  showGameDialog(sheet);
  const src = trigger(current).getBoundingClientRect();
  const target = drawer.getBoundingClientRect();
  const delta = Math.max(36, Math.min(110, src.top - target.top));
  playBayMotion(drawer, [
    {transform:landscape() ? "translateX(-54px)" : `translateY(${delta}px)`,opacity:0},
    {transform:"none",opacity:1},
  ], 325);
  playBayMotion(body, [{transform:"translateY(17px)",opacity:0},{opacity:0,offset:.12},{transform:"none",opacity:1}], 345);
}
