import { COMBOS } from "../engine/tailSkills";
import { META } from "../config/meta";
import type { ChipId } from "../config/chips";
import { openSockets, SOCKET_COUNT } from "../gameplay/chipKit";
import { permanentKit } from "../gameplay/hangar";
import type { SaveData } from "../save/migrate";
import { chipPack } from "./chipPack";
import { TAILS, tailTiming, type TailId } from "../gameplay/tail";
import { RESEARCH_COST, RESEARCH_ORDER, researchedTails } from "../gameplay/tailResearch";
import { tailIcon } from "./tailIcon";
import { heroBackground } from "./hangarMotion";
import { bayIcon } from "./launchBay";
import { svgIcon } from "./icons";
import { treeMarkup, treeNav, wireTree } from "./talentTree";
import { weaponLab } from "./weaponLab";
import { playBayMotion } from "./bayMotion";
import "../styles/hangar.css";

export const LAB_TABS = { tree: "进化树", weapons: "武器研发", tails: "近战研发", chips: "芯片背包" };
export type LabTab = keyof typeof LAB_TABS;

const tabIds = Object.keys(LAB_TABS) as LabTab[];
const tabIcons = { tree:"meta", weapons:"weapons", tails:"tails", chips:"chips" } as const;

function labShell() {
  const buttons = tabIds.map(id => `<button type="button" data-act="labTab" data-arg="${id}">
    ${bayIcon(tabIcons[id])}${LAB_TABS[id]}</button>`).join("");
  return `<div class="panel evo-panel lab-panel" aria-label="机库整备">
    <header class="evo-sticky">
      <button type="button" class="alt evo-back" data-act="menu" aria-label="返回机库" title="返回机库 (Esc)"><span>返回</span></button>
      <h2>机库整备</h2>
      <div class="lab-funds" aria-live="polite" aria-atomic="true"></div>
      <nav class="lab-tabs" aria-label="机库升级">${buttons}</nav>
    </header>
    <div class="lab-body"></div>
  </div>`;
}

/** 固定导航与选角背景只挂载一次。页签切换与同页更新分开，连续升级不会重播切页。 */
export function renderLab(overlay: HTMLElement, d: SaveData, tab: LabTab, target: ChipId | null, selected?: string, unlockedNow = false) {
  let panel = overlay.querySelector<HTMLElement>(".lab-panel:not(.bay-page)");
  if (!panel) {
    overlay.innerHTML = labShell();
    panel = overlay.querySelector<HTMLElement>(".lab-panel")!;
    panel.style.setProperty("--lab-fallback", heroBackground(d.char));
  }
  const prev = panel.dataset.tab as LabTab | undefined;
  const header = panel.querySelector<HTMLElement>(".evo-sticky")!;
  const content = panel.querySelector<HTMLElement>(".lab-body")!;
  const scroll = prev === tab && !target ? panel.scrollTop : 0;
  const previousNotes = content.querySelector<HTMLDetailsElement>(".lab-notes")?.open;
  panel.dataset.tab = tab;
  if (tab !== prev) {
    const tabs = header.querySelector<HTMLElement>(".lab-tabs")!;
    tabs.style.setProperty("--page", String(tabIds.indexOf(tab)));
    tabs.querySelectorAll("button").forEach(button => button.setAttribute("aria-pressed", String(tab === button.dataset.arg)));
    header.querySelector(".talent-nav")?.remove();
    if (tab === "tree") header.insertAdjacentHTML("beforeend", treeNav());
    delete panel.dataset.talentBranch;
  }
  const funds = header.querySelector<HTMLElement>(".lab-funds")!;
  const points = tab === "weapons";
  const amount = points ? d.weaponPoints : d.souls;
  const currency = points ? "武器点" : "蛇魂";
  if (funds.textContent !== currency + amount) {
    funds.innerHTML = `${points ? bayIcon("weapons") : svgIcon("soul",21)}<span>${currency}</span><b>${amount}</b>`;
  }
  content.innerHTML = tab === "chips" ? hangarChips(d, target)
    : tab === "tails" ? hangarTails(d, selected)
    : tab === "weapons" ? weaponLab(d, selected, unlockedNow)
    : treeMarkup(d);
  if (tab === "tree") wireTree(panel, panel.dataset.talentBranch);
  if (tab === "chips") content.querySelector(".chip-empty-pack")?.insertAdjacentHTML("afterbegin", bayIcon("chips"));
  const notes = content.querySelector<HTMLDetailsElement>(".lab-notes");
  if (notes) {
    const wide = matchMedia("(min-width:961px) and (min-height:541px) and (orientation:landscape) and (hover:hover) and (pointer:fine)");
    notes.open = prev === tab && previousNotes !== undefined ? previousNotes : wide.matches;
  }
  panel.scrollTop = scroll;
  if (prev && prev !== tab) {
    const direction = Math.sign(tabIds.indexOf(tab) - tabIds.indexOf(prev));
    playBayMotion(content, [
      {opacity:0,transform:`translateX(${direction * 10}px)`},
      {opacity:1,transform:"none"},
    ], 215);
  } else if (selected && (tab === "weapons" || tab === "tails")) {
    const preview = content.querySelector<HTMLElement>(".wl-art,.tail-design-hero")!;
    playBayMotion(preview, [{opacity:.5,transform:"translateY(6px)"},{opacity:1,transform:"none"}], 160);
  }
  return panel;
}

