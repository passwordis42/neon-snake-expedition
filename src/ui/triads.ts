import { skipsAfterRefresh, type ShopSkips } from "../gameplay/supply";
import { fusionLabel, fusionPoints } from "../gameplay/fusionPower";
import { fusionParts } from "../gameplay/weaponFusion";
import type { Game } from "../engine/Game";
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

function rowHtml({ ev, parts, count, fused, ready, active }: TriadProgress, g?: Game) {
  const w = WEAPONS[ev.to];
  const partsHtml = parts.map(({ id, lv }) => {
    const state = lv ? `Lv${lv}` : "缺";
    const attrs = g ? inspect(g,id,lv) : "";
    return `<button type="button" ${attrs} class="${lv ? "owned" : ""}" aria-label="${WEAPONS[id].name} ${state}">${weaponIcon(id, 28)}<em>${state}</em></button>`;
  }).join("");
  const title = ready ? "可合体" : fused ? "超级武器" : active ? "同协" : `${count}/3`;
  const effect = ready || fused ? w.desc : ev.effect;
  return `<div class="triad-row ${ready ? "ready" : active || fused ? "active" : ""}" data-recipe="${ev.to}">
    ${weaponIcon(ev.to, 39)}
    <div class="triad-copy"><strong>${title} · ${ready || fused ? w.name : ev.name}</strong>
      ${!ready && !fused ? `<span class="triad-goal">全员 Lv.${FUSION_LEVEL} → ${w.name}</span>` : ""}
      ${!fused ? `<div class="triad-parts">${partsHtml}</div>` : ""}
      <div class="pause-effect">${effect}</div>
    </div>
    ${ready ? `<button type="button" data-act="fuseEvo" data-arg="${ev.to}">合成${w.name}<small>预览蛇身与挂点变化</small></button>` : ""}
  </div>`;
}

export function triadPanel(progress: TriadProgress[], unlocked: readonly WeaponId[], g?: Game): string {
  const rows = progress.filter((p) => p.parts.every(({ id }) => unlocked.includes(id)));
  const priority = (p: TriadProgress) => p.ready ? 5 : p.fused ? 4 : p.count;
  const relevant = rows.filter((p) => p.count >= 2 || p.fused).sort((a, b) => priority(b) - priority(a));
  if (!relevant.length) {
    const first = rows.find((p) => p.count > 0);
    if (first) relevant.push(first);
  }
  if (!relevant.length) return "";
  const html = relevant.map(p=>rowHtml(p,g));
  const visible = Math.max(1, relevant.filter((p) => p.ready).length);
  const rest = html.slice(visible);
  return `<section class="triad-panel">
    <h3>三件同协 <small>正式装配即可，无需相邻</small></h3>
    ${html.slice(0, visible).join("")}
    ${rest.length ? `<details><summary>更多同协与超级武器（${rest.length}）</summary>${rest.join("")}</details>` : ""}
  </section>`;
}

function inspect(g: Game, id: WeaponId, level = 0): string {
  // 与进度计算一致，同款多把时展示本配方计入的最高等级正式装配。
  const segs = g.run!.segs;
  const slot = segs.reduce((best,s,i)=>s.weaponId === id && !s.trial && (!level || s.weaponLv === level)
    && (best<0 || (s.grade??0)>(segs[best].grade??0)) ? i : best,-1);
  return slot < 0 ? `data-inspect-w="${id}" data-act="inspectW" data-arg="${id}"`
    : `data-inspect-seg="${slot}" data-act="inspectSeg" data-arg="${slot}"`;
}

