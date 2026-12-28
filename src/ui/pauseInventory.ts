import type { Game, Run } from "../engine/Game";
import { waveLabel } from "../config/campaign";
import { PERKS, RARITY } from "../config/perks";
import { HEAT_LEVELS, SCHOOL_ICON, SCHOOL_NAME } from "../config/r4";
import { WEAPONS, WEAPON_SCHOOLS, countSchool, schoolBond } from "../config/weapons";
import { dailyAffixById } from "../gameplay/r10";
import { rewardItems } from "../gameplay/rewards";
import { SUPPORT, supportDescription } from "../gameplay/support";
import { selectedTraits } from "../gameplay/superTraits";
import { TAILS } from "../gameplay/tail";
import { chipPack } from "./chipPack";
import { svgIcon, weaponIcon } from "./icons";
import { perkIcon } from "./perkIcons";
import { r34Icon } from "./r34";
import { unitIcon } from "./supportArt";
import { tailIcon } from "./tailIcon";
import { triadPanel } from "./triads";
import "../styles/pauseInventory.css";

export function pauseHeader(g: Game) {
  const r=g.run!, head=r.segs[0];
  const stage=g.phase==="rest" ? "准备区" : "波次 "+waveLabel(r.wave);
  return `<header class="pause-header">
    <h2>暂停</h2><span>${g.trial ? "全解锁试玩 · " : ""}${stage}</span>
    <div class="pause-vitals">
      <span aria-label="蛇头生命"><svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M7 1h6v6h6v6h-6v6H7v-6H1V7h6z"/></svg>${Math.ceil(head.hp)}<small>/${Math.ceil(head.maxHp)}</small></span>
      <span aria-label="护盾">${svgIcon("hp")}${Math.ceil(head.shield||0)}<small>/${Math.ceil(head.shieldMax||0)}</small></span>
      <span aria-label="金币">${svgIcon("gold")}${r.gold}</span>
    </div>
    <button type="button" class="damage-entry" data-act="damageStats">
      <svg aria-hidden="true" viewBox="0 0 20 20"><path stroke="currentColor" stroke-width="3.6" d="M4 17v-6m6 6V6m6 11V2"/></svg>伤害统计
    </button>
  </header>`;
}

// 使用同一份数据绘制物品格和详情，暂停期间只读。
function bonuses(r: Run) {
  const items=rewardItems(r.perks).map(item=>({...item, art:perkIcon(item.icon,42), type:"本局强化", color:"#9fbaff"}));
  const blessings=Object.entries(PERKS).flatMap(([id,p])=>{
    const count=r.perks[id];
    if (!count || items.some(i=>i.id===id)) return [];
    return [{id, art:perkIcon(id,42), type:"祭坛祝福 · "+RARITY[p.r].name, name:p.name,
      description:p.desc, badge:"×"+count, color:RARITY[p.r].color}];
  });
  const ids=r.segs.map(s=>s.weaponId);
  const bonds=WEAPON_SCHOOLS.flatMap(school=>{
    const count=countSchool(ids,school), b=schoolBond(count);
    if (!b.tier) return [];
    return [{
      id:school, name:SCHOOL_NAME[school], art:r34Icon(SCHOOL_ICON[school],42),
      badge:count+" 件", color:"var(--cyan)", type:"流派羁绊 · "+b.tier+" 件",
      description:`本流派伤害 +${Math.round((b.dmgMul-1)*100)}%`+(b.cdMul<1 ? `，冷却时间 −${Math.round((1-b.cdMul)*100)}%` : "")
    }];
  });
  return [...bonds,...items,...blessings];
}

export function pauseDetails(g: Game, arg: string) {
  if (g.state!=="pause" || !g.run) return "";
  const s=arg.startsWith("support-") ? g.run.segs[Number(arg.slice(8))] : null;
  const item=s?.support ? {
    name:SUPPORT[s.support].name, art:unitIcon(s.support,48),
    type:"辅助装备 · Lv."+(s.supportLevel||1), description:supportDescription(s.support,s.supportLevel,s.medicTwin)
  } : bonuses(g.run).find(i=>i.id===arg);
  if (!item) return "";
  return `<div class="inspect-card" data-inspect="pause"><div class="inspect-title">${item.art}
    <div><div class="inspect-kicker">${item.type}</div><b>${item.name}</b></div></div>
    <div class="inspect-line">${item.description}</div></div>`;
}

