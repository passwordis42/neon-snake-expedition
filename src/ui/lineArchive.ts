import { assetUrl } from "../assets/assetUrl";
import { illustration } from "./lineArtwork";
import { closeGameDialog, showGameDialog } from "./gameDialog";
import { pages, type RecordPage, type Shelf } from "../config/lineNine";
import type { ArchiveState } from "../gameplay/archive";
import "./lineArchive.css";

const names: Record<Shelf, string> = { story: "故事", enemy: "敌机", boss: "首领", person: "人物" };
const shelves = Object.keys(names) as Shelf[];
const number = (i: number) => String(i + 1).padStart(2, "0");
const chevron = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="m5 2 6 6-6 6" stroke="currentColor" stroke-width="1.8"/></svg>';
const locked = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="3" y="7" width="10" height="8" rx="1"/><path d="M5 7V4a3 3 0 1 1 6 0v3m-3 3v2"/></svg>';

// Unopened files stay unread until the player explicitly selects a record.
export function openArchive(getState: () => ArchiveState, read: (id: string) => void, onClose: () => void, fresh: readonly string[] = []): void {
  if (document.querySelector("dialog.line-archive[open]")) return;
  const trigger = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.className = "line-archive";
  dialog.setAttribute("aria-labelledby", "line-archive-title");
  dialog.innerHTML = `
    <header class="la-head">
      <span class="la-mark" aria-hidden="true">9</span>
      <div><small>LINHAI　/　2179</small><h2 id="line-archive-title">档案馆</h2></div>
      <button type="button" class="la-close" aria-label="关闭档案馆" autofocus>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="m4 4 14 14M18 4 4 18" stroke="currentColor" stroke-width="2"/></svg>
      </button>
    </header>
    <nav class="la-shelves" aria-label="档案分类"></nav>
    <div class="la-workspace">
      <nav class="la-index" aria-label="档案目录"></nav>
      <div class="la-right"></div>
    </div>`;
  const tabs = dialog.querySelector<HTMLElement>(".la-shelves")!;
  const index = dialog.querySelector<HTMLElement>(".la-index")!;
  const pane = dialog.querySelector<HTMLElement>(".la-right")!;
  const byShelf = (s: Shelf) => pages.filter(p => p.shelf === s);
  const latest = pages.find(p => fresh.includes(p.id) && p.shelf === "story")
    ?? pages.find(p => fresh.includes(p.id) && p.shelf === "boss")
    ?? pages.find(p => fresh.includes(p.id));
  let shelf: Shelf = latest?.shelf ?? "story";
  let selected: RecordPage | undefined;

  function refresh() {
    const state = getState();
    const available = (p: RecordPage) => state.unlocked.includes(p.id);
    const unread = (p: RecordPage) => available(p) && !state.read.includes(p.id);
    const files = byShelf(shelf);
    const top = index.scrollTop;
    dialog.classList.toggle("la-reading", !!selected);
    tabs.innerHTML = shelves.map(key => {
      const items = byShelf(key);
      const count = items.filter(available).length;
      return `<button type="button" data-shelf="${key}" aria-pressed="${key === shelf}">
        <span>${names[key]}${items.some(unread) ? '<i aria-label="有未读"></i>' : ''}</span>
        <small>${count}/${items.length}</small></button>`;
    }).join("");
    const poster = `<img class="la-poster" src="${assetUrl("line-nine/cover.webp")}" alt="高架桥上，零号机护送九号线驶过临海环城" decoding="async">`;
    const preface = shelf === "story" ? `<div class="la-preface">${poster}<strong>九号线协议</strong>
      <span>城在下沉。护送九号线，带幸存者突围。</span></div>` : "";
    index.innerHTML = preface + files.map((p, i) => {
      const open = available(p);
      const known = state.seen.includes(p.id);
      const status = open ? unread(p) ? "未读" : "已读" : known ? "已接触" : shelf === "story" ? "未解锁" : "未发现";
      return `<button type="button" data-file="${i}" aria-current="${selected === p}" class="la-file${open ? "" : " la-locked"}">
        <b>${number(i)}</b><span>${open || known ? p.title : p.hint}</span>
        <small class="${unread(p) ? "la-new" : ""}">${status}</small>${open ? chevron : locked}</button>`;
    }).join("");
    index.scrollTop = top;
    const file = selected;
    if (!file) {
      const next = files.find(unread) ?? files.find(available);
      pane.innerHTML = `<div class="la-cover">
        ${poster}
        <h3>九号线协议</h3><p>停运六年的九号线申请出城。<br>载客为零，过桥时却重了四吨。</p>
        ${next ? `<button type="button" data-file="${files.indexOf(next)}">${unread(next) ? "开始阅读" : "查看记录"}　${number(files.indexOf(next))} ${chevron}</button>` : "<p>选择左侧条目，查看解锁条件。</p>"}
      </div>`;
      return;
    }

    const i = files.indexOf(file);
    const prev = files.slice(0, i).reverse().find(available);
    const next = files.slice(i + 1).find(available);
    const open = available(file);
    const known = state.seen.includes(file.id);
    const body = open ? file.body : [file.hint];
    const notes = open ? file.notes?.filter(n => n.wave <= state.wave) ?? [] : [];
    pane.innerHTML = `<article class="la-prose" tabindex="-1" aria-labelledby="la-title">
        <small>09　/　${names[shelf]}档案　·　${number(i)}</small>
        <h3 id="la-title">${open || known ? file.title : shelf === "story" ? "尚未解锁" : "尚未发现"}</h3>
        ${file.intro && (open || known) ? `<p class="la-intro">${file.intro}</p>` : ""}
        ${open ? illustration(file) : "<h4>解锁条件</h4>"}
        ${body.map(t => `<p>${t}</p>`).join("")}
        ${notes.length ? "<h4>后续记录</h4>" + notes.map(n => `<p>${n.text}</p>`).join("") : ""}
      </article>
      <nav class="la-pager" aria-label="档案翻页">
        <button type="button" data-file="-1">回目录</button>
        <button type="button" ${prev ? `data-file="${files.indexOf(prev)}"` : "disabled"}>${chevron}上一篇</button>
        <button type="button" ${next ? `data-file="${files.indexOf(next)}"` : "disabled"}>下一篇${chevron}</button>
      </nav>`;
  }

  function show(file?: RecordPage) {
    const previous = selected;
    selected = file;
    if (file) {
      const state = getState();
      if (state.unlocked.includes(file.id) && !state.read.includes(file.id)) read(file.id);
    }
    refresh();
    const row = index.querySelector<HTMLButtonElement>(`[data-file="${byShelf(shelf).indexOf(file ?? previous!)}"]`);
    row?.scrollIntoView({ block: "nearest" });
    if (file) pane.querySelector<HTMLElement>(".la-prose")!.focus({ preventScroll: true });
    else row?.focus({ preventScroll: true });
  }

  // Leave the article in place so closing the full-size view preserves scroll position.
  function viewArt(button: HTMLButtonElement) {
    const zoom = document.createElement("dialog");
    zoom.className = "la-zoom";
    zoom.setAttribute("aria-label", selected!.title + "插画");
    const close = button.cloneNode(true) as HTMLButtonElement;
    close.setAttribute("aria-label", "收起插画");
    close.removeAttribute("aria-haspopup");
    close.querySelector("svg")!.innerHTML = '<path d="m3 3 12 12M3 15 15 3"/>';
    zoom.append(close);
    zoom.onclick = e => { e.stopPropagation(); closeGameDialog(zoom); };
    zoom.onkeydown = e => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); if (!e.repeat) closeGameDialog(zoom); }
    };
    zoom.onclose = () => { zoom.remove(); button.focus({preventScroll:true}); };
    dialog.append(zoom);
    showGameDialog(zoom);
  }

  dialog.addEventListener("error", e => {
    if (e.target instanceof HTMLImageElement) {
      // A slow or failed art request must never block the text or pagination.
      (e.target.closest(".la-illustration") ?? e.target).remove();
    }
  }, true);
  dialog.onclick = e => {
    const target = e.target as HTMLElement;
    if (target.closest(".la-close")) return closeGameDialog(dialog);
    const button = target.closest<HTMLButtonElement>("button");
    if (button?.classList.contains("la-illustration")) return viewArt(button);
    if (button?.dataset.shelf) {
      shelf = button.dataset.shelf as Shelf;
      selected = undefined;
      refresh();
      index.scrollTop = 0;
      tabs.querySelector<HTMLButtonElement>('[aria-pressed="true"]')!.focus({ preventScroll: true });
    } else if (button?.dataset.file !== undefined) {
      show(byShelf(shelf)[Number(button.dataset.file)]);
    }
  };
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      if (!e.repeat) selected ? show() : closeGameDialog(dialog);
    }
  };
  dialog.onkeyup = e => e.stopPropagation();
  dialog.oncancel = e => {
    if (selected) { e.preventDefault(); show(); }
  };
  dialog.onclose = () => {
    dialog.remove();
    onClose();
    if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
  };
  if (!latest) refresh();
  document.body.append(dialog);
  showGameDialog(dialog);
  if (latest) show(latest);
}
