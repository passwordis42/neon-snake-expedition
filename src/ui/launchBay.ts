import type { SaveData } from "../save/migrate";
import { SNAKES, SNAKE_IDS, type SnakeId } from "../config/snakes";
import { WEAPONS } from "../config/weapons";
import { assetUrl } from "../assets/assetUrl";
import { arsenalFor, startingWeapons } from "../gameplay/arsenal";
import { openSockets } from "../gameplay/chipKit";
import { missingSignature, permanentKit, signatureGoal } from "../gameplay/hangar";
import { TAILS } from "../gameplay/tail";
import { snakeRoleOf } from "../gameplay/r14";
import { snakeIcon, svgIcon } from "./icons";
import { heroArt, mountHangar } from "./hangarMotion";

// Geometric strokes of 赛 / 博 / 蛇. Keep the cut metal silhouette independent
// of the Chinese font available in the browser or WebView.
export function launchLogo(): string {
  const insect = "M16 1h12v14h14v44H28v16l5-1-2-10h9l6 29H35l-1-7L0 93V80l16-3V59H2V15h14z M13 26v22h4V26z M27 26v22h4V26z";
  return `<div class="title-row">
    <div class="hangar-brand"><img class="title-emblem" src="${assetUrl("bg/title_emblem.webp")}" alt="" width="96" height="54"> CYBER SNAKE</div>
    <h1 aria-label="赛博蛇 · 武装远征">
    <svg aria-hidden="true" viewBox="0 0 337 102" xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd">
      <defs>
        <linearGradient id="steel" x2="0" y2="1"><stop stop-color="white"/><stop offset=".58" stop-color="#fbfcff"/><stop offset=".59" stop-color="#dbe0f1"/><stop offset=".95" stop-color="#fcfdff"/></linearGradient>
        <g id="mark" transform="translate(24 3) skewX(-13)">
          <g>
            <path d="M43 0h14l5 9H96L88 28H77l4-9H19v9H6V9h40z"/>
            <path d="M20 23h60v7H20z M18 34h64v7H18z M5 45h90l-6 8H11z"/>
            <path d="M30 22h11v24H30z M60 22h11v24H60z"/>
            <path d="M28 52h17L30 64H6z M58 52h16l24 12H76z"/>
            <path d="M23 61h54v23H65V70H35v14H23z"/>
            <path d="M44 73h12v8L45 91 15 97l8-12 15-5z M57 82h15l24 15H74L55 88z"/>
          </g>
          <g transform="translate(106)">
            <path d="M13 0h14v23h13l-5 11h-8v60H13V34H0V23h13z"/>
            <path d="M42 8h19V0h12v8h25l-5 10H73v5h23v38H39V23h22v-5H42z M50 32v7h11v-7z M73 32v7h12v-7z M50 46v7h11v-7z M73 46v7h12v-7z"/>
            <path d="M81 0h12l5 6H86z"/>
            <path d="M74 61h13v9h14l-6 10h-8v11l-8 7H59V87h15v-7H37V70h37z"/>
            <path d="M43 81h13l9 12H51z"/>
          </g>
          <path transform="translate(211)" d="${insect} M63 0h15l4 11h18v25H87V23H57v12H45V11h22z M50 33h14v16l31-13v15L64 63v15h19l14-14v18L86 92H50z"/>
        </g>
      </defs>
      <use href="#mark" y="4" x="-3" fill="var(--ion)" opacity=".68"/>
      <use href="#mark" fill="url(#steel)"/>
    </svg>
    <small>武装远征</small></h1>
  </div>`;
}

