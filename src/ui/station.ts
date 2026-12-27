import { turnsPerSecond } from "../config/attackSpeed";
import { showGameDialog } from "./gameDialog";
import { inspectWeaponHtml } from "../gameplay/r10";
import { tailIcon } from "./tailIcon";
import { tailStats } from "../gameplay/tail";
import { unitIcon } from "./supportArt";
import { tailOffer, tailSummary } from "./tailRack";
import { supplyMount } from "../gameplay/bodyCapacity";
import { weaponPool } from "../gameplay/arsenal";
import { skipsAfterRefresh, weaponWeight, supplyPool, trackedRecipe, trackedMissing } from "../gameplay/supply";
import { CHAPTERS, chapterOf, isBossWave, POCKETS } from "../config/campaign";
import { POCKET_GOAL, riftAction } from "../gameplay/pocketFlow";
import type { Game } from "../engine/Game";
import { CHIPS } from "../config/chips";
import { equippedGrade, pendingChips, openSockets } from "../gameplay/chipKit";
import { ROUTES } from "../config/r4";
import { FUSION } from "../config/segments";
import { WEAPONS } from "../config/weapons";
import { saleRefund } from "../gameplay/economy";
import { missingHp } from "../gameplay/heal";
import { repairCostOf } from "../gameplay/r4";
import { isEndlessWave } from "../gameplay/r5";
import { previewShopPurchase, shopPreviewHtml } from "../gameplay/r7";
import { GRADES, sameGun, type GunCard, cardMod, canUpgradeGun, canCombine, copyCount } from "../gameplay/armament";
import { RARITY } from "../config/perks";
import { shopRerollButtonParts, shopRerollQuote, shopWeaponPrice } from "../gameplay/r15";
import { chipPack } from "./chipPack";
import { svgIcon } from "./icons";
import { triadHint, fusionHtml } from "./triads";
import { workshopHtml } from "./workbench";
import { SUPPORT, supportDescription, unitOffer, type SupportId } from "../gameplay/support";

const titles = { home: "中央补给站", bench: "蛇身编组", fusion: "同协合体", service: "维修与芯片" };
export type StationView = keyof typeof titles;

function stationLinks(g: Game): string {
  const r = g.run!;
  const ready = r.triads.filter(p => p.ready).length;
  const tracking = trackedRecipe(r);
  const hint = tracking ? "追踪 " + WEAPONS[tracking.ev.to].name : "查看进度";
  const offline = r.segs.filter(s => s.paralyzed).length;
  const damage = r.segs.filter(s => s.hp < s.maxHp).length;
  const upgrades = pendingChips(r);
  const service = upgrades.length ? "待确认升品 × " + upgrades.length : r.bagUnlocked === false && r.chipFinds?.length ? "新芯片暂存 · 机库解锁" : r.chipFinds?.length ? "新芯片 × " + r.chipFinds.length
    : offline ? offline + " 节离线" : damage ? damage + " 处受损" : `已装芯片 ${r.chips.length}/${openSockets(r)}`;
  return `<nav class="station-links" aria-label="补给服务">
    <button class="bench-open" data-act="openBench" ${r.wave < 1 ? "disabled" : ""}>
      <canvas class="shop-ico" data-kind="head" width="96" height="96"></canvas>
      <span>蛇身编组<small>${r.wave < 1 ? "首波后开放" : "换位 · 卖出武器"}</small></span>
    </button>
    <button data-act="openFusion" class="${ready ? "available" : ""}">
      ${svgIcon("fuse", 32)}<span>同协合体<small>${ready ? ready + " 件可合体" : hint}</small></span>
    </button>
    <button data-act="openService" class="${upgrades.length || r.chipFinds?.length ? "available" : offline ? "offline" : ""}">
      ${svgIcon("repair", 32)}<span>维修与芯片<small>${service}</small></span>
    </button>
  </nav>`;
}

