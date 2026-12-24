import { computeSynergy, slotBand, WEAPONS } from "../config/weapons";
import { branchName } from "../config/branches";
import { PRESETS, PRESET_IDS } from "../config/r4";
import type { ChipId } from "../config/chips";
import { detonateBonus, superconductMul } from "../gameplay/chips";
import { r34Icon } from "./r34";
import type { Seg } from "../engine/Game";
import { canMount, relayRate, SUPPORT, SUPPORT_IDS } from "../gameplay/support";
import { unitIcon } from "./supportArt";
export { unitIcon };

export function segmentName(s: Seg): string {
  if (s.support) return SUPPORT[s.support].name;
  if (s.weaponId) return WEAPONS[s.weaponId].name;
  return s.kind === "head" ? "蛇头" : s.kind === "heavy" ? "重甲护卫" : "普通节";
}

function slotHtml(segs: Seg[], s: Seg, i: number, selected: number, chips: readonly ChipId[]) {
  const buff = relayRate(segs,i) > 1;
  const text = s.support ? "辅助" : s.kind === "ultimate" ? "超级" : s.trial ? "试装" : s.weaponId ? "Lv." + s.weaponLv : i ? "副炮" : "固定";
  const color = s.support ? SUPPORT[s.support].color : s.weaponId ? WEAPONS[s.weaponId].color : "#a2b5cf";
  const hp = Math.max(0,Math.ceil(s.hp));
  const shield = Math.max(0,Math.ceil(s.shield ?? 0));
  const hpLabel = `耐久 ${hp}/${s.maxHp}，护盾 ${shield}/${s.shieldMax ?? 0}`;
  const band = slotBand(i);
  const mods = s.weaponId ? computeSynergy(i,s.weaponId,segs[i-1]?.weaponId ?? null,segs[i+1]?.weaponId ?? null) : null;
  const buffs = [
    buff && "攻速 +30%",
    mods?.superconduct && `超导 +${(superconductMul(chips)-1)*100}%`,
    mods?.detonate && `爆燃 +${detonateBonus(chips)}`,
    mods?.overload && `同频 +${Math.round(mods.overload*100)}%`,
  ].filter(Boolean).map(label => `<em>${label}</em>`).join("");
  return `<button class="shop-seg station-slot ${band}${buff ? " boosted" : ""}${selected === i ? " sel" : ""}${s.paralyzed ? " para" : ""}" style="--tone:${color}" title="${hpLabel}"
      ${i ? `draggable="true" data-act="selSeg" data-idx="${i}" data-arg="${i}" aria-pressed="${selected === i}"` : "disabled"}>
      <span>${i ? String(i).padStart(2, "0") : "核心"} · ${text}</span>
      <canvas class="shop-ico" data-unit="${s.support || ""}" data-weapon="${s.weaponId || ""}" data-kind="${s.kind}" width="64" height="64"></canvas>
      <b>${segmentName(s)}</b>
      ${s.paralyzed ? '<strong>离线</strong>' : buffs}
      <span class="slot-durability" role="img" aria-label="${hpLabel}">${hp}/${s.maxHp}${s.shieldMax ? `<i> +${shield}</i>` : ""}</span>
      <span class="shop-hp"><i style="width:${100 * hp / s.maxHp}%"></i></span>
    </button>`;
}

export function workshopHtml(segs: Seg[], selected: number, best: number, gold: number, limited: boolean, chips: readonly ChipId[]) {
  const unlocked = SUPPORT_IDS.filter(id => best >= SUPPORT[id].wave);
  const next = SUPPORT_IDS.find(id => !unlocked.includes(id));
  const cards = unlocked.map(id => {
    const mod = SUPPORT[id];
    const mount = segs.findIndex(s => s.support === id);
    const action = mount >= 0 ? `已装在第 ${mount} 节${segs[mount].paralyzed ? " · 离线" : ""}` : limited ? "本日购买已达上限" :
      `${gold < mod.price ? "还差 " + (mod.price - gold) : "安装 " + mod.price} 金币`;
    return `<div class="unit-offer" style="--tone:${mod.color}">
        <canvas class="shop-ico" data-unit="${id}" width="96" height="96"></canvas>
        <div><b>${mod.name}</b><p>${mod.info}</p></div>
        <button data-act="installUnit" data-arg="${id}" ${canMount(segs,id,best,gold,limited) ? "" : "disabled"}>${action}</button>
      </div>`;
  }).join("");
  const relay = segs.find(s => s.support === "relay");
  const linked = segs.flatMap((s,i) => relayRate(segs,i) > 1 ? [`第 ${i} 节 ${segmentName(s)}`] : []);
  const linkText = relay ? `<div class="relay-links">${unitIcon("relay",16)} ${relay.paralyzed ? "火控加速器离线，请在维修页修复" : linked.length ? linked.join("、") + " · 攻速 +30%" : "将火控加速器放在两把武器中间"}</div>` : "";
  const slot = segs[selected];
  const branches = slot ? [branchName(slot.branch3), branchName(slot.branch5)].filter(Boolean).join(" / ") : "";
  const hint = slot ? `已选第 ${selected} 节 · ${segmentName(slot)}${branches ? " · " + branches : ""}，再点一节交换` : "点两节交换位置，点武器可卖出。";
  return `<section class="station-formation">
      <div class="bench-hint">${hint}<small>耐久 <i>+护盾</i></small></div>${linkText}
      <div class="station-grid" id="shopSegs">${segs.map((s,i) => slotHtml(segs,s,i,selected,chips)).join("")}</div>
      <details class="preset-details">
        <summary>预设阵型与站位加成</summary>
        <div class="preset-row">${PRESET_IDS.map(id => `<button class="alt preset-btn" data-act="preset" data-arg="${id}">${r34Icon(PRESETS[id].icon,16)} ${PRESETS[id].name}</button>`).join("")}</div>
        <div class="shop-bands">
          <span class="band-tag front">前段 1–3 · 近战/散射 +15%</span>
          <span class="band-tag mid">中段 4–7 · 冷却 -10% · 双侧共鸣</span>
          <span class="band-tag rear">尾段 8+ · 射程 +20% · 后排伤害 +18%</span>
        </div>
      </details>
    </section>
    <section class="station-support">
      <div class="bench-label">辅助装备 <span>每件占 1 节，不占主武器位</span></div>
      <div class="unit-offers">${cards}</div>
      <div class="bench-note">每种限装一件。可指定普通节，未选时优先改装空闲普通节，没有空位则装在尾部。${next ? "通过第 " + SUPPORT[next].wave + " 波解锁下一件辅助装备。" : ""}</div>
    </section>`;
}