export function hangarChips(d: SaveData, target: ChipId | null): string {
  const kit = permanentKit(d);
  const slots = openSockets(kit);
  const upgrade = META.find(m => m.id === (slots ? "sockets" : "bag"))!;
  const cost = upgrade.cost(d.meta[upgrade.id] || 0);
  const full = slots >= SOCKET_COUNT;
  const fee = full ? "" : `<span>${svgIcon("soul",16)}${cost}</span>`;
  return `<div class="lab-brief">
    <div>${bayIcon("chips")}<div><b>${slots ? "芯片装配" : "背包未解锁"}</b>
      <small>${slots ? "新局自动装配，补给站可换装。" : "芯片自动暂存，解锁开启首槽。"}</small></div></div>
    <button data-act="buyMeta" data-arg="${upgrade.id}" aria-label="${full ? "6 槽已开" : (slots ? "扩容" : "解锁背包") + "，消耗 " + cost + " 蛇魂"}" ${full || d.souls < cost ? "disabled" : ""}>
      ${full ? "6 槽已开" : slots ? "解锁第 " + (slots+1) + " 槽" : "解锁背包"}${fee}
    </button></div>
    ${chipPack({ ...kit, segs: [] }, target)}
    ${Object.keys(kit.chipBag ?? {}).length ? `<p class="lab-help">${bayIcon("info")}点选主芯片，再选两枚同品质材料，即可合成高一阶芯片。</p>` : ""}`;
}

function tailTone(id: TailId): string {
  return "#" + TAILS[id].color.toString(16).padStart(6, "0");
}

/** 点选只预览招式，另点「研发」才扣除蛇魂。 */
export function hangarTails(d: SaveData, focus?: string): string {
  const researched = researchedTails(d);
  const best = d.stats.bestWave;
  const equipped = d.equippedTail;
  const selected = RESEARCH_ORDER.find(id => id === focus) ?? equipped;
  const tiles = RESEARCH_ORDER.map(id => {
    const w = TAILS[id];
    const learned = researched.includes(id), gated = best < w.wave;
    const state = learned ? "known" : gated ? "gated" : "ready";
    const label = id === equipped ? "已装配" : learned ? "可装配" : gated ? `第 ${w.wave} 波` : `${RESEARCH_COST[id]} 蛇魂`;
    return `<button data-act="viewTail" data-arg="${id}" aria-pressed="${id === selected}"
      class="tail-model ${state}${id === equipped ? " equipped" : ""}" style="--tone:${tailTone(id)}">
      ${tailIcon(id)}<span>${w.name}<small>${label}</small></span></button>`;
  }).join("");
  const w = TAILS[selected];
  const timing = tailTiming(selected, 0, d.meta);
  const move = COMBOS[selected][0];
  const control = `点尾技或按右键 / E 出招一次，造成接触伤害的 ${+(move.power*100).toFixed(1)}%`;
  const cost = RESEARCH_COST[selected], learned = researched.includes(selected);
  const gated = best < w.wave;
  const action = learned ? selected === equipped ? "已装配 · 新局生效" : "装配 " + w.name
    : gated ? `需通过第 ${w.wave} 波 · ${cost} 蛇魂`
    : d.souls < cost ? `还差 ${cost - d.souls} 蛇魂` : `研发 · ${cost} 蛇魂`;
  return `<section class="tail-lab">
    <div class="tail-lab-intro"><b>已解锁 ${researched.length}/${RESEARCH_ORDER.length}</b>
      <span>新局只抽这把的改装卡，续玩保留原装备。</span></div>
    <div class="tail-models" role="group" aria-label="查看尾武技能">${tiles}</div>
    <section class="tail-design" style="--tone:${tailTone(selected)}" aria-live="polite">
      <div class="tail-design-hero"><div class="lab-model">${tailIcon(selected)}</div>
        <div><span class="lab-state">${selected === equipped ? "已装配" : learned ? "已研发" : gated ? "未开放" : "待研发"}</span><h3>${w.name}</h3><small>伤害 ${w.damage}　间隔 ${+timing.period.toFixed(3)} 秒　长度 ${w.reach}</small></div>
      </div>
      <p><b>${w.skill} · ${+timing.cooldown.toFixed(2)} 秒</b>${w.skillDesc}</p>
      <p><b>剑气</b>${w.effect}</p>
      <button data-act="${learned ? "equipTail" : "researchTail"}" data-arg="${selected}" class="${selected === equipped ? "known" : ""}"
        ${(learned ? selected === equipped : gated || d.souls < cost) ? "disabled" : ""}>${action}</button>
      <details class="lab-notes"><summary>尾技操作与剑气强化</summary>
        <p>${control}。6 节可改装剑气，8 节时蛇头向前追加 ${+(move.echoPower*100).toFixed(1)}% 接触伤害。装有剑气时，S 形蓄能可使下次尾技、剑气和回响增伤 50%。</p>
      </details>
    </section>
  </section>`;
}