/** 加装和升级是两笔互斥交易。升品使用同品质首件，不能跟随手动切换的升级目标。 */
function installPreview(g: Game, card: GunCard) {
  const segs = g.run!.segs;
  if (canCombine(segs,card)) {
    const target = segs.indexOf(sameGun(segs, card)!);
    return {short:`第 ${target} 节升品`, details:`同品质三合一 · 第 ${target} 节升品，不占新蛇节`};
  }
  if (g.armoryFull()) return {short:"武器位已满", details:"加装需要 1 个空节，主武器位已满"};
  if (!g.canMountBody()) return {short:"需 1 空节", details:"加装需要 1 个空节，请先腾出挂点"};
  const mount = supplyMount(segs)!;
  const slot = segs.indexOf(mount), normal = mount.kind === "normal";
  const label = normal ? "空节" : "重甲";
  return {short:`第 ${slot} 节 · ${label}`, details:`加装到第 ${slot} 节 · ${normal ? "占 1 空节" : "替换 1 节重甲"}和 1 个主武器位`};
}

/** 用下一次实际刷新后的计数预告。买过同款的另一品质也会解除本排警告。 */
function refreshPreview(g:Game) {
  const r=g.run!, cap=g.dailyMods().shopBuyLimit;
  const after=skipsAfterRefresh(r.shopOffers,r.shopSkips);
  const ids=weaponPool(r.arsenal || [],r.segs);
  const noGuns=ids.length>0 && ids.every(id=>!weaponWeight(id,after));
  const exhausted=noGuns && ids.every(id=>!weaponWeight(id,r.shopSkips));
  const canRefresh=g.canRerollShop();
  const stalled=noGuns && !canRefresh && !(cap>0 && r.shopBuys>=cap);
  const last=new Set(ids.filter(id=>canRefresh && r.shopSkips?.[id]===2 && after[id]===3));
  const boost=trackedMissing(r).some(id=>ids.includes(id) && weaponWeight(id,after)>0);
  return {canRefresh, noGuns, exhausted, stalled, last, boost};
}

function refreshHelp(g:Game, preview: ReturnType<typeof refreshPreview>) {
  const {last,exhausted,stalled}=preview;
  const summary=exhausted ? "主武器已下架" : stalled ? "暂无新补给" : last.size ? "再刷将下架" : "刷新规则";
  const tip=exhausted || stalled ? "离站后重新进入即可恢复抽取" : last.size ? "已跳过 2 次的型号，本次刷新后不再出现" : "同款武器每跳过一次，权重 100% → 50% → 25% → 0";
  return `<details class="stock-rules">
    <summary class="stock-help${last.size || stalled || exhausted?" warn":""}" aria-label="${summary}，查看刷新规则">${summary}<span> · ${tip}</span></summary>
    <div class="stock-guide">
      <b>同款武器权重　100% → 50% → 25% → 0</b>
      <span>刷新时没买的型号各算跳过一次，买过任一品质就不算。累计三次后暂停供应，离站重进恢复权重，当前货架不变。编组、切换配方或撤销不会重置。</span>
      <span>${g.isTouchUi()?"点图标查看详情":"悬停查看属性"} · 同款同品质三合一 · 每排最多 1 件辅助装备</span>
    </div>
  </details>`;
}

