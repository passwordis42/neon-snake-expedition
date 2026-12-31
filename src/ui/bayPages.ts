import type { SaveData } from "../save/migrate";
import { assetUrl } from "../assets/assetUrl";
import { ACHIEVEMENTS } from "../config/achievements";
import { HEAT_LEVELS } from "../config/r4";
import { ACH_CATEGORY_MEDAL, ACH_CATEGORY_NAME, ACH_CATEGORY_OF } from "../config/r6";
import { DAILY_RULES } from "../config/r10";
import { clampHeat, unlockedHeat } from "../gameplay/r4";
import { dailyBrief } from "../gameplay/r10";
import { bayMotion, playBayMotion } from "./bayMotion";
import { heroBackground } from "./hangarMotion";
import { bayIcon } from "./launchBay";
import { svgIcon } from "./icons";
import { r34Icon } from "./r34";
import "../styles/bayPages.css";

const pages = {
  codex:     ["record", "codex-panel", "进化图鉴"],
  achs:      ["record", "ach-panel", "成就勋章"],
  heatModal: ["mode", "heat-modal", "远征热度"],
  daily:     ["mode", "daily-panel", "每日远征"],
  settings:  ["settings", "settings-panel", "设置"],
} as const;
type Page = keyof typeof pages;
type Group = typeof pages[Page][0];
const titles = { record:"个人战绩", mode:"模式选择", settings:"设置" };
const tabs = {
  record: [["codex","codex","进化图鉴"], ["achs","achs","成就勋章"]],
  mode: [["heatModal","compass","主线难度"], ["daily","daily","每日挑战"]],
  settings: [["controls","tools","操作"], ["display","settings","画面"], ["sound","ost","声音"]],
} as const;

function shell(group: Group) {
  const settings = group === "settings";
  const nav = tabs[group].map(([key, icon, text]) => {
    const glyph = icon === "daily" ? `<img alt="" class="bay-icon" src="${assetUrl("webp/medals/medal_daily.webp")}">` : bayIcon(icon);
    return `<button type="button" data-act="${settings ? "settingsJump" : key}" data-arg="${key}">${glyph}${text}</button>`;
  }).join("");
  return `<div data-group="${group}" aria-label="${titles[group]}">
    <div class="evo-sticky"><header class="bay-bar">
      <button type="button" class="alt evo-back" data-act="${settings ? "settingsBack" : "menu"}" aria-label="返回" title="返回 (Esc)">
        <span>返回<span class="kbd-hint">（Esc）</span></span>
      </button>
      <h2>${titles[group]}</h2>
      <div class="lab-funds" aria-live="polite" aria-atomic="true">${svgIcon("soul",21)}<span>蛇魂</span><b></b></div>
    </header>
    <nav class="lab-tabs" style="--count:${tabs[group].length}" aria-label="${titles[group]}">${nav}</nav></div>
    <div class="lab-body"></div>
  </div>`;
}

function markTab(panel: HTMLElement, key: string) {
  const nav = panel.querySelector<HTMLElement>(".lab-tabs")!;
  if (nav.dataset.current === key) return;
  nav.dataset.current = key;
  nav.querySelectorAll("button").forEach((b, i) => {
    const active = b.dataset.arg === key;
    b.setAttribute("aria-pressed", String(active));
    if (active) nav.style.setProperty("--page", String(i));
  });
}

/** 设置保留连续滚动，点页签直接定位。顶部留出固定栏，末组即使较短也可完整显示。 */
function followSettings(panel: HTMLElement) {
  const top = panel.querySelector(".evo-sticky")!.getBoundingClientRect().bottom;
  const groups = panel.querySelectorAll<HTMLElement>("[data-setting]");
  const end = panel.scrollTop > 1 && panel.scrollHeight - panel.scrollTop <= panel.clientHeight + 2;
  let key = "controls";
  for (const group of groups) {
    if (end || group.getBoundingClientRect().top <= top + 26) key = group.dataset.setting!;
  }
  markTab(panel, key);
}

export function jumpSettings(overlay: HTMLElement, key: string) {
  const panel = overlay.querySelector<HTMLElement>(".settings-panel");
  if (!panel) return;
  const section = [...panel.querySelectorAll<HTMLElement>("[data-setting]")].find(el => el.dataset.setting === key);
  if (!section) return;
  const y = section.getBoundingClientRect().top - panel.querySelector(".evo-sticky")!.getBoundingClientRect().bottom;
  panel.scrollTo({ top:key === "controls" ? 0 : panel.scrollTop + y - 8, behavior:bayMotion() ? "smooth" : "instant" });
}

