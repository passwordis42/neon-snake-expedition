import { META } from "../config/meta";
import type { ChipId } from "../config/chips";
import { openSockets, SOCKET_COUNT } from "../gameplay/chipKit";
import { permanentKit } from "../gameplay/hangar";
import type { SaveData } from "../save/migrate";
import { chipPack } from "./chipPack";
import "../styles/hangar.css";

export const LAB_TABS = { tree: "进化树", chips: "芯片背包" };
export type LabTab = keyof typeof LAB_TABS;

export function labNav(tab: LabTab, d: SaveData): string {
  const buttons = Object.entries(LAB_TABS).map(([id,name]) =>
    `<button data-act="labTab" data-arg="${id}" class="${id === tab ? "" : "alt"}" aria-pressed="${id === tab}">${name}</button>`
  ).join("");
  return `<div class="sub">蛇魂 ${d.souls}</div>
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