function stockHtml(g: Game, preview: ReturnType<typeof refreshPreview>): string {
  const r=g.run!, t=r.tail!;
  const limit=g.dailyMods().shopBuyLimit;
  const limited=limit>0 && r.shopBuys>=limit;
  const heavy=!r.segs.some(s=>s.kind==="normal") && r.segs.some(s=>s.kind==="heavy");
  const available=supplyPool(r,g.save.data);
  const missing=trackedMissing(r);
  const cards=r.shopOffers.map((card,i)=>{
    const {kind,id}=card;
    const disabled=card.sold?"已购入":limited?"已达限购":
      !available.some(item=>item.kind===kind&&item.id===id)?"暂不可用":"";
    const arg=kind==="weapon" && r.shopOffers.filter(c=>c.kind===kind && c.id===id).length>1 ? id+"~"+i : id;
    let type:string, name:string, tone:string, art:string, action:string, act:string, price:number;
    let target="", note="", mark="", upgrade="", full=false;
    if (card.kind==="weapon") {
      const {choices,selected}=g.stationTarget(card);
      const grade=card.grade??0;
      const merge=canCombine(r.segs,card);
      const copies=copyCount(r.segs,card.id,grade);
      const mod=cardMod(card,selected);
      name=WEAPONS[card.id].name;
      type=RARITY[grade].name;
      tone=RARITY[grade].color;
      mark=grade===3?"":`<small class="stock-count" aria-label="同品质合成进度">${copies}/3</small>`;
      if (missing.includes(card.id)) mark+='<small class="tracked-part">追踪</small>';
      art=`<canvas class="shop-ico" data-weapon="${id}" width="128" height="128"></canvas>`;
      full=!merge&&(g.armoryFull()||!g.canMountBody());
      const at=selected ? `第 ${r.segs.indexOf(selected)} 节 · Lv.${selected.weaponLv}` : "未装配";
      target=choices.length>1 && !disabled
        ? `<button class="gun-target" data-act="targetW" data-arg="${arg}" aria-label="切换升级目标，当前${at}">${at} ⇄</button>`
        : `<span class="gun-target">${at}</span>`;
      const synergy=full || merge ? "" : shopPreviewHtml(previewShopPurchase(r.segs,card.id,grade));
      note=merge ? `<b>合成${RARITY[grade+1].name}</b>`
        :full ? `<span class="slot-full">${g.armoryFull()?"主武器位已满":"需空蛇节"}</span>`
        :heavy?"将替换重甲":triadHint(r.triads,card.id,selected?.weaponLv)||synergy;
      price=shopWeaponPrice(r.wave,r.heat,r.shopDiscount);
      act="buyW";
      action=`${merge?"合并升品":choices.length?"额外加装":"加装"}<small>${full || r.gold>=price ? installPreview(g,card).short : "差 "+(price-r.gold)+" 金币"}</small>`;
      if (!disabled && selected && !canUpgradeGun(selected,card)) upgrade=`<button class="upgrade-gun" disabled aria-label="${at}，已满级">已满级</button>`;
      else if (!disabled) upgrade=`<button class="upgrade-gun${r.gold<price?" unavailable":""}" data-act="upgradeW" data-arg="${arg}" ${selected?"":"disabled"}>
        <b>${selected && mod.stat==="special" ? "特性升级" : selected && mod.stat==="variant" ? "变种升级" : "升级"}${selected?" · "+r.segs.indexOf(selected)+"节":""}</b>${selected?`<small>${mod.name.replace(/ [123]\/[23]$/,"")}</small>`:""}</button>`;
      else upgrade='<button class="upgrade-gun" disabled>升级</button>';
    } else if(card.kind==="support"){
      const mod=SUPPORT[card.id];
      const offer=unitOffer(r.segs,id,g.save.data.stats.bestWave,g.save.data.supportLevels);
      const owned=!!offer?.owned, level=offer?.level??1;
      full=!owned&&!g.canMountBody();
      type="辅助装备"; name=mod.name; tone=mod.color; price=offer?.price??mod.price;
      art=`<canvas class="shop-ico" data-unit="${id}" width="112" height="112"></canvas>`;
      note=owned?`第 ${offer!.index} 节 · Lv.${level}`:full?"蛇节已满":heavy?"将替换重甲":"占 1 节";
      act=owned?"upgradeUnit":"installUnit";
      action=owned?`升级至 Lv.${Math.min(5,level+1)}`:"购买";
      if (offer?.expandable && !disabled) {
        if (offer.full) {
          act="expandMedic";
          action="双机扩编";
        } else {
          upgrade=`<button class="upgrade-gun${r.gold<price?" unavailable":""}" data-act="expandMedic" data-arg="medic"><b>双机扩编</b><small>分修两处</small></button>`;
          action=`<b>升级至 Lv.${level+1}</b><small>修复量 +1</small>`;
        }
      } else if (owned && r.segs[offer!.index].medicTwin) note+=" · 双机";
    } else {
      ({type,name,tone,art,price,act,action,tailName:note}=tailOffer(card,t,r.segs.length-1,g.save.data.meta));
    }
    const details=kind==="weapon"?`data-inspect-w="${arg}" data-act="inspectW" data-arg="${arg}"`
      :`data-inspect-offer="${i}" data-act="inspectOffer" data-arg="${i}"`;
    const warning=card.kind==="weapon" && preview.last.has(card.id) && !disabled ?
      '<small class="stock-skip" title="再刷新将下架，离站重进恢复">已跳过 2 次</small>' : "";
    const unitClass=kind==="weapon"?"shop-offer":kind==="support"?"unit-offer":"tail-offer";
    return `<article class="card supply-card ${unitClass}${disabled?" taken":""}"
      data-kind="${kind}" data-arg="${id}" style="--tone:${tone};--order:${i}">
      <button type="button" class="inspect-btn stock-face" ${details} aria-label="${type}${name}详情">
        <span class="supply-type"><i></i>${type}${mark}</span>
        <span class="shop-art">${art}</span>
        <span class="nm">${name}</span>
      </button>
      <div class="stock-meta">${disabled?"":target}${!disabled && note?`<div class="offer-notes">${note}</div>`:""}</div>
      <div class="stock-line"><span class="stock-price${r.gold<price?" short":""}">${disabled?"":svgIcon("gold",16)+" "+price}</span>${warning}</div>
      <div class="stock-actions${upgrade?" gun-actions":""}">${upgrade}
        <button class="buy-btn${full||r.gold<price?" unavailable":""}" data-act="${act}" data-arg="${arg}" ${disabled?"disabled":""}>${disabled||action}</button>
      </div>
    </article>`;
  }).join("");
  const empty=!preview.exhausted ? "本波没有可抽取的商品" : preview.canRefresh ?
    "主武器均已下架，可刷新其他补给。离站重进可恢复抽取。" : "所有主武器都已跳过 3 次，暂无其他补给。离站重进可恢复抽取。";
  return `<section class="station-stock" aria-label="随机补给">
    <div class="supply-info"><b>随机补给 <small>${r.shopOffers.length}/${r.supplySize}</small></b>
      ${refreshHelp(g,preview)}${tailSummary(t,r.segs.length-1)}</div>
    <div class="supply-grid" style="--slots:${r.supplySize}">${cards||`<p class="stock-empty">${empty}</p>`}</div>
    ${g.arsenalNotice()}
  </section>`;
}

