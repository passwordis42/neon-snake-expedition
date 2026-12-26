import { showGameDialog } from "./gameDialog";
import { tailOffer, tailSummary } from "./tailRack";
import { supplyPool } from "../gameplay/supply";
import { CHAPTERS, chapterOf, isBossWave, POCKETS } from "../config/campaign";
import { POCKET_GOAL, riftAction } from "../gameplay/pocketFlow";
import type { Game } from "../engine/Game";
import { openSockets } from "../gameplay/chipKit";
import { ROUTES } from "../config/r4";
import { FUSION } from "../config/segments";
import { WEAPONS } from "../config/weapons";
import { saleRefund } from "../gameplay/economy";
import { missingHp } from "../gameplay/heal";
import { repairCostOf } from "../gameplay/r4";
import { isEndlessWave } from "../gameplay/r5";
import { previewShopPurchase, shopPreviewHtml } from "../gameplay/r7";
import { GRADES, cardMod, canCombine, copyCount } from "../gameplay/armament";
import { RARITY } from "../config/perks";
import { shopRerollButtonParts, shopRerollQuote, shopWeaponPrice } from "../gameplay/r15";
import { chipPack } from "./chipPack";
import { svgIcon } from "./icons";
import { triadHint, triadPanel } from "./triads";
import { workshopHtml } from "./workbench";
import { SUPPORT, supportDescription, unitOffer, type SupportId } from "../gameplay/support";

const titles = { home: "中央补给站", bench: "蛇身编组", fusion: "同协合体", service: "维修与芯片" };
export type StationView = keyof typeof titles;

function stationLinks(g: Game): string {
  const r = g.run!;
  const ready = r.triads.filter(p => p.ready).length;
  const offline = r.segs.filter(s => s.paralyzed).length;
  const damage = r.segs.filter(s => s.hp < s.maxHp).length;
  const service = r.bagUnlocked === false && r.chipFinds?.length ? "新芯片暂存 · 机库解锁" : r.chipFinds?.length ? "新芯片 × " + r.chipFinds.length
    : offline ? offline + " 节离线" : damage ? damage + " 处受损" : `已装芯片 ${r.chips.length}/${openSockets(r)}`;
  return `<nav class="station-links" aria-label="补给服务">
    <button class="bench-open" data-act="openBench" ${r.wave < 1 ? "disabled" : ""}>
      <canvas class="shop-ico" data-kind="head" width="96" height="96"></canvas>
      <span>蛇身编组<small>${r.wave < 1 ? "首波后开放" : "换位 · 卖出武器"}</small></span>
    </button>
    <button data-act="openFusion" class="${ready ? "available" : ""}">
      ${svgIcon("fuse", 32)}<span>同协合体<small>${ready ? ready + " 件可合体" : "查看进度"}</small></span>
    </button>
    <button data-act="openService" class="${r.chipFinds?.length ? "available" : offline ? "offline" : ""}">
      ${svgIcon("repair", 32)}<span>维修与芯片<small>${service}</small></span>
    </button>
  </nav>`;
}

