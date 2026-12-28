import { turnsPerSecond } from "../config/attackSpeed";
import "../styles/codex.css";
import { assetUrl } from "../assets/assetUrl";
import { BOSSES, CHAPTERS, WAVES_PER_CH } from "../config/campaign";
import { CHIP_GROUPS, CHIP_IDS, CHIPS, minChipGrade } from "../config/chips";
import { ENEMY } from "../config/enemies";
import { RARITY } from "../config/perks";
import { ELITE_MODS, type EliteAffix } from "../config/r3";
import { AFFIX_ICON, SCHOOL_NAME } from "../config/r4";
import { PORTRAIT_BY_SNAKE } from "../config/r5";
import { SNAKES, SNAKE_IDS } from "../config/snakes";
import { BASE_WEAPON_IDS, EVOS, FUSION_LEVEL, WEAPONS, triadProgress, weaponSchool, type TriadProgress, type WeaponId } from "../config/weapons";
import type { Game } from "../engine/Game";
import { GRADES } from "../gameplay/armament";
import { chipEffect, equippedGrade, linksWeapon } from "../gameplay/chipKit";
import { fusionLabel, fusionPoints, MAX_FUSION_POINTS } from "../gameplay/fusionPower";
import { fusionParts } from "../gameplay/weaponFusion";
import { missingSignature, signatureGoal } from "../gameplay/hangar";
import { specialCap, variantDesc, variantName, type Tier } from "../gameplay/weaponMods";
import { arsenalGoalsHtml } from "./arsenal";
import { playBayMotion } from "./bayMotion";
import { chipIcon } from "./chipIcons";
import { weaponIcon } from "./icons";
import { r34Icon } from "./r34";

const tabs = {
  weapons:"武器与变种", triads:"同协与合体", chips:"机甲芯片",
  snakes:"机甲蛇", enemies:"敌兵与精英", bosses:"首领档案",
};
export type CodexTab = keyof typeof tabs;
const compactTabs:Record<CodexTab,string> = {
  weapons:"武器", triads:"合体", chips:"芯片", snakes:"机甲", enemies:"敌兵", bosses:"首领",
};

interface Entry {
  id:string;
  name:string;
  tone:string;
  icon:string;
  art:string;
  label:string;
  status:string;
  description:string;
  details:string;
}
type Index = { summary:string; entries:Entry[]; progress?:string };
const image = (key:string) => `<img alt="" src="${assetUrl(key+".webp")}">`;
const glyph = (id:WeaponId) => `<canvas class="shop-ico" data-weapon="${id}" width="112" height="112"></canvas>`;
const info = (label:string, text:string) => `<div class="cx-note"><b>${label}</b><p>${text}</p></div>`;
const stats = (rows:[string,number|string][]) => `<dl class="cx-stats">${rows.map(([name,value]) =>
  `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
const summary = (title:string, note:string) => `<div class="cx-summary"><b>${title}</b><span>${note}</span></div>`;
const jump = (tab:CodexTab, id:string, text:string) =>
  `<button data-act="codexTab" data-arg="${tab}:${id}">${text}<i aria-hidden="true">›</i></button>`;
const level = (n:number) => `Lv.${n}`;

