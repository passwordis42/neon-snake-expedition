import { RARITY } from "../config/perks";
import { WEAPONS, type WeaponId } from "../config/weapons";
import type { BonusCard } from "../gameplay/rewards";
import { selectedTraits, type SuperTrait, type TraitSelection } from "../gameplay/superTraits";
import { perkIcon } from "./perkIcons";

export function bonusHtml(o: BonusCard, i: number, action: string, ult?: { name: string; step: string }): string {
  const tier = RARITY[o.tier];
  const global = o.k === "global";
  return `<div class="card lv-card forge-card bonus-card" data-act="${action}" data-arg="${i}" data-hot="${i + 1}" data-key="${o.key}" style="--tier:${tier.color}">
    <span class="hotkey-cap">${i + 1}</span><span class="lv-cat">${tier.name}</span>
    <div class="lv-ico-frame">${perkIcon(o.icon, 72)}</div>
    <div class="forge-name">${ult ? ult.name : global ? "全体武器" : o.stat === "gold" ? "即刻补给" : o.stat === "medicTwin" ? "修复无人机" : "本局强化"}</div>
    <div class="nm">${o.name}</div><div class="ds">${o.desc}</div>
    <div class="forge-step">${ult ? ult.step : global ? "含终极武器 · 本局有效" : o.stat === "gold" ? "可在补给站消费" : o.stat === "medicTwin" ? "拆卸后清除扩编" : "持续至本局结束"}</div>
  </div>`;
}

export function traitHtml(id: WeaponId, traits: SuperTrait[], points: number, targets: WeaponId[], capacity = 1, current?: TraitSelection) {
  const active = selectedTraits(id, current);
  const gun = WEAPONS[id];
  return `<div class="panel lv-panel forge-panel trait-panel">
    <h2>终极特性 · ${gun.name}</h2>
    <div class="sub">特性 ${active.length}/${capacity} · 每次消耗 1 点${active.length ? " · 已选 " + active.map(t => t.name).join("、") : '<span class="desk-key"> · 按 1 至 3 选择</span>'}</div>
    <div class="lv-tools trait-controls">
      <b>◆ 特性点 ×${points}</b>
      ${targets.length > 1 ? targets.map(target => `<button type="button" data-act="switchTrait" data-arg="${target}" aria-pressed="${target === id}">${WEAPONS[target].name}</button>`).join("") : ""}
      <button type="button" data-act="leaveTrait">保留点数离开</button>
    </div>
    <div class="cards">${traits.map((t,i) => `<div class="card lv-card forge-card" data-act="pickTrait" data-arg="${t.id}" data-hot="${i+1}" data-key="${t.id}" style="--tier:#ffd24a">
      <span class="hotkey-cap">${i+1}</span><span class="lv-cat">${t.purpose}</span>
      <canvas class="shop-ico lv-thumb" data-weapon="${id}" width="108" height="108"></canvas>
      <div class="nm">${t.name}</div><div class="ds">${t.desc}</div>
    </div>`).join("")}</div>
  </div>`;
}
