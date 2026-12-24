import { WEAPONS } from "../config/weapons";
import type { Seg } from "../engine/Game";
import { canMount, relayRate, SUPPORT, SUPPORT_IDS, type SupportId } from "../gameplay/support";
import { svgIcon } from "./icons";

export function unitIcon(id: SupportId, size = 20): string {
  const paths = {
    medic: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/><path d="M2 7V2h5m10 0h5v5M2 17v5h5m10 0h5v-5" fill="none" stroke="currentColor" stroke-width="2"/>',
    relay: '<path d="m14 1-9 13h6L9 23l10-14h-6z"/>',
    field: '<circle cx="12" cy="12" r="4"/><path d="M3 8a10 10 0 0 1 18 0M2 12q0 8 8 10m12-10q0 8-8 10" fill="none" stroke="currentColor" stroke-width="2"/>',
  };
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" style="color:${SUPPORT[id].color}" aria-hidden="true">${paths[id]}</svg>`;
}

export function segmentName(s: Seg): string {
  if (s.support) return SUPPORT[s.support].name;
  if (s.weaponId) return WEAPONS[s.weaponId].name;
  return s.kind === "head" ? "蛇头" : s.kind === "heavy" ? "重甲护卫" : "普通节";
}

export function workshopHtml(segs: Seg[], selected: number, best: number, gold: number, limited: boolean, undo: boolean) {
  const unlocked = SUPPORT_IDS.filter(id => best >= SUPPORT[id].wave);
  const next = SUPPORT_IDS.find(id => !unlocked.includes(id));
  const cards = unlocked.map(id => {
    const mod = SUPPORT[id];
    const mount = segs.findIndex(s => s.support === id);
    const action = mount >= 0 ? `已装在第 ${mount} 节` : limited ? "本日购买已达上限" :
      `${gold < mod.price ? "还差 " + (mod.price - gold) : "安装 " + mod.price} 金币`;
    return `<div class="unit-offer" style="--tone:${mod.color}">
        <canvas class="shop-ico" data-unit="${id}" width="96" height="96"></canvas>
        <div><b>${mod.name}</b><p>${mod.info}</p></div>
        <button data-act="installUnit" data-arg="${id}" ${canMount(segs,id,best,gold,limited) ? "" : "disabled"}>${action}</button>
      </div>`;
  }).join("");
  const parts = segs.map((s,i) => {
    const buff = relayRate(segs,i) > 1;
    const text = s.support ? "辅助" : s.kind === "ultimate" ? "超级" : s.weaponId ? "Lv." + s.weaponLv : i ? "副炮" : "固定";
    const color = s.support ? SUPPORT[s.support].color : s.weaponId ? WEAPONS[s.weaponId].color : "#a2b5cf";
    return `<button class="shop-seg station-slot${buff ? " boosted" : ""}${selected === i ? " sel" : ""}" style="--tone:${color}"
      ${i ? `draggable="true" data-act="selSeg" data-idx="${i}" data-arg="${i}" aria-pressed="${selected === i}"` : "disabled"}>
      <span>${i ? String(i).padStart(2, "0") : "核心"} · ${text}</span>
      <canvas class="shop-ico" data-unit="${s.support || ""}" data-weapon="${s.weaponId || ""}" data-kind="${s.kind}" width="64" height="64"></canvas>
      <b>${segmentName(s)}</b>${buff ? '<em>攻速 +30%</em>' : ""}</button>`;
  }).join("");
  const linked = segs.flatMap((s,i) => relayRate(segs,i) > 1 ? [`第 ${i} 节 ${segmentName(s)}`] : []);
  const linkText = segs.some(s => s.support === "relay") ?
    `<div class="relay-links">${unitIcon("relay",16)} ${linked.length ? linked.join("、") + " · 攻速 +30%" : "将火控加速器放在两把武器中间"}</div>` : "";
  const hint = selected > 0 && segs[selected] ? `已选第 ${selected} 节 · ${segmentName(segs[selected])}，再点一节交换` : "从蛇头到蛇尾，依次点两节交换，也可拖动换位。";
  return `<div class="panel shop-panel workbench">
      <div class="shop-title-row"><h2>蛇身编组</h2><div class="shop-head"><span>${svgIcon("gold",16)} 金币 ${gold}</span></div></div>
      <div class="shop-body">
        <div class="bench-hint">${hint}</div>${linkText}
        <div class="station-grid" id="shopSegs">${parts}</div>
        <div class="bench-label">辅助装备 <span>每种限装一件，不占主武器位</span></div>
        <div class="unit-offers">${cards}</div>
        <div class="bench-note">可先选一个普通节安装。未选时优先改装空闲普通节，没有空位则装在尾部。${next ? "通过第 " + SUPPORT[next].wave + " 波解锁下一件辅助装备。" : ""}</div>
      </div>
      <div class="shop-footer">
        <button class="alt" data-act="undoShop" ${undo ? "" : "disabled"}>撤销上一步</button>
        <button class="gold" data-act="closeBench">完成编组</button>
      </div>
    </div>`;
}