function weaponIndex(g:Game, available:WeaponId[], recipes:TriadProgress[]): Index {
  const summary = g.arsenalNotice() + arsenalGoalsHtml(g.save.data);
  const entries = available.map(id => {
    const w = WEAPONS[id];
    const copies = g.run?.segs.filter(s => s.weaponId === id) || [];
    const best = Math.max(0,...copies.filter(s => !s.trial).map(s => s.weaponLv));
    const status = best ? "已装配 " + level(best) : copies.length ? "试用中" : "已解锁";
    const links = recipes.filter(p => p.parts.some(part => part.id === id)).map(p =>
      jump("triads",p.ev.to,WEAPONS[p.ev.to].name + (g.run?.trackedRecipe===p.ev.to ? " · 追踪中" : "")));
    const parts = [
      stats([["基础伤害",w.dmg],[w.cd ? (id==="harrier" ? "装填间隔" : "攻击间隔") : "转速",w.cd ? w.cd.toFixed(2)+" 秒" : turnsPerSecond().toFixed(2)+" 圈/秒"],[id==="blade" ? "外圈直径" : "射程",id==="blade" ? 2 * w.range : w.range || "原地布雷"]]),
      `<section class="cx-variants"><h4>变种 · ${variantName(id)}</h4>
        <p><b>一阶</b>${variantDesc(id)}</p><p><b>二阶</b>${variantDesc(id,4)}</p></section>`,
      links.length ? info("可合成",`<span class="cx-links">${links.join("")}</span>`) : "",
      `<details class="cx-grades"><summary>武器品质和等级有什么区别？</summary>
        <p>同级时，品质越高，基础伤害和攻速越高。下表以普通品质为基准。</p>
        <table><thead><tr><th>品质</th><th>伤害</th><th>攻速</th><th>专属强化</th></tr></thead>
        <tbody>${GRADES.map((grade,i) => `<tr><th style="color:${RARITY[i].color}">${RARITY[i].name}</th>
          <td>×${grade.damage}</td><td>×${grade.rate}</td><td>${specialCap(i as Tier)} 阶</td></tr>`).join("")}</tbody></table>
        <p>三种正式武器都升到 ${level(FUSION_LEVEL)} 后才能合体。材料品质越高，合体后的基础伤害越高，最多 +100%。</p>
      </details>`,
    ];
    return { id, name:w.name, tone:w.color, icon:glyph(id), art:image("turrets/"+id),
      label:SCHOOL_NAME[weaponSchool(id)] + (w.airborne ? " · 飞行" : ""), status,
      description:w.desc, details:parts.join("") };
  });
  const left = BASE_WEAPON_IDS.length - entries.length;
  const progress = left > 0 ? `<aside class="cx-unseen">
    <b>未解锁 · ${left} 件</b><progress value="${entries.length}" max="${BASE_WEAPON_IDS.length}" aria-label="基础武器收集进度"></progress>
    <p>击败首领获得武器点。回机库选择型号，解锁后加入新远征的补给站和武器箱。</p>
    ${g.run ? "" : '<button data-act="labTab" data-arg="weapons">前往武器研发</button>'}
  </aside>` : "";
  return { summary, entries, progress };
}

function fusionGuide(points?:number) {
  const bonus=points===undefined ? "最高 +100%" : fusionLabel(points)+" · "+points+"/"+MAX_FUSION_POINTS+" 点";
  return `<details class="cx-grades"><summary>合体基础伤害 ${bonus}</summary>
    <p>每件材料按品质计点。基础伤害加成 = 三件材料总点数 ÷ ${MAX_FUSION_POINTS}。</p>
    <table><thead><tr><th>材料品质</th><th>每件点数</th><th>三件同品质</th></tr></thead>
      <tbody>${RARITY.map((q,i)=>`<tr><th style="color:${q.color}">${q.name}</th>
        <td>${i} 点</td><td>${fusionLabel(i*3)}</td></tr>`).join("")}</tbody>
    </table>
    <p>普通、史诗、传奇各一件，共 5 点，合体后基础伤害 ${fusionLabel(5)}。</p>
  </details>`;
}