function stockHtml(g: Game): string {
  const r = g.run!, t=r.tail!;
  const limit=g.dailyMods().shopBuyLimit;
  const limited=limit>0 && r.shopBuys>=limit;
  const heavy=!r.segs.some(s=>s.kind==="normal") && r.segs.some(s=>s.kind==="heavy");
  const available=supplyPool(r,g.save.data);
  // 两条横条共用本次货架的量尺，避免高射速的不同品质都显示为满格。
  const guns=r.shopOffers.flatMap(c=>c.kind==="weapon" ? [c] : []);
  const maxDamage=Math.max(1,...guns.map(c=>WEAPONS[c.id].dmg*GRADES[c.grade??0].damage));
  const maxRate=Math.max(1,...guns.map(c=>GRADES[c.grade??0].rate/(WEAPONS[c.id].cd||1)));
  const cards=r.shopOffers.map((card,i)=>{
    const {kind,id}=card;
    const disabled=card.sold?"已购入":limited?"已达限购":
      !available.some(item=>item.kind===kind&&item.id===id)?"暂不可用":"";
    const arg=kind==="weapon" && r.shopOffers.filter(c=>c.kind===kind && c.id===id).length>1 ? id+"~"+i : id;
    let info: {type:string;name:string;tone:string;art:string;desc:string;note:string;price:number;action:string;act:string};
    let inspect="", actions="", stats="", full=false;
    if(card.kind==="weapon"){
      const w=WEAPONS[card.id];
      const {choices,selected}=g.stationTarget(card);
      const tier=card.grade??0, grade=GRADES[tier], hue=RARITY[tier];
      const affix=cardMod(card,selected);
      const count=copyCount(r.segs,card.id,tier);
      const merge=canCombine(r.segs,card);
      full=!merge && (g.armoryFull()||!g.canMountBody());
      inspect=`<button class="inspect-btn" data-act="inspectW" data-arg="${arg}" data-inspect-w="${arg}" aria-label="${w.name}详情">i</button>`;
      const speed=card.id==="harrier" ? "装填 "+(w.cd/grade.rate).toFixed(2)+" 秒"
        : w.cd ? (grade.rate/w.cd).toFixed(2)+" 次/秒" : "转速 ×"+grade.rate;
      const damageBar=100*w.dmg*grade.damage/maxDamage;
      const rateBar=100*grade.rate/(w.cd||1)/maxRate;
      stats=`<div class="stat-bars" title="与本排主武器的最高基础值比较">
        <span>伤害</span><i style="width:${damageBar}%"></i>
        <span>${card.id==="harrier"?"装填速度":w.cd?"射速":"转速"}</span><i class="rate" style="width:${rateBar}%"></i>
      </div>`;
      const base=`基础伤害 ${+(w.dmg*grade.damage).toFixed(1)} · ${speed}`;
      const synergy=full || merge ? "" : shopPreviewHtml(previewShopPurchase(r.segs,card.id,tier));
      const preview=merge ? `合成升阶 · ${RARITY[tier+1].name}`
        :full ? `<span class="slot-full">${g.armoryFull()?"主武器位已满":"需空蛇节"}</span>`
        :heavy ? "将替换重甲" : synergy || "独立开火 · 占 1 节";
      const target=selected ? `第 ${r.segs.indexOf(selected)} 节 · ${RARITY[selected.grade??0].name} Lv.${selected.weaponLv}` : "未装配此型号";
      const targetHtml=choices.length>1 && !disabled ?
        `<button class="gun-target" data-act="targetW" data-arg="${arg}" aria-label="切换升级目标，当前${target}">${target} ⇄</button>`
        : `<span class="gun-target">${target}</span>`;
      const price=shopWeaponPrice(r.wave,r.heat,r.shopDiscount);
      const coin=`<span>${svgIcon("gold",14)} ${price}</span>`;
      const install=choices.length ? "额外加装" : "加装";
      actions=`<div class="gun-actions">
        <button class="upgrade-gun${r.gold<price?" unavailable":""}" data-act="upgradeW" data-arg="${arg}" ${!selected||disabled?"disabled":""}>
          <b>升级 ${selected && !disabled ? coin:""}</b><small>${affix.desc}</small>
        </button>
        <button class="buy-btn${full||r.gold<price?" unavailable":""}" data-act="buyW" data-arg="${arg}" ${disabled?"disabled":""}>
          ${disabled||`${install}${coin}`}
        </button></div>`;
      info={type:hue.name+(tier===3?"":` · ${count}/3`),name:w.name,tone:hue.color,price,
        art:`<canvas class="shop-ico" data-weapon="${id}" width="96" height="96"></canvas>`,
        desc:`<small class="gun-base">${base}</small>${targetHtml}`,
        note:triadHint(r.triads,card.id,selected?.weaponLv)+preview,act:"buyW",action:install};
    } else if(card.kind==="support"){
      const mod=SUPPORT[card.id];
      const offer=unitOffer(r.segs,id,g.save.data.stats.bestWave,g.save.data.supportLevels);
      const owned=!!offer?.owned, level=offer?.level??1;
      const next=Math.min(5,level+Number(owned&&!card.sold));
      full=!owned&&!g.canMountBody();
      info={type:"辅助装备",name:mod.name,tone:mod.color,price:offer?.price??mod.price,
        art:`<canvas class="shop-ico" data-unit="${id}" width="96" height="96"></canvas>`,
        desc:supportDescription(card.id,next),note:owned?`第 ${offer!.index} 节 · Lv.${level}`:full?"蛇节已满":heavy?"将替换重甲":"占 1 节 · 不占主武器位",
        act:owned?"upgradeUnit":"installUnit",action:owned?`升级至 Lv.${next}`:"购买"};
    } else info=tailOffer(card,t,r.segs.length-1);
    return `<article class="card supply-card ${kind==="weapon"?"shop-offer":kind==="support"?"unit-offer":"tail-offer"}${disabled?" taken":""}"
      data-kind="${kind}" data-arg="${id}" style="--tone:${info.tone};--order:${i}">
      <div class="supply-type">0${i+1}　${info.type}</div>${inspect}
      <div class="shop-art">${info.art}</div>
      <div class="offer-info"><div class="nm">${info.name}</div><div class="ds">${info.desc}</div></div>
      ${stats}<div class="offer-notes">${card.sold?"本次补给已成交":info.note}</div>
      ${actions||`<button class="buy-btn${full||r.gold<info.price?" unavailable":""}" data-act="${info.act}" data-arg="${arg}" ${disabled?"disabled":""}>
        ${disabled||`${info.action}<span>${svgIcon("gold",15)} ${info.price}</span>`}</button>`}
    </article>`;
  }).join("");
  return `<section class="station-stock" aria-label="随机补给">
    <div class="supply-info"><b>随机补给 ${r.shopOffers.length}/${r.supplySize}</b><small>蛇身 ${r.segs.length-1}/${g.bodySlots()} · 同款同品质三合一</small>${tailSummary(t,r.segs.length-1)}</div>
    <div class="supply-grid" style="--slots:${r.supplySize}">${cards||'<p>本波没有可抽取的商品</p>'}</div>
    ${g.arsenalNotice()}
  </section>`;
}

