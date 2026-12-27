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
import "../styles/hangar.css";

export const LAB_TABS = { tree: "进化树", weapons: "武器研发", tails: "近战研发", chips: "芯片背包" };
export type LabTab = keyof typeof LAB_TABS;

export function labNav(tab: LabTab, d: SaveData): string {
  const buttons = Object.entries(LAB_TABS).map(([id,name]) =>
    `<button data-act="labTab" data-arg="${id}" class="${id === tab ? "" : "alt"}" aria-pressed="${id === tab}">${name}</button>`
  ).join("");
  return `<div class="sub">${tab==="weapons" ? "武器点 "+d.weaponPoints : "蛇魂 "+d.souls}</div>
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
      <small>首领必掉 1 枚。点选主芯片，再选两枚同品质材料即可合成升品。</small></div>
    <button data-act="buyMeta" data-arg="${upgrade.id}" ${full || d.souls < cost ? "disabled" : ""}>
      ${full ? "6 槽已开" : (slots ? "解锁第 " + (slots+1) + " 槽" : "解锁背包") + " · " + cost + " 蛇魂"}
    </button></div>
    ${chipPack({ ...kit, segs: [] }, target)}`;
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
      <span>研发后选一把装配。新局只抽这把的改装卡，续玩保留原装备。</span></div>
    <div class="tail-models" role="group" aria-label="查看尾武技能">${tiles}</div>
    <section class="tail-design" style="--tone:${tailTone(selected)}" aria-live="polite">
      <div class="tail-design-hero">${tailIcon(selected)}
        <div><h3>${w.name}</h3><small>伤害 ${w.damage}　间隔 ${+timing.period.toFixed(3)} 秒　长度 ${w.reach}</small></div>
      </div>
      <p><b>${w.skill} · ${+timing.cooldown.toFixed(2)} 秒</b>${w.skillDesc}<small>${control}</small></p>
      <p><b>剑气</b>${w.effect}<small>6 节可改装剑气。8 节时蛇头向前追加 ${+(move.echoPower*100).toFixed(1)}% 接触伤害。装有剑气时，S 形蓄能可使下次尾技、剑气和回响增伤 50%</small></p>
      <button data-act="${learned ? "equipTail" : "researchTail"}" data-arg="${selected}" class="${selected === equipped ? "known" : ""}"
        ${(learned ? selected === equipped : gated || d.souls < cost) ? "disabled" : ""}>${action}</button>
    </section>
  </section>`;
}