function recipeIndex(g:Game, recipes:TriadProgress[], available:WeaponId[]): Index {
  const saved = g.save.data.evos;
  const completed = recipes.filter(p => saved[p.ev.to]).length;
  // 未公开配方只提示材料缺口，图标、名称和链接均不可见。
  const missing = EVOS.map(ev=>[ev.a,ev.b,ev.c].filter(id=>!available.includes(id)).length);
  const progress = recipes.length < EVOS.length ? `<aside class="cx-unseen">
    <b>未公开 · ${EVOS.length-recipes.length} 套</b>
    ${[1,2,3].map(n=>{
      const count=missing.filter(total=>total===n).length;
      return count ? `<p>还需解锁 ${n} 件材料<strong>${count} 套</strong></p>` : "";
    }).join("")}
  </aside>` : "";
  const entries = recipes.map(({ev,parts,count,fused,active,ready}) => {
    const w=WEAPONS[ev.to];
    const tracked=!fused && g.run?.trackedRecipe===ev.to;
    const status = !g.run ? (saved[ev.to] ? "已合成" : "未合成")
      : fused ? "已装备" : ready ? "可合体" : active ? "同协生效" : `已装 ${count}/3`;
    // 与确认合体共用选材逻辑；三件还未升满时不预报最终加成。
    const chosen=g.run && ready ? fusionParts(g.run.segs,ev) : undefined;
    const guns=chosen && [chosen.main,chosen.second,chosen.third];
    const product=g.run?.segs.find(s=>s.weaponId===ev.to && !s.trial);
    const points=guns ? fusionPoints(guns) : product && "fusionPoints" in product && typeof product.fusionPoints==="number"
      ? product.fusionPoints : product ? 0 : undefined;
    const materials = parts.map(({id,lv},i)=>{
      const trial = !lv && g.run?.segs.some(s => s.weaponId===id && s.trial);
      const label = fused ? "已合体" : guns ? RARITY[guns[i].grade ?? 0].name+" "+level(lv)
        : lv ? level(lv) : trial ? "试用不计" : g.run ? "未装配" : "已解锁";
      return `<button data-act="codexTab" data-arg="weapons:${id}" class="${lv>=FUSION_LEVEL || fused ? "cx-ready" : ""}">
        ${weaponIcon(id,26)}<span>${WEAPONS[id].name}</span><em>${label}</em></button>`;
    });
    const next = fused ? "同款超级武器限装一件。" : ready ? "在暂停页或中央补给站确认合体。"
      : `三种正式武器都达到 ${level(FUSION_LEVEL)} 才能合体，品质不限。试用武器不计入进度。`;
    return { id:ev.to, name:w.name, tone:w.color, icon:glyph(ev.to), art:image("turrets/"+ev.to),
      label:tracked ? "追踪中" : g.run && saved[ev.to] ? "曾合成" : "超级武器", status,
      description:next,
      details:`<div class="triad-parts">${materials.join("")}</div>
        ${fusionGuide(points)}
        ${info("同协 · "+ev.name,ev.effect)}
        ${info("合体后",w.desc)}
        <p class="cx-fine">在暂停页或补给站确认。三节合为一节，空出两个主武器位，蛇身缩短两节。改装和变种不保留。</p>` };
  });
  return {
    summary:summary(`可查看 ${recipes.length}/${EVOS.length} · 已合成 ${completed}`,
      "解锁三件材料后显示配方，装齐即触发同协，无需相邻。"),
    entries, progress,
  };
}