function serviceHtml(g: Game): string {
  const r = g.run!;
  const miss = missingHp(r.segs);
  const cost = repairCostOf(miss,r.heat);
  const off = r.segs.filter(s => s.paralyzed).length;
  const normal = r.segs.filter(s => s.kind === "normal").length;
  const heavy = r.segs.filter(s => s.kind === "heavy").length;
  return `<section class="station-section">
      <h3>蛇体维护</h3>
      <p>蛇身 ${r.segs.length - 1}/${g.bodySlots()} 节 · 蛇头生命上限 +${r.segs[0].bodyHp ?? 0} · 末节含尾刃</p>
      <p>${miss > 0 ? "需修复 " + Math.ceil(miss) + " 点耐久" : "蛇头与装甲状态良好"}${off ? " · " + off + " 节离线" : ""} · 普通节 ${normal} · 重甲节 ${heavy}</p>
      <div class="shop-tools">
        <button data-act="repair" ${r.gold < cost || !miss ? "disabled" : ""}>${svgIcon("repair",16)} 一键修复 ${cost} 金币</button>
        <button class="alt" data-act="fuse" ${normal < FUSION.fuseCount ? "disabled" : ""}>${svgIcon("fuse",16)} ${FUSION.fuseCount} 普通节${heavy >= FUSION.heavyCap ? "强化重甲" : "合成重甲"}</button>
      </div>
      ${r.endless || isEndlessWave(r.wave) ? g.endlessShopHtml() : ""}
    </section>
    ${chipPack(r, g.chipTarget)}`;
}

function fusionHtml(g: Game): string {
  const r = g.run!;
  return `<section class="station-section">
    <h3>超级武器</h3>
    <p>同组三把武器各达 Lv10 后，三节可合为一节，只占一个主武器位。每款超级武器限装一把，合体清空材料的改装和变种。</p>
    ${triadPanel(r.triads,g.unlockedWeapons(),true) || '<p>装备同组的两把武器后，这里会显示配方进度。</p>'}
  </section>`;
}