const paths = {
  tools: "M12 2l9 5v10l-9 5-9-5V7zM8 10l4-2 4 2v4l-4 2-4-2zM3 7l5 3m8 0 5-3m-9 9v6",
  compass: "M20 12a8 8 0 1 1-8-8m3 5 6-6-3 11-4-1-5 5-3-3 5-5-1-4z",
  archive: "M5 3h11l3 3v15H5zM9 8h4m-4 4h6m-6 4h6",
  library: "M2 8l10-6 10 6v1H2zM5 12v5m4.6-5v5m4.8-5v5m4.6-5v5M4 19h16M2 22h20",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.5",
  close: "M5 5l14 14M19 5L5 19",
  ost: "M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4",
  settings: "M4 6h6m4 0h6M4 12h11m4 0h1M4 18h2m4 0h10 M10 4h4v4h-4zM15 10h4v4h-4zM6 16h4v4H6z",
  meta: "M8 5l4-3 4 3-4 4zM12 9v3H5v3m7-3h7v3M2 15h6v6H2zM16 15h6v6h-6z",
  weapons: "M2 10h4l7-7h7v7l-7 7v4H7v-5H2zM8 12l4 4M15 6h2v2h-2z",
  tails: "M3 21l6-6M4 12l8 8M8 14L18 4l3-1-1 5-9 9",
  codex: "M3 5l9-2 9 2v15l-9-2-9 2zM12 3v15M6 9l3-1m6 0 3 1",
  achs: "M7 3h10v5q0 6-5 7-5-1-5-7zM7 5H3q0 6 5 6m9-6h4q0 6-5 6M12 15v5m-5 1h10",
  chips: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
  restart: "M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7",
  arrow: "M3 5l7 7-7 7M12 5l7 7-7 7",
};
export function bayIcon(key: keyof typeof paths) {
  return `<svg aria-hidden="true" class="bay-icon" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="bevel" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;
}

export function launchStage() {
  return `<div class="hangar-scene" aria-hidden="true">
    <div class="hangar-camera"><div class="hangar-stage">
      <img class="menu-hero" width="960" height="540" alt="" fetchpriority="high">
      <canvas class="hangar-fx" width="960" height="540"></canvas>
    </div></div>
  </div>`;
}

export function roster() {
  return `<div class="bay-loadout" role="group" aria-label="新局装配"></div>
    <div class="snake-cards" id="snakeCards" role="group" aria-label="选择机甲蛇">${SNAKE_IDS.map(id =>
    `<button class="snake-card" data-act="char" data-arg="${id}" aria-label="${SNAKES[id].name}">
      <img class="snake-portrait" alt="" src="${heroArt(id)}" width="960" height="540" decoding="async"/>
      <span class="snake-badge"></span><span class="nm">${SNAKES[id].name}</span>
    </button>`).join("")}</div>`;
}

/** 与新局共用起始武器选择逻辑，机体偏好的型号可能还没研发。 */
export function loadoutSummary(data: SaveData, id: SnakeId, resume: boolean) {
  const [weapon] = startingWeapons(SNAKES[id].startWeapons, arsenalFor(data));
  const kit = permanentKit(data);
  const slots = openSockets(kit);
  const entry = (icon: "weapons" | "tails" | "chips", label: string, value: string) =>
    `<span>${bayIcon(icon)}${label}<b title="${value}">${value}</b></span>`;
  return `${resume ? "<em>新局</em>" : ""}
    ${entry("weapons", "初始武器", WEAPONS[weapon].name)}
    ${entry("tails", "尾武", TAILS[data.equippedTail].name)}
    ${entry("chips", "芯片", slots ? `${kit.chips.length} / ${slots}` : "未解锁")}`;
}

function dossier(data: SaveData, id: SnakeId) {
  const c = SNAKES[id];
  const required = missingSignature(data, id);
  const need = required ? `<span>先合成${WEAPONS[required].name} · ${c.cost} 蛇魂<br>${signatureGoal(data, required)}</span>` :
    data.souls < c.cost ? `还差 ${c.cost - data.souls} 蛇魂` : "";
  const unlock = data.chars[id] ? "" : `<div class="unlock-note">${svgIcon("lock",14)} ${need ||
    `<button data-act="unlockSnake" data-arg="${id}">花 ${c.cost} 蛇魂解锁并装配</button>`}</div>`;
  return `<div class="identity"><span class="unit-code">0${SNAKE_IDS.indexOf(id)+1}</span>
    <b>${c.name}</b><span class="snake-role">${snakeRoleOf(id)}</span>
      <button type="button" class="bay-toggle" data-act="bayGroup" data-group="skills" data-arg="skills"
        aria-haspopup="dialog">${bayIcon("info")}技能</button></div>
    <div class="spec-line"><em>被动</em><span>${c.passive}</span></div>
    <div class="spec-line"><em>大招</em><span><strong>${c.ultName}</strong>${c.ultDesc}</span></div>${unlock}`;
}

/** The spotlight can follow a locked preview without changing the deployed snake. */
function bindLaunchBay(panel: HTMLElement, data: SaveData) {
  const light = mountHangar(panel);
  const cards = [...panel.querySelectorAll<HTMLButtonElement>(".snake-card")];
  const summary = panel.querySelector<HTMLElement>("#snakeSummary")!;
  const loadout = panel.querySelector<HTMLElement>(".bay-loadout")!;
  const start = panel.querySelector<HTMLButtonElement>(".start-btn")!;
  const restart = panel.querySelector<HTMLButtonElement>(".restart-btn");
  const endless = panel.querySelector<HTMLButtonElement>(".endless-btn");
  const caption = start.querySelector<HTMLElement>(".launch-label")!;
  const original = caption.innerHTML;
  for (const [index, button] of cards.entries()) {
    button.onkeydown = e => {
      if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const other = cards[(index + (e.key === "ArrowLeft" ? -1 : 1) + cards.length) % cards.length];
      other.focus({preventScroll:true});
      other.click();
    };
  }
  return (id: SnakeId) => {
    light(id);
    panel.dataset.preview = id;
    summary.innerHTML = dossier(data, id);
    panel.querySelector<HTMLElement>(".bay-funds span")!.textContent = String(data.souls);
    const resume = panel.dataset.resumeChar as SnakeId | undefined;
    loadout.innerHTML = loadoutSummary(data, id, !!resume);
    const locked = !data.chars[id];
    start.disabled = locked;
    if (restart) restart.disabled = locked;
    if (endless) endless.disabled = locked;
    caption.innerHTML = locked ? "机体未解锁<small>请选择已解锁机体</small>" : original;
    panel.querySelector<HTMLElement>(".launch-pilot")!.textContent =
      locked ? `已装配 · ${SNAKES[data.char].name}` : resume && resume !== id ? `下局使用 · ${SNAKES[id].name}` : "";
    cards.forEach((button, i) => {
      const model = SNAKE_IDS[i], equipped = model === data.char;
      const owned = !!data.chars[model];
      button.classList.toggle("sel",model === id);
      button.classList.toggle("equipped",equipped);
      button.classList.toggle("lock",!owned);
      button.setAttribute("aria-pressed", String(model === id));
      button.title = SNAKES[model].name + (equipped ? " · 已选择" : !owned ? " · 预览解锁条件" : " · 选择出战");
      button.querySelector(".snake-badge")!.innerHTML = owned ? snakeIcon(model,16) : svgIcon("lock",14);
    });
  };
}

const previews = new WeakMap<HTMLElement, (id: SnakeId) => void>();
export function showMachine(panel: HTMLElement, data: SaveData, id: SnakeId) {
  if (!previews.has(panel)) previews.set(panel, bindLaunchBay(panel, data));
  previews.get(panel)!(id);
}
