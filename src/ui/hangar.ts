import { META } from "../config/meta";
import type { ChipId } from "../config/chips";
import { openSockets, SOCKET_COUNT } from "../gameplay/chipKit";
import { permanentKit, supportCost } from "../gameplay/hangar";
import { SUPPORT, SUPPORT_IDS, supportDescription } from "../gameplay/support";
import type { SaveData } from "../save/migrate";
import { chipPack } from "./chipPack";
import { unitIcon } from "./supportArt";
import "../styles/hangar.css";

export const LAB_TABS = { tree: "进化树", chips: "芯片背包", support: "辅助工坊" };
export type LabTab = keyof typeof LAB_TABS;

export function labNav(tab: LabTab, d: SaveData): string {
  const buttons = Object.entries(LAB_TABS).map(([id,name]) =>
    `<button data-act="labTab" data-arg="${id}" class="${id === tab ? "" : "alt"}" aria-pressed="${id === tab}">${name}</button>`
  ).join("");
  return `<div class="sub">蛇魂 ${d.souls}　·　零件 ${d.scrap}</div>
    <nav class="lab-tabs" aria-label="机库升级">${buttons}</nav>`;
}

export function hangarChips(d: SaveData, target: ChipId | null): string {
  const kit = permanentKit(d);
  const slots = openSockets(kit);
  const upgrade = META.find(m => m.id === (slots ? "sockets" : "bag"))!;
  const cost = upgrade.cost(d.meta[upgrade.id] || 0);
  const full = slots >= SOCKET_COUNT;
  return `<div class="lab-brief">
    <div>${slots ? "装配会保存在本机，下次出发自动生效。补给站内也可换装。" : "掉落芯片已自动暂存到本机。解锁背包后即可使用第 1 个槽位。"}
      <small>仅敌人掉落 · 首领必掉 1 枚 · 同类保留最高品质</small></div>
    <button data-act="buyMeta" data-arg="${upgrade.id}" ${full || d.souls < cost ? "disabled" : ""}>
      ${full ? "6 槽已开" : (slots ? "解锁第 " + (slots+1) + " 槽" : "解锁背包") + " · " + cost + " 蛇魂"}
    </button></div>
    ${chipPack({ ...kit, segs: [] }, target)}`;
}

export function supportCards(d: SaveData): string {
  const cards = SUPPORT_IDS.map(id => {
    const mod = SUPPORT[id];
    const lv = d.supportLevels[id] ?? 1;
    const locked = d.stats.bestWave < mod.wave;
    const full = lv >= 5;
    const cost = supportCost(lv);
    return `<article class="lab-unit" style="--unit:${mod.color}">
      ${unitIcon(id,42)}<h3>${mod.name}<small>Lv.${lv} / 5</small></h3>
      <p>${supportDescription(id, lv)}${!full && !locked ? `<small>下一级 · ${supportDescription(id,lv+1)}</small>` : ""}</p>
      <button data-act="upgradeSupport" data-arg="${id}" ${locked || full || d.scrap < cost ? "disabled" : ""}>
        ${locked ? "通过第 " + mod.wave + " 波解锁" : full ? "已满级" : "升级 · " + cost + " 零件"}
      </button></article>`;
  }).join("");
  return `<div class="lab-brief"><div>结算时，每通过一波获得 1 零件，每击败一位首领额外获得 2 零件。
      <small>升级永久生效。出战后到补给站的蛇身编组安装辅助装备，每件占用一节身体，不占主武器位。</small></div></div>
    <section class="lab-units">${cards}</section>`;
}
