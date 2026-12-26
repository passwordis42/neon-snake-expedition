import { FUSION_LEVEL, WEAPONS, type TriadProgress, type WeaponId } from "../config/weapons";
import { weaponIcon } from "./icons";

/** 只在选这张牌能直接凑齐或推进一套已激活的同协时提示。 */
export function triadHint(rows: TriadProgress[], id: WeaponId, selectedLevel?:number): string {
  const match = rows.find((p) => !p.fused && p.count === 2 && p.parts.some((w) => w.id === id && !w.lv));
  if (match) return `<div class="triad-hint">激活同协 · ${match.ev.name}</div>`;
  const link = rows.find((p) => p.active && !p.fused && p.parts.some((w) => w.id === id && w.lv < FUSION_LEVEL));
  if (!link) return "";
  const final = (selectedLevel===undefined || selectedLevel>=FUSION_LEVEL-1) && link.parts.every((w) => w.lv >= FUSION_LEVEL - (w.id === id ? 1 : 0));
  return `<div class="triad-hint">${final ? "可合体" : "同协"} · ${WEAPONS[link.ev.to].name}</div>`;
}

function rowHtml({ ev, parts, count, fused, ready, active }: TriadProgress) {
  const w = WEAPONS[ev.to];
  const partsHtml = parts.map(({ id, lv }) => {
    const state = lv ? `Lv${lv}` : "缺";
    return `<span class="${lv ? "owned" : ""}">${weaponIcon(id, 21)}${WEAPONS[id].name} <em>${state}</em></span>`;
  }).join("");
  const title = ready ? "可合体" : fused ? "超级武器" : active ? "同协" : `${count}/3`;
  const effect = ready || fused ? w.desc : ev.effect;
  return `<div class="triad-row ${ready ? "ready" : active || fused ? "active" : ""}" data-recipe="${ev.to}">
    ${weaponIcon(ev.to, 39)}
    <div class="triad-copy"><strong>${title} · ${ready || fused ? w.name : ev.name}</strong>
      ${!ready && !fused ? `<span class="triad-goal">全员 Lv${FUSION_LEVEL} → ${w.name}</span>` : ""}
      ${!fused ? `<div class="triad-parts">${partsHtml}</div>` : ""}
      <div>${effect}</div>
    </div>
    ${ready ? `<button type="button" data-act="fuseEvo" data-arg="${ev.to}">合成${w.name}<small>消耗三件与改装 · 空出两格</small></button>` : ""}
  </div>`;
}

export function triadPanel(progress: TriadProgress[], unlocked: readonly WeaponId[], shop = false): string {
  const rows = progress.filter((p) => p.parts.every(({ id }) => unlocked.includes(id)));
  const priority = (p: TriadProgress) => p.ready ? 5 : p.fused ? 4 : p.count;
  const relevant = rows.filter((p) => p.count >= 2 || p.fused).sort((a, b) => priority(b) - priority(a));
  if (!relevant.length && shop) return "";
  if (!relevant.length) {
    const first = rows.find((p) => p.count > 0);
    if (first) relevant.push(first);
  }
  if (!relevant.length) return "";
  const html = relevant.map(rowHtml);
  const visible = Math.max(1, relevant.filter((p) => p.ready).length);
  const rest = html.slice(visible);
  return `<section class="triad-panel">
    ${shop ? "" : "<h3>三件同协 · 正式装备即可生效，无需相邻</h3>"}
    ${html.slice(0, visible).join("")}
    ${rest.length ? `<details><summary>更多同协与超级武器（${rest.length}）</summary>${rest.join("")}</details>` : ""}
  </section>`;
}

export function triadHud(rows: TriadProgress[]): string {
  const ready = rows.find((p) => p.ready);
  const active = rows.filter((p) => p.active && !p.fused);
  const fused = rows.filter((p) => p.fused);
  const first = ready ?? active[0] ?? fused[0];
  if (!first) return "";
  const n = active.length + fused.length;
  const label = ready ? "可合体" : first.fused ? "超级" : "同协";
  const name = ready || first.fused ? WEAPONS[first.ev.to].name : first.ev.name;
  return `<button type="button" class="hud-evo ${ready ? "ready" : ""}" data-act="triads" title="暂停查看同协详情">${label} · ${name}${n > 1 ? ` +${n - 1}` : ""} ›</button>`;
}