export function settingsContent(controls: string, display: string, sound: string) {
  const sections = { controls, display, sound };
  const captions = { controls:"操作与手感", display:"战场与画面", sound:"声音与混音" };
  return tabs.settings.map(([key,icon]) => `<section class="bay-options" data-setting="${key}">
    <h3>${bayIcon(icon)}${captions[key]}</h3><div>${sections[key]}</div></section>`).join("");
}

/** 同组只替换内容，保留机库背景、返回键与页签。刷新当前页时也保留滚动位置。 */
export function renderBayPage(overlay: HTMLElement, d: SaveData, page: Page, html: string) {
  const [group, name, heading] = pages[page];
  let panel = overlay.querySelector<HTMLElement>(`.bay-page[data-group="${group}"]`);
  if (!panel) {
    const preview = overlay.querySelector<HTMLElement>(".menu-panel")?.dataset.preview;
    overlay.innerHTML = shell(group);
    panel = overlay.firstElementChild as HTMLElement;
    // 从每日页切回难度页也要保留锁定机体的预览状态。
    if (group === "mode" && preview) panel.dataset.preview = preview;
    panel.style.setProperty("--lab-fallback", heroBackground(d.char));
    if (page === "settings") {
      panel.addEventListener("scroll", function () { followSettings(this); }, { passive:true });
    }
  }
  const prev = panel.dataset.page;
  const body = panel.querySelector<HTMLElement>(".lab-body")!;
  const scroll = prev === page ? panel.scrollTop : 0;
  const focused = document.activeElement;
  const restore = prev === page && focused instanceof HTMLButtonElement && body.contains(focused) ? focused.dataset : null;
  panel.dataset.page = page;
  panel.className = "panel evo-panel lab-panel bay-page " + name;
  if (page !== "codex") delete panel.dataset.indexTab;
  panel.querySelector(".lab-funds b")!.textContent = String(d.souls);
  body.innerHTML = page === "settings" ? html : `<h3 class="bay-tab-title">${heading}</h3>${html}`;
  panel.scrollTop = scroll;
  if (page === "settings") {
    body.querySelectorAll<HTMLButtonElement>(".set-row button.set-on,.set-row button.set-off").forEach(button => {
      button.setAttribute("aria-pressed", String(button.classList.contains("set-on")));
      if (button.matches(":only-of-type") && !button.hasAttribute("aria-label")) {
        const name = button.parentElement?.querySelector("span")?.textContent;
        if (name) button.setAttribute("aria-label", name);
      }
    });
    followSettings(panel);
  }
  else markTab(panel, page);
  if (restore) {
    const target = [...body.querySelectorAll("button")].find(b => b.dataset.act === restore.act && b.dataset.arg === restore.arg);
    target?.focus({preventScroll:true});
  }
  if (prev && prev !== page) {
    const x = tabs[group][0][0] === page ? -12 : 12;
    playBayMotion(body, [{ opacity:0, transform:`translateX(${x}px)` }, { opacity:1, transform:"none" }], 210);
  }
  return panel;
}

export function heatContent(d: SaveData) {
  const max = unlockedHeat(d.stats.wins, d.heatMax, d.heatTest);
  const cur = clampHeat(d.heat);
  const rows = HEAT_LEVELS.map(h => {
    const locked = h.lv > max;
    const status = locked ? "未解锁" : cur === h.lv ? "已选择" : "可选择";
    return `<button class="heat-chip" data-act="heatPick" data-arg="${h.lv}" aria-pressed="${cur === h.lv}" ${locked ? "disabled" : ""}>
      <span class="heat-index"><small>HEAT</small>${String(h.lv).padStart(2, "0")}</span>
      <span class="heat-effect"><b>${h.name}</b>${h.desc}</span>
      <span class="heat-bonus"><b>+${h.soul}%</b>${status}</span>
    </button>`;
  }).join("");
  return `<section class="heat-panel">
    <div class="bay-summary"><div class="heat-head">${r34Icon("heat_flame",24)} Heat ${cur}<span>蛇魂 +${HEAT_LEVELS[cur].soul}%</span></div>
      <small>仅新局生效 · 续局不变</small></div>
    <div class="heat-grid">${rows}</div></section>`;
}