function serviceHtml(g: Game): string {
  const r = g.run!;
  const changes = pendingChips(r).map(id => `${CHIPS[id].name} · ${RARITY[equippedGrade(r,id)].name} → ${RARITY[r.chipBag![id]!].name}`);
  const miss = missingHp(r.segs);
  const cost = repairCostOf(miss,r.heat);
  const off = r.segs.filter(s => s.paralyzed).length;
  const normal = r.segs.filter(s => s.kind === "normal").length;
  const heavy = r.segs.filter(s => s.kind === "heavy").length;
  const structure=r.segs.reduce((n,s)=>n+s.maxHp,0);
  const pct=Math.min(100,Math.max(0,Math.floor(100*(structure-miss)/Math.max(1,structure))));
  const slots=r.segs.map(s=>`<i style="--hp:${Math.max(0,Math.min(100,s.hp/s.maxHp*100))}%" class="${s.paralyzed?"offline":s.hp<s.maxHp?"hurt":""}"></i>`).join("");
  return `<section class="station-section maintenance">
      <div class="integrity">
        <canvas class="shop-ico" data-kind="head" width="96" height="96"></canvas>
        <div class="hull-readout">
          <div><b>蛇体维护</b><strong>${pct}%</strong>
            <small>${off?off+" 节离线":miss?"缺损 "+Math.ceil(miss):"状态良好"}</small></div>
          <div class="integrity-meter" aria-label="蛇体耐久 ${pct}%">${slots}</div>
          <div class="hull-stats">蛇身 ${r.segs.length-1}/${g.bodySlots()} · 普通节 ${normal} · 重甲节 ${heavy}</div>
        </div>
      </div>
      <div class="shop-tools">
        <button data-act="repair" ${r.gold < cost || !miss ? "disabled" : ""}>${svgIcon("repair",22)}<span>一键修复<small>${cost} 金币</small></span></button>
        <button class="alt" data-act="fuse" ${normal<FUSION.fuseCount?"disabled":""}>${svgIcon("fuse",22)}<span>${heavy>=FUSION.heavyCap?"强化重甲":"合成重甲"}<small>${FUSION.fuseCount} 普通节</small></span></button>
      </div>
      ${r.endless || isEndlessWave(r.wave) ? g.endlessShopHtml() : ""}
    </section>
    ${changes.length ? `<button class="chip-apply gold" data-act="applyChipGrades">确认芯片升品<small>${changes.join("　/　")}</small></button>` : ""}
    ${chipPack(r,g.chipTarget)}`;
}