function blueprint(g: Game, p: TriadProgress, after: ShopSkips) {
  const pieces = p.ready ? fusionParts(g.run!.segs,p.ev) : undefined;
  const points = pieces ? fusionPoints([pieces.main,pieces.second,pieces.third]) : g.run!.segs.find(s=>s.weaponId===p.ev.to)?.fusionPoints;
  const { parts, ev, ready, fused, active, count } = p;
  const gun = WEAPONS[ev.to];
  const tracking = g.run!.trackedRecipe === ev.to;
  const trackNote = g.run!.shopRerollN ? "下波起 · " : "";
  const missing = parts.filter(part=>!part.lv);
  const unavailable = missing.filter(part=>(after[part.id]??0)>=3);
  const tip = unavailable.length && unavailable.length===missing.length ?
    "本次刷新抽不到缺件，离站重进可恢复" :
    `${count ? "" : "装上首件后，"}每波首次付费刷新，${unavailable.length?"仅可抽的":""}缺件权重 ×${g.talent("tracking")}`;
  const materials = parts.map(({id, lv}) => {
    const w = WEAPONS[id];
    const full = lv >= FUSION_LEVEL;
    const stopped = !fused && !lv && (after[id]??0)>=3;
    const label = fused ? "已合体" : lv ? `Lv${lv}` : !stopped ? "未装配" :
      (g.run!.shopSkips?.[id]??0)>=3 ? "已下架" : "再刷下架";
    const level = Math.min(1, lv/FUSION_LEVEL);
    return `<button type="button" class="fusion-part ${fused ? "used" : full ? "full" : lv ? "owned" : "absent"}"
      style="--tone:${w.color}" ${inspect(g,id,lv)} aria-label="${w.name} · ${label}，查看详情">
      <span class="fusion-glyph">${weaponIcon(id,84)}</span>
      <b>${w.name}</b>
      <span class="fusion-level${stopped?" stopped":""}">${label}${lv && !full && !fused ? `<small> / ${FUSION_LEVEL}</small>` : ""}</span>
      <span class="fusion-meter"><i style="width:${fused ? 100 : 100*level}%"></i></span>
    </button>`;
  }).join("");
  const paths = parts.map(({lv},i) => {
    const x = 50 + i*100;
    const d = i === 1 ? "M150 0V36" : `M${x} 0v7l${i ? -6 : 6} 9H${i ? 164 : 136}L150 36`;
    return `<path d="${d}" class="${lv || fused ? "online" : ""}"/>`;
  }).join("");
  const state = ready ? "可合体" : fused ? "已合体" : active ? "已激活" : `已装配 ${count}/3`;
  const remaining = parts.filter(part=>part.lv<FUSION_LEVEL).length;
  const next = active ? `还需 ${remaining} 件升到 Lv${FUSION_LEVEL}` : "装齐激活同协 · 三件 Lv" + FUSION_LEVEL + " 可合体";
  return `<article id="plan-${ev.to}" data-recipe="${ev.to}" class="fusion-plan ${ready ? "ready" : fused ? "fused" : active ? "active" : "pending"}" style="--result:${gun.color}" aria-label="${gun.name}合体配方">
    <header>
      <strong>同协 · ${ev.name}</strong>
      <span class="fusion-state">${state}</span>
      ${!fused ? `<div>${ev.effect}</div>` : ""}
    </header>
    <div class="fusion-diagram">
      <div class="fusion-parts">${materials}</div>
      <svg class="fusion-traces" viewBox="0 0 300 36" preserveAspectRatio="none" fill="none" aria-hidden="true">${paths}</svg>
      <button type="button" class="fusion-result" ${inspect(g,ev.to)} aria-label="${gun.name}，查看详情">
        <span class="fusion-orbit">${weaponIcon(ev.to,104)}</span>
        <strong>超级武器 · ${gun.name}</strong>
      </button>
    </div>
    <footer>${ready ? `<span>合体基础伤害 ${fusionLabel(points)}</span>
      <button type="button" data-act="fuseEvo" data-arg="${ev.to}">合成${gun.name}</button>`
      : fused ? "已合为一节 · 基础伤害 " + fusionLabel(points) : active ? next : `<span class="track-rule">${unavailable.length===missing.length?"":trackNote}${tip}</span>
        <button data-act="trackRecipe" data-arg="${ev.to}" aria-pressed="${tracking}">${tracking?"取消追踪":g.run!.trackedRecipe?"改追此配方":"追踪配方"}</button>`}</footer>
  </article>`;
}

/** 只列本局已经解锁全部材料的配方，优先展示能立刻合成的武器。 */
export function fusionHtml(g: Game): string {
  const unlocked = g.unlockedWeapons();
  const rank = (p: TriadProgress) => p.ready ? 5 : p.fused ? 4 : p.count;
  const rows = g.run!.triads.filter(p => p.parts.every(part => unlocked.includes(part.id)))
    .sort((a,b) => rank(b)-rank(a));
  if (!rows.length) return '<div class="triad-guide">解锁同组的三件基础武器后，可在此查看超级武器配方。</div>';
  const initial = rows.find(p => p.ready) ?? rows.find(p => p.ev.to===g.run!.trackedRecipe) ?? rows[0];
  const after = skipsAfterRefresh(g.run!.shopOffers,g.run!.shopSkips);
  const cards = rows.map(p => {
    const { to } = p.ev;
    const progress = p.ready ? "可合体" : p.fused ? "已合体" : p.active ? "同协" : p.count+"/3";
    const id = "recipe-"+to;
    return `${rows.length > 1 ? `<input class="fusion-switch" type="radio" id="${id}" name="recipe" aria-controls="plan-${to}" ${p===initial ? "checked" : ""}>
      <label for="${id}" class="fusion-choice ${p.ready ? "ready" : ""}">
        ${weaponIcon(to,36)}<span><b>${WEAPONS[to].name}</b>${g.run!.trackedRecipe===to ? "追踪中" : progress}</span>
      </label>` : ""}${blueprint(g,p,after)}`;
  }).join("");
  return `<section class="fusion-rack ${rows.length === 1 ? "solo" : ""}" aria-label="超级武器配方"
    style="--plans:${rows.length};--compact-plans:${rows.length>5?Math.ceil(rows.length/2):rows.length};--compact-row:${rows.length>5?3:2}">${cards}</section>`;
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
