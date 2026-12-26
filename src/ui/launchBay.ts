import type { SaveData } from "../save/migrate";
import { SNAKES, SNAKE_IDS, type SnakeId } from "../config/snakes";
import { WEAPONS } from "../config/weapons";
import { assetUrl } from "../assets/assetUrl";
import { missingSignature, signatureGoal } from "../gameplay/hangar";
import { snakeRoleOf } from "../gameplay/r14";
import { snakeIcon, svgIcon } from "./icons";
import { heroArt, mountHangar } from "./hangarMotion";

// Geometric strokes of 霓 / 虹 / 蛇. Keep the cut metal silhouette independent
// of the Chinese font available in the browser or WebView.
export function launchLogo(): string {
  const insect = "M16 1h12v14h14v44H28v16l5-1-2-10h9l6 29H35l-1-7L0 93V80l16-3V59H2V15h14z M13 26v22h4V26z M27 26v22h4V26z";
  return `<div class="title-row">
    <div class="hangar-brand"><img class="title-emblem" src="${assetUrl("bg/title_emblem.webp")}" alt="" width="96" height="54"> NEON SNAKE</div>
    <h1 aria-label="霓虹蛇 · 武装远征">
    <svg aria-hidden="true" viewBox="0 0 337 102" xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd">
      <defs>
        <linearGradient id="steel" x2="0" y2="1"><stop stop-color="white"/><stop offset=".58" stop-color="#fbfcff"/><stop offset=".59" stop-color="#dbe0f1"/><stop offset=".95" stop-color="#fcfdff"/></linearGradient>
        <g id="mark" transform="translate(24 3) skewX(-13)">
          <path d="M9 0H96L87 10H57v4h39v22H83V23H57v16H43V23H17v13H4V14H43v-4H9z M20 26H40v5H20z M20 34H40v5H20z M60 26h20v5H60z M60 34h20v5H60z M9 46L46 41v9L23 53v3h21v7H23v4h54v-4H56v-7h21v-4H55v-9h36v33H69v7h18l10-8v10l-8 8H55V76H43L27 93H3l19-17H9z"/>
          <path transform="translate(106)" d="${insect} M46 6h55L93 19H79v57h21L91 90H47V76h17V19H46z"/>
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
  settings: "M4 6h6m4 0h6M4 12h11m4 0h1M4 18h2m4 0h10 M10 4h4v4h-4zM15 10h4v4h-4zM6 16h4v4H6z",
  meta: "M8 5l4-3 4 3-4 4zM12 9v3H5v3m7-3h7v3M2 15h6v6H2zM16 15h6v6h-6z",
  tails: "M3 21l6-6M4 12l8 8M8 14L18 4l3-1-1 5-9 9",
  codex: "M3 5l9-2 9 2v15l-9-2-9 2zM12 3v15M6 9l3-1m6 0 3 1",
  achs: "M7 3h10v5q0 6-5 7-5-1-5-7zM7 5H3q0 6 5 6m9-6h4q0 6-5 6M12 15v5m-5 1h10",
  chips: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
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
  return `<div class="snake-cards" id="snakeCards" role="group" aria-label="选择机甲蛇">${SNAKE_IDS.map(id =>
    `<button class="snake-card" data-act="char" data-arg="${id}" aria-label="${SNAKES[id].name}">
      <img class="snake-portrait" alt="" src="${heroArt(id)}" width="960" height="540" decoding="async"/>
      <span class="snake-badge"></span><span class="nm">${SNAKES[id].name}</span>
    </button>`).join("")}</div>`;
}

function dossier(data: SaveData, id: SnakeId) {
  const c = SNAKES[id];
  const required = missingSignature(data, id);
  const need = required ? `<span>先合成${WEAPONS[required].name} · ${c.cost} 蛇魂<br>${signatureGoal(data, required)}</span>` :
    data.souls < c.cost ? `还差 ${c.cost - data.souls} 蛇魂` : "";
  const unlock = data.chars[id] ? "" : `<div class="unlock-note">${svgIcon("lock",14)} ${need ||
    `<button data-act="unlockSnake" data-arg="${id}">花 ${c.cost} 蛇魂解锁并装配</button>`}</div>`;
  return `<div class="identity"><span class="unit-code">0${SNAKE_IDS.indexOf(id)+1}</span>
    <b>${c.name}</b><span class="snake-role">${snakeRoleOf(id)}</span></div>
    <div class="spec-line"><em>被动</em><span>${c.passive}</span></div>
    <div class="spec-line"><em>大招</em><span><strong>${c.ultName}</strong>${c.ultDesc}</span></div>${unlock}`;
}

/** The spotlight can follow a locked preview without changing the deployed snake. */
function bindLaunchBay(panel: HTMLElement, data: SaveData) {
  const light = mountHangar(panel);
  const cards = [...panel.querySelectorAll<HTMLButtonElement>(".snake-card")];
  const summary = panel.querySelector<HTMLElement>("#snakeSummary")!;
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
    panel.querySelector<HTMLElement>(".launch-pilot")!.textContent =
      resume ? `续局 · ${SNAKES[resume].name}` : id === data.char ? "" : `出战 · ${SNAKES[data.char].name}`;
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