function chipIndex(g:Game, visible:WeaponId[]): Index {
  const d=g.save.data;
  const equipped=g.run?.chips ?? d.chipLoadout;
  const owned=CHIP_IDS.filter(id=>d.chipsOwned[id] || d.chipVault[id]!==undefined || g.run?.chipBag?.[id]!==undefined);
  const rank=(id:typeof CHIP_IDS[number])=>equipped.includes(id) ? 0 : owned.includes(id) ? 1 : 2;
  const entries=[...CHIP_IDS].sort((a,b)=>rank(a)-rank(b)).map(id=>{
    const chip=CHIPS[id];
    const stored=d.chipVault[id] ?? g.run?.chipBag?.[id];
    const on=equipped.includes(id);
    const grade=on && g.run ? equippedGrade(g.run,id) : stored ?? minChipGrade(id);
    const links=visible.filter(w=>linksWeapon(id,w)).map(w=>jump(WEAPONS[w].evo?"triads":"weapons",w,WEAPONS[w].name));
    const pending=on && stored!==undefined && grade<stored;
    return {
      id, name:chip.name, tone:chip.color, icon:chipIcon(id,44), art:chipIcon(id,104),
      label:CHIP_GROUPS.find(row=>row.id===chip.group)!.name,
      status:on ? "已装配" : stored!==undefined ? "已取得" : d.chipsOwned[id] ? "已收集 · 无库存" : "未取得",
      description:chipEffect(id,grade),
      details:info(on?"装配品质":stored!==undefined?"库存品质":"效果预览",
        `<span style="color:${RARITY[grade].color}">${RARITY[grade].name}</span>${pending ? " · 补给站可确认升至"+RARITY[stored].name : ""}`)
        + (links.length ? info("已知联动",`<span class="cx-links">${links.join("")}</span>`) : "")
        + (id === "trait_core" ? info("品质与上限","仅掉落史诗或传奇。史诗可同时启用 2 种特性，传奇可启用 3 种。卸下后只启用首个特性，重新装配可恢复。")
          : chip.minGrade === 3 ? info("取得方式","仅从敌人掉落的传奇芯片中取得，无法通过三合一合成。") : "")
        + info("装配方式",!d.meta.bag ? "在机库整备的「芯片背包」解锁首槽后装配。" : chip.minGrade === 3
          ? "在机库的芯片背包或中央补给站装配，卸下后恢复原瞄准设置。"
          : "在机库的芯片背包或中央补给站装配。装配采用最高品质。点选主芯片，再消耗两枚同品质芯片，可升至下一品质。"),
    };
  });
  return {summary:summary(`已取得 ${owned.length}/${entries.length}`,
    `已装配 ${equipped.length} 件 · 击败敌人有机会获得芯片。`),entries};
}

function snakeIndex(g:Game, recipes:TriadProgress[]):Index {
  const d=g.save.data;
  const entries=SNAKE_IDS.map(id=>{
    const s=SNAKES[id], locked=!d.chars[id], need=missingSignature(d,id);
    const current=id===(g.run?.char ?? d.char);
    const goal=need ? recipes.some(p=>p.ev.to===need) ? jump("triads",need,"先合成"+WEAPONS[need].name) : signatureGoal(d,need) : "";
    return { id, name:s.name, tone:s.color, icon:image("heads/"+id), art:image(PORTRAIT_BY_SNAKE[id]),
      label:"机甲蛇", status:current?"当前机体":locked?"未解锁":"已解锁",
      description:"被动 · "+s.passive,
      details:info("大招 · "+s.ultName,s.ultDesc)
        + (locked ? info("解锁条件",`${goal}${goal?"，再":""}支付 ${s.cost} 蛇魂`) : ""),
    };
  });
  return {summary:summary(`已解锁 ${SNAKE_IDS.filter(id=>d.chars[id]).length}/${entries.length}`,"在首页选择出战机体。"),entries};
}

const tactics:Record<string,[string,string]> = {
  grunt:["近战","沿怪群边缘游走，留出回转空间。"],
  headhunter:["锁头","第二章出现。黄线追踪蛇头，箭头变红后横移。突袭穿过蛇身，不会伤到其他蛇节。"],
  runner:["追击","移速高，转向前先清掉贴身的疾行者。"],
  shooter:["射击","横向移动，让弹道从身后穿过。"],
  splitter:["分裂","击破后会分裂，小心贴身的小鬼。"],
  mini:["追击","血量低，用范围攻击成群清理。"],
  tank:["重甲","近身伤害高，拉开距离持续输出。"],
  bomber:["自爆","引出爆炸预警后迅速离开，注意把尾部一并带出。"],
  ghost:["突袭","保持移动，留意突然接近的幽灵。"],
  charger:["冲锋","等冲锋方向锁定后横移，抓住停顿反击。"],
  summoner:["召唤","优先清理召唤师，减少后续增援。"],
  sniperE:["狙击","瞄准线出现时横移，避开直线狙击。"],
  worm:["多节","避开整条虫身，别从折返点穿过。"],
  goldbug:["奖励","尽快拦截逃跑的甲虫获取金币，别被带进怪群。"],
  shielder:["防御","正面护盾减伤，绕到侧后方开火。"],
  medicDrone:["维修","优先击毁维修无人机，阻止敌军恢复。"],
  leech:["吸附","水蛭会吸附身节，开启加速把它甩开。"],
  mortar:["迫击","炮弹落下前离开地面标记区。"],
  jammer:["干扰","把武器节带出干扰圈，恢复射速。"],
  elite_commander:["指挥","留出撤退路线，避免被援军合围。"],
};
const affixTips:Record<EliteAffix,string> = {
  elite_frenzy:"移动和开火更快，优先拉开距离。",
  elite_split:"弹丸会分裂，不要贴着弹道擦过。",
  elite_shield:"先破盾，再持续攻击本体。",
  elite_gravity:"引力场会把你往里拉，提前向外围移动。",
};