export function dailyContent(d: SaveData) {
  const brief = dailyBrief(), rec = d.daily;
  const same = rec.lastDate === brief.date;
  const claimed = rec.claimedDate === brief.date;
  const stats = [["今日最佳波次",same ? rec.bestWave : 0],["分数",same ? rec.bestScore : 0],
    ["耗时",same && rec.bestTime ? rec.bestTime.toFixed(1) + "s" : "—"],["累计挑战",rec.totalDays + " 日"]];
  return `<div class="daily-layout">
    <section class="daily-mission">
      <div class="daily-hero" style='--pilot:${heroBackground(brief.snake)}'>
        <div class="daily-date">今日日期 ${brief.date}</div>
        <div>今日限定机甲蛇<b>${brief.snakeName}</b></div>
      </div>
      <div class="daily-affixes">${brief.affixes.map(a => `<div class="daily-affix ${a.tone}"><b>${a.name}</b><div>${a.desc}</div></div>`).join("")}</div>
    </section>
    <section class="daily-report">
      <div class="daily-reward"><img class="daily-medal" alt="" src="${assetUrl("webp/medals/medal_daily.webp")}">
        <div><b>每日首波奖励 <em>+${DAILY_RULES.firstClearSouls} 蛇魂</em></b>${claimed ? "今日已领取" : "当日首次通过第 1 波后结算领取"}</div>
      </div>
      <button class="gold" data-act="dailyStart" data-hot="1">开始今日挑战${bayIcon("arrow")}</button>
      <dl>${stats.map(([name,n]) => `<div><dt>${name}</dt><dd>${n}</dd></div>`).join("")}</dl>
      <div class="daily-rule">基准难度 Heat 0 · 确定性种子 ${brief.seedLabel}<br>局外养成保留，「智慧」的经验加成会提高得分。</div>
    </section>
  </div>`;
}

export function medalContent(d: SaveData, filter: "all" | "done" | "todo") {
  const done = ACHIEVEMENTS.filter(a => d.achievements[a.id]?.unlocked);
  const reward = done.reduce((s,a) => s + (d.achievements[a.id]?.claimed ? 0 : a.souls), 0);
  const total = ACHIEVEMENTS.reduce((n,a) => n + a.evo, 0);
  const buttons = [["all","全部",ACHIEVEMENTS.length],["done","已达成",done.length],["todo","未达成",ACHIEVEMENTS.length-done.length]];
  const rows = ACHIEVEMENTS.filter(a => filter === "all" || (filter === "done") === !!d.achievements[a.id]?.unlocked).map(a => {
    const row = d.achievements[a.id];
    const cat = ACH_CATEGORY_OF[a.id];
    const count = Math.min(a.goal, Math.floor(row?.progress || 0));
    return `<div class="ach-row ${row?.unlocked ? "done" : ""}">
      <img class="ach-medal" src="${assetUrl(ACH_CATEGORY_MEDAL[cat] + ".webp")}" alt="${ACH_CATEGORY_NAME[cat]}">
      <div><div class="ach-name"><b>${a.name}</b><span>${ACH_CATEGORY_NAME[cat]}</span></div>
        <div>${a.desc}</div>
        <div class="ach-progress"><div class="ach-bar"><i style="width:${100*count/a.goal}%"></i></div>${count} / ${a.goal}</div>
        <div class="ach-reward">蛇魂 +${a.souls} · 勋章积分 +${a.evo}<b>${row?.claimed ? "已领取" : row?.unlocked ? "可领取" : ""}</b></div>
      </div></div>`;
  }).join("");
  return `<div class="bay-summary">
    <div><strong>勋章积分 ${d.evoPoints} / ${total}</strong><small>仅记录收集进度</small></div>
    <button class="gold" data-act="claimAchs" ${reward ? "" : "disabled"}>一键领取蛇魂${reward ? " +" + reward : ""}</button>
  </div>
  <div class="ach-filters">${buttons.map(([key,label,n]) => `<button data-act="achFilter" data-arg="${key}" aria-pressed="${key===filter}">${label} <b>${n}</b></button>`).join("")}</div>
  <div class="ach-cats ach-list">${rows || `<p>${filter === "done" ? "暂未达成勋章" : "全部勋章已达成"}</p>`}</div>`;
}
