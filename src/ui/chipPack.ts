import { CHIP_IDS, CHIPS, type ChipId } from "../config/chips";
import { RARITY } from "../config/perks";
import { WEAPONS, type WeaponId } from "../config/weapons";
import type { Run } from "../engine/Game";
import { chipEffect, linksWeapon, SOCKET_COUNT, openSockets, type Loadout } from "../gameplay/chipKit";
import { CHIP_HINT, chipIcon } from "./chipIcons";

type PackView = Loadout & { segs: { weaponId: WeaponId | null }[] };

function linkText(r: PackView, id: ChipId): string {
  if (CHIPS[id].group !== "build") return CHIP_HINT[id];
  const links = r.segs.flatMap(s => s.weaponId && linksWeapon(id, s.weaponId) ? [WEAPONS[s.weaponId].name] : []);
  if (id === "blast_core" && r.chips.includes("heat_core")) links.push("热能殉爆");
  if (id === "edge_core" || id === "arc_core") links.push(r.chips.includes("tail_blade") ? "等离子尾刃" : "常驻尾刃");
  if (id === "heat_core" && r.chips.includes("blast_core")) links.push("爆破扩容");
  return links.length ? "联动 · " + [...new Set(links)].join("、") : CHIP_HINT[id];
}

export function chipPack(r: PackView, target: ChipId | null): string {
  const slots = openSockets(r);
  const full = r.chips.length >= slots;
  const grade = (id: ChipId) => r.chipBag?.[id] ?? 0;
  const finds = r.chipFinds ?? [];
  const bag = CHIP_IDS.filter(id => r.chipBag?.[id] !== undefined && !r.chips.includes(id));
  bag.sort((a,b) => Number(finds.includes(b)) - Number(finds.includes(a)) || grade(b) - grade(a));

  const sockets = Array.from({ length: SOCKET_COUNT }, (_, i) => {
    const id = r.chips[i];
    if (!id) return `<div class="chip-port ${i >= slots ? "locked" : ""}"><b>${i >= slots ? "机库" : "＋"}</b>${i >= slots ? "解锁" : "空槽"}</div>`;
    const quality = RARITY[grade(id)];
    return `<button class="chip-port" data-act="equipChip" data-arg="${id}" style="--grade:${quality.color}"
      aria-label="${target ? "替换" : "卸下"}${CHIPS[id].name}" title="${chipEffect(id, grade(id))}">
      ${chipIcon(id,30)}<b>${CHIPS[id].name.replace("芯片","")}</b>${quality.name} · ${target ? "替换" : "卸下"}</button>`;
  }).join("");
  const equipped = r.chips.map(id => `<details class="chip-active" style="--grade:${RARITY[grade(id)].color}">
    <summary>${CHIPS[id].name}　${linkText(r,id)}</summary>${chipEffect(id, grade(id))}</details>`).join("");
  const cards = bag.map(id => {
    const quality = RARITY[grade(id)];
    return `<article class="chip-item" style="--grade:${quality.color}">
      ${chipIcon(id,36)}
      <div><b>${quality.name} · ${CHIPS[id].name}</b>${finds.includes(id) ? "<em>新</em>" : ""}
        <small>${linkText(r,id)}</small></div>
      <button data-act="equipChip" data-arg="${id}" ${!slots || id === target ? "disabled" : ""}>${!slots ? "暂存" : id === target ? "已选" : full ? "替换" : "装配"}</button>
      <p>${chipEffect(id, grade(id))}</p>
    </article>`;
  }).join("");
  return `<section class="station-section chip-kit">
    <div class="chip-strip chip-sockets">
      <h3>机甲芯片　${slots ? r.chips.length + " / " + slots : "去机库解锁背包"}</h3>
      ${target ? `<div class="chip-swap" role="status">选一个槽位，换入${CHIPS[target].name}<button class="alt" data-act="cancelSwap">取消</button></div>` : ""}
      ${sockets}
    </div>
    ${equipped}
    <h4>${slots ? "永久背包" : "暂存区"} · ${bag.length}</h4>
    ${cards ? `<div class="chip-grid">${cards}</div>` : "<p>没有待装配的芯片。敌人偶尔掉落，首领必掉 1 枚。拾取后自动保存到本机。</p>"}
  </section>`;
}

/** 暂停可查阅库存，回机库或补给站装配。 */
export function pauseKit(r: Run): string {
  const badge = (id: ChipId) => {
    const grade = r.chipBag?.[id] ?? 0;
    const q = RARITY[grade];
    return `<span class="chip-badge" data-inspect-c="${id}" title="${chipEffect(id, grade)}" style="color:${q.color}">
      ${chipIcon(id, 22)} ${q.name} · ${CHIPS[id].name}
      <button type="button" class="inspect-btn" data-act="inspectC" data-arg="${id}" aria-label="芯片详情">i</button></span>`;
  };
  const stored = CHIP_IDS.filter(id => r.chipBag?.[id] !== undefined && !r.chips.includes(id));
  return `<h3>机甲芯片　${openSockets(r) ? r.chips.length + " / " + openSockets(r) : "背包未解锁"}</h3>
    <div class="chip-strip">${r.chips.map(badge).join("") || '<span class="sub">尚未装配芯片</span>'}</div>
    ${stored.length ? `<h3>${openSockets(r) ? "背包 · 回补给站装配" : "暂存区 · 回机库解锁背包"}</h3><div class="chip-strip">${stored.map(badge).join("")}</div>` : ""}`;
}