function enemyIndex(skins:Record<string,{tex:string;tint:number}>):Index {
  const foes=Object.entries(ENEMY).map(([id,e])=>{
    const [label,description]=tactics[id];
    const skin=skins[id];
    const tex=image("enemies/"+(skin?.tex ?? id));
    const art=skin ? `<span class="cx-tinted" style="--tint:#${skin.tint.toString(16)};--mask:url('${assetUrl("enemies/"+skin.tex+".webp")}')">${tex}</span>` : tex;
    return {id,name:e.name,tone:e.color,icon:art,art,label,status:"敌兵",description,
      details:stats([["基础生命",e.hp],["基础移速",e.spd],["基础伤害",e.dmg]])};
  });
  const affixes=(Object.keys(ELITE_MODS) as EliteAffix[]).map(id=>{
    const m=ELITE_MODS[id];
    return {id,name:m.name,tone:m.color,icon:r34Icon(AFFIX_ICON[id],36),art:r34Icon(AFFIX_ICON[id],108),
      label:"精英词缀",status:"强化",description:affixTips[id],
      details:stats([["生命","×"+m.hp],["移速","×"+m.spd],["伤害","×"+m.dmg]])};
  });
  return {summary:summary(`${foes.length} 种敌兵 · ${affixes.length} 种精英词缀`,"展示基础数值，实战强度随波次变化。"),entries:[...foes,...affixes]};
}

function bossIndex():Index {
  const encounters = [
    ["beetle","冲锋","锁定冲锋方向后向侧面闪避。二阶段留意连续冲锋。"],
    ["furnace","环形弹幕","找准弹幕缺口穿过去，同时留心自爆虫。"],
    ["void","激光","看清预警线后横移，站到相邻光束之间。"],
    ["python","多点齐射","优先击毁身上的炮塔，每拆掉一座就少一道火线。"],
    ["abyss","星形弹幕","从弹幕缺口向外撤，留意同时追来的幽灵。"],
  ];
  const entries=BOSSES.map((b,i)=>{
    const [id,label,description]=encounters[i];
    const art=image("bosses/"+id);
    const chapter=CHAPTERS[i];
    const status=chapter ? "第 "+(i+1)+" 章" : "无尽模式";
    return { id,name:b.name,tone:b.color,icon:art,art,label,status,description,
      details:stats([["基础生命",b.hp],["基础伤害",b.dmg],["碰撞半径",b.radius]])
        + info("出没区域",chapter ? `${chapter.name} · 第 ${(i+1)*WAVES_PER_CH} 波` : `无尽模式 · 首次出现在第 ${WAVES_PER_CH} 波`),
    };
  });
  return {summary:summary(`${CHAPTERS.length} 章主线 · ${entries.length} 名首领`,"数值为基础属性，实战受难度修正。"),entries};
}

function pageContent(g:Game,tab:CodexTab,skins:Parameters<typeof enemyIndex>[0]):Index {
  const available=g.unlockedWeapons();
  // 历史合成、芯片联动、角色前置与标签跳转均不能绕过本局武器库。
  const recipes=triadProgress(g.run ? g.equippedWeapons() : []).filter(p=>p.parts.every(w=>available.includes(w.id)));
  switch(tab){
    case "weapons":return weaponIndex(g,available,recipes);
    case "triads":return recipeIndex(g,recipes,available);
    case "chips":return chipIndex(g,[...available,...recipes.map(p=>p.ev.to)]);
    case "snakes":return snakeIndex(g,recipes);
    case "enemies":return enemyIndex(skins);
    case "bosses":return bossIndex();
  }
}