function slot(art:string, name:string, badge:string, color:string, action:string, disabled=false) {
  return `<span class="chip-badge${disabled ? " offline" : ""}">
    <button class="chip-tile inspect-btn" type="button" style="--grade:${color}" ${action} aria-label="${name}，${disabled ? "停机，" : ""}查看详情">
      ${art}<span class="pause-sr">${name}</span><small>${disabled ? "停机" : badge}</small>
    </button></span>`;
}
const info=(arg:string)=>`data-inspect-pause="${arg}" data-act="inspectPause" data-arg="${arg}"`;

function gear(r: Run) {
  const slots=r.segs.map((s,i)=>{
    if (s.support) return slot(unitIcon(s.support,48),SUPPORT[s.support].name,(s.medicTwin?"双机 ":"辅 ")+(s.supportLevel||1),
      "var(--green)",info("support-"+i),s.paralyzed);
    if (!s.weaponId) return "";
    const w=WEAPONS[s.weaponId], grade=RARITY[s.grade||0];
    const trait=selectedTraits(s.weaponId,s.superTrait).map(t=>t.name).join("、");
    const lv=s.trial ? "试用" : w.evo ? trait ? "特性" : "超级" : "Lv."+s.weaponLv;
    return slot(weaponIcon(s.weaponId,48),[w.name, w.evo ? "" : grade.name,lv,trait].filter(Boolean).join(" · "),lv,
      w.evo ? "var(--acid)" : grade.color,`data-act="inspectSeg" data-inspect-seg="${i}" data-arg="${i}"`,s.paralyzed);
  }).join("");
  const tail=r.tail ? slot(tailIcon(r.tail.id),TAILS[r.tail.id].name,"尾武","var(--cyan)",
    'data-act="inspectOffer" data-inspect-offer="tail" data-arg="tail"') : "";
  return `<div class="pause-grid pause-weapons">${slots}${tail}</div>`;
}

function challenge(r:Run) {
  const tags=r.daily ? r.dailyAffixes.map(id=>{
    const a=dailyAffixById(id as Parameters<typeof dailyAffixById>[0]);
    return `<span class="daily-affix ${a.tone} pause-daily-tag">${a.name}</span>`;
  }).join("") : "";
  const heats=HEAT_LEVELS.filter(h=>h.lv>0 && h.lv<=r.heat)
    .map(h=>`<div class="pause-heat">${h.name} · ${h.desc}</div>`).join("");
  return `${tags ? `<h3>每日挑战词条</h3><div class="pause-daily">${tags}</div>` : ""}
    ${heats ? `<div class="pause-heats">${heats}</div>` : ""}`;
}

export function pauseBuild(g: Game) {
  const r=g.run!, buffs=bonuses(r);
  const compact=!Object.keys(r.chipBag??{}).length;
  const triads=triadPanel(r.triads,g.unlockedWeapons(),g);
  return `<div class="pause-build">
    <div class="pause-columns">
      <section class="chip-kit pause-kit">
        <h3>武装编队 <span>主武器 ${g.armoryUsed()} / ${g.armorySlots()}</span><small>点按图标查看详情</small></h3>
        ${gear(r)}
        <h3>本局强化 <span>·</span> 流派羁绊</h3>
        ${buffs.length ? `<div class="pause-grid pause-buffs">${buffs.map(b=>slot(b.art,b.name,b.badge,b.color,info(b.id))).join("")}</div>` : '<p class="pause-empty">尚未获得强化或激活羁绊</p>'}
        ${compact ? "" : triads}
      </section>
      <div class="pause-rail">${chipPack(r,null,true)}${compact ? triads : ""}</div>
    </div>
    <details class="pause-run"><summary>远征记录 <span>Heat ${r.heat}</span></summary>${g.arsenalNotice()}${challenge(r)}</details>
  </div>`;
}