export function stationHtml(g: Game, view: StationView): string {
  const r = g.run!;
  const home = view === "home";
  const destination = r.pendingRift ? POCKETS[r.pendingRift].name : r.route ? ROUTES[r.route].name : CHAPTERS[chapterOf(r.wave)].name;
  const slot = view === "bench" ? r.segs[g.shopSel] : undefined;
  const sale = slot?.support ? `<button class="alt sale-btn" data-act="removeUnit" data-arg="${slot.support}">拆卸辅助装备</button>` : slot?.weaponId && !slot.trial && g.armoryUsed() > 1 ? `<button class="alt sale-btn" data-act="sell">卖出武器 +${saleRefund(slot.weaponLv)} 金币</button>` : "";
  const quote = shopRerollQuote({ heat: r.heat, paidCount: r.shopRerollN, free: r.shopFreeRefresh, protocol: g.protocolMods() });
  const reroll = shopRerollButtonParts(quote);
  const body = home ? stationLinks(g) + stockHtml(g)
    : view === "service" ? serviceHtml(g)
    : view === "fusion" ? fusionHtml(g)
    : workshopHtml(r.segs, g.shopSel, r.chips);
  return `<div class="panel shop-panel ${view === "bench" ? "workbench" : "station-" + view}">
    <div class="shop-title-row">
      <div><h2>${titles[view]}</h2>${home ? `<span class="next-zone">下一区 · ${destination}${r.pendingRift ? " · " + POCKET_GOAL[r.pendingRift] : isBossWave(r.wave) ? " · 首领战" : ""}</span>` : ""}</div>
      <div class="shop-head">
        <span>${svgIcon("gold",16)} 金币 ${r.gold}</span>
        <span class="${g.armoryFull() ? "alert" : ""}">主武器位 ${g.armoryUsed()}/${g.armorySlots()}</span>
        <span class="${g.canMountBody() ? "" : "alert"}" title="主武器与辅助装备共用蛇节。拾取零件长出普通节后才能装配。">蛇节占用 ${g.armoryUsed() + r.segs.filter(s => s.kind === "support").length}/${r.segs.length-1}</span>
      </div>
    </div>
    <div class="shop-body">${body}</div>
    <div class="shop-footer">
      ${view === "home" ? `<button class="alt" data-act="rerollShop" ${g.canRerollShop() && (quote.free || quote.cost <= r.gold) ? "" : "disabled"}>${reroll.showGold?"整排刷新":reroll.text}${reroll.showGold ? " " + svgIcon("gold", 14) + " " + reroll.cost : ""}<span class="hotkey-cap inline">R</span></button>` : ""}
      ${sale}
      <button class="alt" data-act="undoShop" ${r.shopUndo ? "" : "disabled"}>撤销上一步</button>
      ${home ? `<button class="alt" data-act="leaveShop">返回地图</button>
        <button class="gold" data-act="nextWave">${riftAction(r.pendingRift)}<span class="hotkey-cap inline">Enter</span></button>`
        : `<button class="gold" data-act="closeBench">${view === "bench" ? "完成编组" : "返回补给站"}</button>`}
    </div>
  </div>`;
}

/** 补给界面盖住战斗 HUD，失败原因需要在商店自己的交互层显示。 */
export function stationAlert(title: string, reason: string, manage: boolean | { detach: SupportId } = false): void {
  const panel = document.querySelector(".shop-panel");
  if (!panel || panel.querySelector("dialog")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "station-alert";
  dialog.setAttribute("aria-labelledby","purchase-title");
  dialog.setAttribute("aria-describedby","purchase-reason");
  dialog.innerHTML = `<h3 id="purchase-title">${title}</h3><p id="purchase-reason">${reason}</p>
    ${typeof manage === "object" ? `<button data-act="closeAlert" class="alt">取消</button><button data-act="detachUnit" data-arg="${manage.detach}">确认拆卸</button>`
      : `<button data-act="closeAlert" class="alt">知道了</button>${manage ? '<button data-act="openBench">去编组</button>' : ""}`}`;
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  panel.append(dialog);
  showGameDialog(dialog);
}
