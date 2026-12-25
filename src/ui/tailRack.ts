import type { Game } from "../engine/Game";
import { TAIL_IDS, TAILS, TAIL_MODS, tailStats, tailCost, type TailMod, type TailId } from "../gameplay/tail";
import "../styles/tailRack.css";

const blades:Record<TailId,string> = {
  blade:"M5 9L23 18L43 6L35 22L24 30L12 24Z",
  saber:"M13 34L22 13L43 3L35 20L19 37Z",
  axe:"M8 16L20 13L30 4L28 14L36 21L45 18Q43 36 29 40L31 28L20 18Z",
  saw:"M9 29L13 27L12 23L18 21L18 16L23 16L24 10L29 11L33 5L40 7L44 14L40 20L41 24L36 25L36 30L31 30L29 36L25 34L20 40Z",
  hammer:"M12 9L21 2L46 27L37 37L33 36L10 14Z",
};
function tailIcon(id:TailId) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true" stroke="#101528" stroke-width="1.7" stroke-linejoin="round">
    <path fill="#7891b8" d="M4 41L26 15L32 21L10 46Z"/><path fill="currentColor" d="${blades[id]}"/>
    <path fill="#efffff" d="M12 33L25 17L30 21L16 36Z"/><circle cx="14" cy="34" r="4" fill="currentColor"/></svg>`;
}
export function tailRack(g:Game, tabs:string) {
  const r = g.run!, rig = r.tail!, body = r.segs.length-1;
  const stats = tailStats(rig,body);
  const limit = g.dailyMods().shopBuyLimit;
  const equipment = TAIL_IDS.map(id => {
    const w = TAILS[id], on = id === rig.id, locked = w.wave > rig.unlockedWave;
    return `<button data-act="fitTail" data-arg="${id}" style="--tone:#${w.color.toString(16).padStart(6,"0")}" aria-pressed="${on}" ${on||locked?"disabled":""}>
      ${tailIcon(id)}<span>${w.name}<small>${on?"已装备":locked?`过 ${w.wave} 波 · 下局`:"换装"}</small></span></button>`;
  }).join("");
  const upgrades = (Object.keys(TAIL_MODS) as TailMod[]).map(mod => {
    const rule = TAIL_MODS[mod], lv = rig[mod], price = tailCost(rig,mod);
    const reason = lv >= rule.cap ? "已满级" : body < rule.min ? `需 ${rule.min} 节` : limit > 0 && r.shopBuys >= limit ? "已限购" : r.gold < price ? `差 ${price - r.gold} 金币` : "";
    const desc = mod === "wave" && lv ? "每级剑气伤害 +50%" : rule.desc;
    return `<button data-act="modTail" data-arg="${mod}" ${reason?"disabled":""}>
      <span>${rule.name} ${lv}/${rule.cap}<small>${desc}</small></span><b>${reason || price+" 金币"}</b></button>`;
  }).join("");
  return `<section class="station-stock tail-rack">${tabs}
    <div class="tail-choice">${equipment}</div>
    <p><b>${stats.name}</b> · 伤害 ${+stats.damage.toFixed(1)} / ${stats.period} 秒 · 长度 ${stats.reach}　${stats.effect}</p>
    <div class="tail-upgrades">${upgrades}</div>
    <p class="tail-tip">${body < 8 ? "蛇身越长，尾武越强。8 节可学剑气" : `S 形走位，让蛇尾往两侧各甩 ${stats.angle}°${stats.wave?" 释放剑气":"（需学习剑气）"}`}。换装保留改装，不占主武器位。<span>推荐搭配尾刃伺服器和御刃天枢。</span></p>
  </section>`;
}

// 已解锁的尾武可自由切换。金币购买的是本局尾座改装，换武器不丢等级。
export function modifyTail(g:Game, act:string, arg:string) {
  const r = g.run, rig = r?.tail;
  if (!r || !rig) return;
  if (act === "fitTail") {
    const id = arg as TailId;
    if (!TAIL_IDS.includes(id) || id === rig.id || TAILS[id].wave > rig.unlockedWave) return;
    g.snapshotShop();
    rig.id = id;
  } else {
    if (!Object.hasOwn(TAIL_MODS,arg)) return;
    const mod = arg as TailMod, rule = TAIL_MODS[mod], price = tailCost(rig,mod);
    const limit = g.dailyMods().shopBuyLimit;
    if (rig[mod] >= rule.cap || r.segs.length-1 < rule.min || price > r.gold || limit > 0 && r.shopBuys >= limit) return;
    g.snapshotShop();
    r.gold -= price;
    r.shopBuys++;
    rig[mod]++;
  }
  g.renderShop();
}
