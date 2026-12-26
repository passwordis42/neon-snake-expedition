import { CHIP_IDS, CHIPS, type ChipId } from "../config/chips";
import { RARITY } from "../config/perks";
import { WEAPONS, type WeaponId } from "../config/weapons";
import { permanentKit } from "../gameplay/hangar";
import { inspectChipHtml } from "../gameplay/r10";
import type { Game, Run } from "../engine/Game";
import { linksWeapon, SOCKET_COUNT, openSockets, type Loadout } from "../gameplay/chipKit";
import { CHIP_HINT, chipIcon } from "./chipIcons";

type PackView = Loadout & { segs: { weaponId: WeaponId | null }[] };

function linkText(r: PackView, id: ChipId): string {
  if (CHIPS[id].group !== "build") return "";
  const links = r.segs.flatMap(s => s.weaponId && linksWeapon(id, s.weaponId) ? [WEAPONS[s.weaponId].name] : []);
  if (id === "blast_core" && r.chips.includes("heat_core")) links.push("热能殉爆");
  if (id === "edge_core" || id === "arc_core") links.push(r.chips.includes("tail_blade") ? "等离子尾刃" : "常驻尾刃");
  if (id === "heat_core" && r.chips.includes("blast_core")) links.push("爆破扩容");
  return links.length ? "联动 · " + [...new Set(links)].join("、") : CHIP_HINT[id];
}

/** 机库与补给站共用物品格。点击只查看详情，明确确认后才会修改装配。 */
export function chipPack(r: PackView, target: ChipId | null): string {
  const slots = openSockets(r);
  const grade = (id: ChipId) => r.chipBag?.[id] ?? 0;
  const finds = r.chipFinds ?? [];
  const bag = CHIP_IDS.filter(id => r.chipBag?.[id] !== undefined && !r.chips.includes(id));
  bag.sort((a,b) => Number(finds.includes(b)) - Number(finds.includes(a)) || grade(b) - grade(a));

  function tile(id: ChipId, port: boolean) {
    const q = RARITY[grade(id)];
    const fresh = !port && finds.includes(id);
    const selected = target === id;
    const badge = selected ? "已选" : fresh ? "新" : "";
    const status = port ? (target ? "可替换" : "已装配") : badge;
    return `<button type="button" class="chip-tile ${port ? "chip-port" : "chip-item"}${selected ? " picked" : ""}"
      data-act="inspectC" data-inspect-c="${id}" data-arg="${id}" style="--grade:${q.color}"
      aria-label="${CHIPS[id].name}，${q.name}${status ? "，" + status : ""}，查看详情">
        ${chipIcon(id, 50)}
        <b>${CHIPS[id].name.replace(/芯片$/, "")}</b><small>${q.name}</small>
        ${badge ? `<em>${badge}</em>` : ""}
      </button>`;
  }

  const sockets = Array.from({length: SOCKET_COUNT}, (_, i) => {
    const id = r.chips[i];
    if (id) return tile(id,true);
    const locked = i >= slots;
    const path = locked
      ? "M7 10V8a5 5 0 0 1 10 0v2M5 10h14v11H5ZM12 14v3"
      : "M4 12h16M12 4v16";
    return `<div class="chip-port chip-empty${locked ? " locked" : ""}" role="img" aria-label="槽位 ${i+1}，${locked ? "未解锁" : "空槽"}">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="${path}"/></svg>
    </div>`;
  }).join("");
  const cards = bag.map(id => tile(id,false)).join("");
  const swap = target ? `<div class="chip-swap" role="status">
    <span>选一个槽位换入<b>${CHIPS[target].name.replace(/芯片$/, "")}</b></span>
    <button type="button" class="alt" data-act="cancelSwap">取消</button></div>` : "";
  return `<section class="station-section chip-kit">
    <div class="chip-strip chip-sockets${r.chips.length ? "" : " vacant"}">
      <h3>芯片槽 <span>${slots ? r.chips.length + " / " + slots : "背包未解锁"}</span>
        <small>${slots && slots < SOCKET_COUNT ? "在机库扩容" : ""}</small></h3>
      ${swap}${sockets}
    </div>
    <h4>${slots ? "芯片背包" : "暂存区"} <span>${bag.length}</span>
      ${cards ? `<small>${slots ? "点选芯片查看与装配" : "在机库解锁背包后可装配"}</small>` : ""}</h4>
    ${cards ? `<div class="chip-grid">${cards}</div>` : `<div class="chip-empty-pack">${r.chips.length ? "芯片已全部装配" : "暂无芯片，击败首领必掉 1 枚"}</div>`}
  </section>`;
}

/** 使用显示该物品的背包计算品质和联动，暂停界面只读。 */
export function chipPackDetails(g: Game, id: ChipId, fromHover: boolean): string {
  const inLab = g.state === "menu" && !!document.querySelector(".lab-panel .chip-kit");
  const inShop = g.state === "ui" && !!document.querySelector(".station-service .chip-kit");
  const kit = inLab ? { ...permanentKit(g.save.data), segs: [] } : g.run;
  if (!kit || !CHIP_IDS.includes(id)) return "";
  const grade = kit.chipBag?.[id] ?? 0;
  const slots = openSockets(kit);
  const active = kit.chips.includes(id);
  const links = linkText(kit,id);
  const current = inLab ? undefined : g.run?.chipInUse?.[id];
  const pending = active && current !== undefined && current < grade
    ? `<div class="chip-link">实战仍为${RARITY[current].name}，请在维修与芯片确认升品</div>` : "";
  let extra = links ? `<div class="chip-link">${links}</div>` : "";
  if (!fromHover && (inLab || inShop) && (active || kit.chipBag?.[id] !== undefined)) {
    const target = g.chipTarget;
    const label = !slots ? "背包未解锁"
      : active ? target ? "换入" + CHIPS[target].name : "卸下芯片"
      : target === id ? "请点选已装配的芯片" : kit.chips.length >= slots ? "选择替换槽位" : "装配芯片";
    extra += `<button type="button" class="inspect-equip${active && !target ? " alt" : ""}" data-act="equipChip" data-arg="${id}"
      ${!slots || target === id ? "disabled" : ""}>${label}</button>`;
  }
  return inspectChipHtml(id,grade,pending+extra);
}

/** 暂停可查阅库存，回机库或补给站装配。 */
export function pauseKit(r: Run): string {
  const badge = (id: ChipId) => {
    const grade = r.chipBag?.[id] ?? 0;
    const q = RARITY[grade];
    return `<span class="chip-badge" data-inspect-c="${id}" style="color:${q.color}">
      ${chipIcon(id, 22)} ${q.name} · ${CHIPS[id].name}
      <button type="button" class="inspect-btn" data-act="inspectC" data-arg="${id}" aria-label="芯片详情">i</button></span>`;
  };
  const stored = CHIP_IDS.filter(id => r.chipBag?.[id] !== undefined && !r.chips.includes(id));
  return `<h3>机甲芯片　${openSockets(r) ? r.chips.length + " / " + openSockets(r) : "背包未解锁"}</h3>
    <div class="chip-strip">${r.chips.map(badge).join("") || '<span class="sub">尚未装配芯片</span>'}</div>
    ${stored.length ? `<h3>${openSockets(r) ? "背包 · 回补给站装配" : "暂存区 · 回机库解锁背包"}</h3><div class="chip-strip">${stored.map(badge).join("")}</div>` : ""}`;
}