/** 由当前货架与选中的目标计算详情。不同品质的同型卡不能共用一次查找结果。 */
export function offerDetails(g:Game,arg:string) {
  if (!g.run || !(arg==="tail" && g.state==="pause" && g.run.tail) && !document.querySelector(".station-home")) return "";
  const r=g.run!, t=r.tail!, n=r.segs.length-1;
  const info=(name:string,icon:string,type:string,body:string,note:string)=>
    `<div class="inspect-card" data-inspect="offer"><div class="inspect-title">${icon}<div><div class="inspect-kicker">${type}</div><b>${name}</b></div></div>${body}<div class="inspect-line">${note}</div></div>`;
  const melee=(s:ReturnType<typeof tailStats>)=>`<div class="inspect-metrics"><span>接触伤害<strong>${+s.damage.toFixed(1)}</strong></span><span>接触攻速<strong>${+(1/s.period).toFixed(2)} 次/秒</strong></span></div>${s.skill} · 冷却 ${+s.cooldown.toFixed(2)} 秒`;
  if(arg==="tail") {
    const s=tailStats(t,n,g.save.data.meta);
    return info(s.name,tailIcon(t.id),"当前尾武 · 本局锁定",melee(s),s.skillDesc);
  }
  const c=r.shopOffers[Number(arg)];
  if(!c) return "";
  if(c.kind==="weapon") {
    const guns=r.shopOffers.flatMap(o=>o.kind==="weapon"?[o]:[]);
    const maxDamage=Math.max(1,...guns.map(o=>WEAPONS[o.id].dmg*GRADES[o.grade??0].damage));
    const frequency=(cd:number) => cd ? 1/cd : turnsPerSecond();
    const maxRate=Math.max(...guns.map(o=>GRADES[o.grade??0].rate*frequency(WEAPONS[o.id].cd)));
    const w=WEAPONS[c.id], grade=GRADES[c.grade??0], {selected}=g.stationTarget(c);
    const stat=cardMod(c,selected);
    const label=RARITY[c.grade??0].name+"主武器";
    const damage=100*w.dmg*grade.damage/maxDamage, rate=100*grade.rate*frequency(w.cd)/maxRate;
    const stats=`<div class="stat-bars" aria-label="与本排主武器最高值比较">
      <span>伤害</span><i style="width:${damage}%"></i><span>${c.id==="harrier"?"装填速度":w.cd?"射速":"转速"}</span><i class="rate" style="width:${rate}%"></i></div>`;
    const upgrade=selected && !canUpgradeGun(selected,c) ? "已满级 · 无法继续强化此项" : selected
      ? `升级第 ${r.segs.indexOf(selected)} 节 · ${RARITY[selected.grade??0].name} · 不占新蛇节<br>${stat.name} · ${stat.desc}` : "未装配，不能升级";
    const skips=r.shopSkips?.[c.id]??0;
    const after=skipsAfterRefresh(r.shopOffers,r.shopSkips);
    const weight=weaponWeight(c.id,after);
    const tip=!weight ? "再刷新将下架，离站重进恢复" : (after[c.id]??0)===skips ? "本排已买同款，刷新不计跳过" : "再跳过一次，权重降至 "+weight*100+"%";
    const note=c.sold?"已购入":upgrade+"<br>"+installPreview(g,c).details+
      `<br>同款已跳过 ${skips} 次 · ${tip}`;
    return inspectWeaponHtml({id:c.id,grade:c.grade,lv:1},{label,stats,note,previewsSpecial:!!selected && canUpgradeGun(selected,c) && !c.sold && stat.stat==="special"});
  }
  if(c.kind==="support") {
    const unit=unitOffer(r.segs,c.id,g.save.data.stats.bestWave,g.save.data.supportLevels);
    const next=Math.min(5,(unit?.level??1)+Number(!!unit?.owned&&!c.sold));
    const twin=unit?.owned && r.segs[unit.index].medicTwin;
    const expand=unit?.expandable && !c.sold;
    const note=expand
      ? `双机扩编保持 Lv.${unit.level}，两架各修一处，不占新蛇节。`
      : c.id==="medic" && !twin ? "装配后可在升级、清场或补给时选择双机扩编。" : "占用一节蛇身，保留主武器位";
    const title=expand && !unit.full ? "升级修复量 · Lv."+next : "辅助装备 · Lv."+next;
    return info(SUPPORT[c.id].name,unitIcon(c.id,48),title,supportDescription(c.id,next,twin || (expand && unit.full)),note);
  }
  const offer=tailOffer(c,t,n,g.save.data.meta);
  return info(offer.name,offer.art,offer.type+" · "+offer.tailName,offer.desc,c.sold?"已购入":offer.note);
}

