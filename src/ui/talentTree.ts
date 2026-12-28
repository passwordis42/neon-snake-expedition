import { META, META_GROUPS, supplySlots, type MetaDef, type MetaGroup } from "../config/meta";
import { bodyCapacity } from "../config/segments";
import { weaponSlots } from "../config/threat";
import type { SaveData } from "../save/migrate";
import { svgIcon } from "./icons";
import { playBayMotion } from "./bayMotion";
import "../styles/talentTree.css";

const branches: Record<MetaGroup, [string,string]> = {
  armor:["装甲","#54efe0"], fire:["火力","#ff997a"], motion:["机动","#74bdff"],
  tactics:["补给","#ffd26b"], growth:["成长","#ccabff"],
};
const symbols: Record<string,string> = {
  hp:"core-head", headShield:"armor-shield", armor:"armor-shield", slots:"seg-normal", revive:"repair-apple", shieldAmp:"res-superconduct", fastReset:"coil",
  bodyArmor:"seg-guard", bodyShield:"armor-shield", bodyHealth:"repair-wrench",
  dmg:"wp-pulse", armory:"wp-shotgun", choice:"ctrl-radar", precision:"wp-sniper", tailDrive:"wp-sawblade", ramCore:"wp-maul",
  traitReserve:"score-crystal", rapidFeed:"evo-gatling", critBoost:"evo-arcrail", ultBoost:"evo-starbreaker", coilStrike:"wp-shockwave",
  medicPower:"wp-kestrel", killCharge:"evo-sunwheel",
  tailRate:"wp-sawwing", tailHaste:"evo-stormblade",
  ult:"ult", cruiseDrive:"dash", dashGuard:"armor-shield", dynamo:"wp-tesla", rudder:"wp-boomerang", breach:"wp-missile", battery:"score-crystal",
  gold:"gold", supply:"fusion-3to1", reroll:"coil", tracking:"ctrl-radar", cache:"wp-harrier", fieldRepair:"repair", appleShield:"repair-apple",
  greed:"gold", xp:"score-crystal", magnet:"res-superconduct", luck:"ult", soul:"soul", tractor:"wp-plasma",
};

export function treeNav() {
  const option=(id:MetaGroup | "all", name:string, color:string)=>
    `<button type="button" data-branch="${id}" aria-controls="talents" style="--branch:${color}">${name}</button>`;
  return `<nav class="talent-nav" aria-label="天赋分类">
    ${option("all","全部","var(--acid)")}
    ${META_GROUPS.map(({id})=>option(id,...branches[id])).join("")}
  </nav>`;
}

function talentCard(d: SaveData, m: MetaDef) {
  const lv = d.meta[m.id] || 0;
  const full = lv >= m.max, cost = full ? 0 : m.cost(lv);
  const steps = Array.from({length:m.max}, (_,i)=>`<i class="${i<lv?"on":""}"></i>`).join("");
  const progress = m.id === "armory" ? weaponSlots(lv) + "/" + weaponSlots(m.max)
    : m.id === "slots" ? bodyCapacity(lv) + "/" + bodyCapacity(m.max) + " 节"
    : m.id === "supply" ? supplySlots(lv) + "/" + supplySlots(m.max) + " 张" : lv + "/" + m.max;
  const need = weaponSlots(lv + (full ? 0 : 1)), cap = bodyCapacity(d.meta.slots || 0);
  const warning = m.id === "armory" && need > cap
    ? `<div class="capacity-note">第 ${need} 个主武器位需长到 ${need} 节，当前上限 ${cap} 节。可提前购买。<button class="alt" data-act="locateCapacity">查看蛇身扩容</button></div>` : "";
  const preview = m.display ? `<span class="talent-value">${m.display(lv)}${full ? "" : " → <b>"+m.display(lv+1)+"</b>"}</span>` : "";
  const price = full ? "已满级" : svgIcon("soul",16) + " " + cost;
  return `<article class="evo-node ${full?"mastered":""}" data-meta="${m.id}">
    <div class="talent-icon">${svgIcon(symbols[m.id],29)}</div>
    <div class="talent-title"><b>${m.name}</b><small>${progress}</small></div>
    <div class="evo-dots">${steps}</div>
    <div class="talent-desc">${m.desc}</div>${warning}
    <div class="talent-buy">${preview}<button data-act="buyMeta" data-arg="${m.id}" aria-label="${m.name} ${full?"已满级":"消耗 "+cost+" 蛇魂"}"
      ${full || d.souls < cost ? "disabled" : ""}>${price}</button></div>
  </article>`;
}

export function treeMarkup(d: SaveData) {
  const groups = META_GROUPS.map(({id,name})=>{
    const nodes = META.filter(m=>m.group===id && m.id!=="bag" && m.id!=="sockets");
    const invested = nodes.reduce((n,m)=>n+(d.meta[m.id]||0),0);
    const limit = nodes.reduce((n,m)=>n+m.max,0);
    return `<section class="talent-group" id="talents-${id}" style="--branch:${branches[id][1]}">
      <h3>${name}<span>${invested} / ${limit}</span></h3>
      <div class="talent-grid">${nodes.map(m=>talentCard(d,m)).join("")}</div></section>`;
  }).join("");
  return `<div class="evo-tree" id="talents">${groups}</div>`;
}

// 分类仅由按钮切换。复用当前页的分组节点，让隐藏的卡片离开键盘焦点和滚动区域。
export function wireTree(panel: HTMLElement, previous = "all") {
  const tabs=Array.from(panel.querySelectorAll<HTMLButtonElement>(".talent-nav button"));
  const tree=panel.querySelector<HTMLElement>(".evo-tree")!;
  const groups=Array.from(tree.querySelectorAll<HTMLElement>(".talent-group"));
  const select=(branch:string)=>{
    panel.dataset.talentBranch=branch;
    tabs.forEach(tab=>tab.setAttribute("aria-current",String(tab.dataset.branch===branch)));
    tree.replaceChildren(...groups.filter(group=>branch==="all" || group.id==="talents-"+branch));
  };
  tabs.forEach(tab=>tab.onclick=()=>{
    select(tab.dataset.branch!);
    panel.scrollTop=0;
    playBayMotion(tree,[{opacity:.55},{opacity:1}],155);
  });
  select(previous);
}