function card(e:Entry, selected:boolean) {
  const key="cx-"+e.id;
  return `<article class="codex-card" style="--tone:${e.tone}">
    <button class="cx-item" data-act="codexPick" data-arg="${e.id}" aria-controls="${key}" aria-expanded="${selected}">
      <span class="cx-thumb">${e.icon}</span>
      <span class="cx-name">${e.name}<small>${e.label}</small></span>
      <span class="cx-state">${e.status}</span>
    </button>
    <section class="cx-detail" id="${key}" aria-label="${e.name}详情" ${selected?"":"hidden"}>
      <div class="cx-feature"><div class="cx-art">${e.art}</div>
        <div><small>${e.label} · ${e.status}</small><h3>${e.name}</h3><p>${e.description}</p></div>
      </div>
      ${e.details}
    </section></article>`;
}

export function codexContent(g:Game,tab:CodexTab,skins:Parameters<typeof enemyIndex>[0]) {
  const {summary,entries,progress}=pageContent(g,tab,skins);
  const target=tab==="triads" ? g.run?.trackedRecipe
    : tab==="snakes" ? g.run?.char ?? g.save.data.char
    : tab==="weapons" ? g.run?.segs.find(s=>s.weaponId && !s.trial)?.weaponId
    : tab==="chips" ? (g.run?.chips ?? g.save.data.chipLoadout)[0] : undefined;
  const selected=entries.find(row=>row.id===target) ?? entries[0];
  return `<nav class="codex-tabs" aria-label="图鉴分类">${(Object.keys(tabs) as CodexTab[]).map(id=>
    `<button data-act="codexTab" data-arg="${id}" aria-pressed="${id===tab}" aria-label="${tabs[id]}">
      <span class="cx-full">${tabs[id]}</span><span class="cx-short">${compactTabs[id]}</span></button>`).join("")}</nav>
    <div class="cx-strip">${summary}</div>
    <div class="cx-body"><div class="cx-list">${entries.map(e=>card(e,e===selected)).join("")}${progress ?? ""}</div></div>`;
}

// 战斗暂停独立返回到暂停页。机库则把 codexContent 挂到个人档案共用导航下。
export function codexPage(g:Game,tab:CodexTab,skins:Parameters<typeof enemyIndex>[0]) {
  return `<section class="panel codex-panel" data-index-tab="${tab}">
    <header><h2>进化图鉴</h2><button class="alt" data-act="${g.run?"pauseBack":"menu"}">返回<span class="kbd-hint">（Esc）</span></button></header>
    ${codexContent(g,tab,skins)}
  </section>`;
}

export function selectCodexEntry(id?:string, toggle=false) {
  const list=document.querySelector<HTMLElement>(".codex-panel .cx-list");
  if (!list) return;
  const items=[...list.querySelectorAll<HTMLButtonElement>(".cx-item")];
  const button=items.find(b=>id ? b.dataset.arg===id : b.getAttribute("aria-expanded")==="true");
  if (!button) return;
  const selectedDetail=button.nextElementSibling as HTMLElement;
  const mobile=getComputedStyle(selectedDetail).position!=="absolute";
  const collapse=toggle && mobile && button.getAttribute("aria-expanded")==="true";
  for (const item of items) {
    const detail=item.nextElementSibling as HTMLElement;
    item.setAttribute("aria-expanded",String(item===button && !collapse));
    detail.hidden=item!==button || collapse;
    if (item===button) detail.scrollTop=0;
  }
  // 窄屏详情跟随选中行展开，宽屏仅移动离开视野的目录项。
  if (collapse) return;
  const box=button.getBoundingClientRect(), view=list.getBoundingClientRect();
  if (mobile || box.top<view.top || box.bottom>view.bottom) list.scrollTop+=box.top-view.top;
  if (toggle && list.closest(".bay-page")) {
    playBayMotion(selectedDetail, [{opacity:.4,transform:"translateY(4px)"},{opacity:1,transform:"none"}], 160);
  }
}