export function stationHtml(g: Game, view: StationView, transmission = ""): string {
  const r = g.run!;
  const home = view === "home";
  const destination = r.pendingRift ? POCKETS[r.pendingRift].name : r.route ? ROUTES[r.route].name : CHAPTERS[chapterOf(r.wave)].name;
  const slot = view === "bench" ? r.segs[g.shopSel] : undefined;
  const sale = slot?.support ? `<button class="alt sale-btn" data-act="removeUnit" data-arg="${slot.support}">拆卸辅助装备</button>` : slot?.weaponId && !slot.trial && g.armoryUsed() > 1 ? `<button class="alt sale-btn" data-act="sell">卖出武器 +${saleRefund(slot.weaponLv)} 金币</button>` : "";
  const quote = shopRerollQuote({ heat: r.heat, paidCount: r.shopRerollN, free: r.shopFreeRefresh, protocol: g.protocolMods() });
  const reroll = shopRerollButtonParts(quote);
  const balance = r.gold - quote.cost;
  const gap = shopWeaponPrice(r.wave,r.heat,r.shopDiscount) - balance;
  const preview=home ? refreshPreview(g) : undefined;
  const budget = preview?.stalled ? "离站重进恢复抽取" : balance<0 ? `还差 ${-balance} 金` : `余 ${balance} 金` +
    (preview?.noGuns ? " · 无主武器" : gap>0 ? ` · 买枪差 ${gap} 金` : "");
  const boosted = !quote.free && r.shopRerollN === 0 && preview?.canRefresh && preview.boost;
  const body = preview ? stationLinks(g) + stockHtml(g,preview)
    : view === "service" ? serviceHtml(g)
    : view === "fusion" ? fusionHtml(g)
    : workshopHtml(r.segs, g.shopSel, r.chips);
  return `<div class="panel shop-panel ${view === "bench" ? "workbench" : "station-" + view}">
    <div class="shop-title-row">
      <div><h2>${titles[view]}</h2>${home ? `<span class="next-zone">下一区 · ${destination}${r.pendingRift ? " · " + POCKET_GOAL[r.pendingRift] + " · 返回后开始下一波" : isBossWave(r.wave) ? " · 首领战" : ""}</span>` : ""}</div>
      <div class="shop-head">
        <span>${svgIcon("gold",16)} 金币 ${r.gold}</span>
        <span class="${g.armoryFull() ? "alert" : ""}">主武器位 ${g.armoryUsed()}/${g.armorySlots()}</span>
        <span class="${g.canMountBody() ? "" : "alert"}" title="主武器与辅助装备共用蛇节。拾取零件长出普通节后才能装配。">蛇节占用 ${g.armoryUsed() + r.segs.filter(s => s.kind === "support").length}/${r.segs.length-1}</span>
      </div>
    </div>
    <div class="shop-body">${transmission}${body}</div>
    <div class="shop-footer">
      ${preview ? `<button class="alt" data-act="rerollShop" ${preview.canRefresh && (quote.free || quote.cost <= r.gold) ? "" : "disabled"}>${preview.stalled?"暂无新补给":reroll.showGold?"整排刷新":reroll.text}${!preview.stalled && reroll.showGold ? " " + svgIcon("gold", 14) + " " + reroll.cost : ""}<span class="hotkey-cap inline">R</span>${boosted?" · 追踪 ×"+g.talent("tracking"):""}<small class="reroll-budget">${budget}</small></button>` : ""}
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
