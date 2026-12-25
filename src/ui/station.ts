import { tailRack } from "./tailRack";
import { CHAPTERS, chapterOf, isBossWave, POCKETS } from "../config/campaign";
import { POCKET_GOAL, riftAction } from "../gameplay/pocketFlow";
import type { Game } from "../engine/Game";
import { openSockets } from "../gameplay/chipKit";
import { ROUTES, SCHOOL_NAME } from "../config/r4";
import { FUSION } from "../config/segments";
import { WEAPONS, weaponSchool } from "../config/weapons";
import { saleRefund } from "../gameplay/economy";
import { missingHp } from "../gameplay/heal";
import { repairCostOf } from "../gameplay/r4";
import { isEndlessWave } from "../gameplay/r5";
import { previewShopPurchase, shopPreviewHtml } from "../gameplay/r7";
import { shopRerollButtonParts, shopRerollQuote, shopWeaponPrice } from "../gameplay/r15";
import { chipPack } from "./chipPack";
import { svgIcon } from "./icons";
import { triadHint, triadPanel } from "./triads";
import { workshopHtml } from "./workbench";
import { SUPPORT, SUPPORT_IDS, supportDescription, unitOffer, type SupportId } from "../gameplay/support";

const titles = { tail: "中央补给站", home: "中央补给站", support: "中央补给站", bench: "蛇身编组", fusion: "同协合体", service: "维修与芯片" };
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

function stockSwitch(aux: boolean | "tail", hint: string) {
  return `<div class="stock-switch" role="group" aria-label="货架分类">
    <button data-act="shopShelf" data-arg="home" aria-pressed="${!aux}">主武器</button>
    <button data-act="shopShelf" data-arg="support" aria-pressed="${aux === true}">辅助装备</button>
    <button data-act="shopShelf" data-arg="tail" aria-pressed="${aux === "tail"}">蛇尾近战</button>
    <span class="stock-limit">${hint}</span>
  </div>`;
}

function supportStock(g: Game): string {
  const r = g.run!;
  const d = g.save.data;
  const limit = g.dailyMods().shopBuyLimit;
  const limited = limit > 0 && r.shopBuys >= limit;
  const heavy = r.segs.length - 1 >= g.bodySlots() && !r.segs.some(s => s.kind === "normal");
  const cards = SUPPORT_IDS.map(id => {
    const offer = unitOffer(r.segs, id, d.stats.bestWave, d.supportLevels);
    if (!offer) return "";
    const { level, owned, index, full, price } = offer;
    const mod = SUPPORT[id];
    const slot = r.segs[index];
    const position = owned ? `第 ${index} 节${slot.paralyzed ? " · 离线" : ""}`
      : !g.canMountBody() ? "蛇节已满" : heavy ? "替换重甲节" : "占 1 节";
    const action = owned ? `升级至 Lv.${level + 1}` : "购买";
    return `<article class="unit-offer" data-arg="${id}" style="--tone:${mod.color}">
        <canvas class="shop-ico" data-unit="${id}" width="96" height="96"></canvas>
        <div><b>${mod.name} Lv.${level}</b><small>${position}</small></div>
        <p>${supportDescription(id,level)}${owned && !full ? `<small>下一级 · ${supportDescription(id,level+1)}</small>` : ""}</p>
        <div class="unit-actions">
          <button data-act="${owned ? "upgradeUnit" : "installUnit"}" data-arg="${id}" ${full ? "disabled" : ""}
            class="${limited || !owned && !g.canMountBody() || price > r.gold ? "unavailable" : ""}">
            ${full ? "已满级" : limited ? "已达限购" : `${action}　${svgIcon("gold",15)} ${price}`}
          </button>
          ${owned ? `<button class="alt" data-act="removeUnit" data-arg="${id}">拆卸</button>` : ""}
        </div>
      </article>`;
  }).join("");
  const next = SUPPORT_IDS.find(id => d.stats.bestWave < SUPPORT[id].wave);
  return `<section class="station-stock" aria-label="辅助货架">
    ${stockSwitch(true, "不占主武器位 · 本局可升至 Lv.5")}
    <div class="unit-offers">${cards}</div>
    ${next ? `<p class="stock-next">通过第 ${SUPPORT[next].wave} 波可购买下一种辅助装备</p>` : ""}
  </section>`;
}

function stockHtml(g: Game): string {
  const r = g.run!;
  const price = shopWeaponPrice(r.wave, r.heat, r.shopDiscount);
  const guns = r.segs.flatMap(s => s.weaponId ? [WEAPONS[s.weaponId].dmg] : []);
  const average = guns.length ? guns.reduce((a, b) => a + b, 0) / guns.length : 14;
  const purchased = r.purchaseWave === r.wave;
  const offers = purchased ? "" : r.shopOffers.map((id,i) => {
    const w = WEAPONS[id];
    const owned = r.segs.find(s => s.weaponId === id && !s.trial);
    const full = !owned && (g.armoryFull() || !g.canMountBody());
    const usesHeavy = !owned && r.segs.length - 1 >= g.bodySlots() && !r.segs.some(s => s.kind === "normal");
    const locked = r.shopLocked[i];
    const dmg = Math.max(8, Math.round(100 * w.dmg / Math.max(average, w.dmg)));
    const rate = Math.max(8, Math.min(100, Math.round(63 / Math.max(0.12, w.cd || 0.9))));
    const preview = owned ? `<span>已装备 Lv${owned.weaponLv}${owned.twin ? " · 双挂" : ""} · 不占新位</span>` : full ? "" : shopPreviewHtml(previewShopPurchase(r.segs, id));
    return `<article class="card shop-offer${locked ? " locked" : ""}" data-arg="${id}" style="--tone:${w.color}">
      <div class="shop-art" title="${SCHOOL_NAME[weaponSchool(id)]}"><canvas class="shop-ico" data-weapon="${id}" width="96" height="96"></canvas></div>
      <div class="offer-info">
        <div class="nm">${w.name}</div><div class="ds">${w.desc}</div>
        <button type="button" class="inspect-btn" data-act="inspectW" data-arg="${id}" data-inspect-w="${id}" aria-label="${w.name}详情">i</button>
      </div>
      <div class="stat-bars"><span>伤害</span><i style="width:${dmg}%"></i><span>射速</span><i class="rate" style="width:${rate}%"></i></div>
      <div class="offer-notes">${locked ? '<span class="lock-keep">锁定商品保留至下波</span>' : ""}
        ${owned ? "" : triadHint(r.triads,id)}${full ? '<span class="slot-full">' + (g.armoryFull() ? "主武器位已满" : "蛇节已装满") + '</span>' : usesHeavy ? "<span>将改造 1 节重甲</span>" : preview}
      </div>
      <div class="shop-offer-actions">
        <button class="buy-btn${full || price > r.gold ? " unavailable" : ""}" data-act="buyW" data-hot="${i+1}" data-arg="${id}">
          ${owned ? owned.twin ? "强化" : "双挂 / 强化" : "购买"} <span>${svgIcon("gold",15)} ${price}</span>
        </button>
        <button class="alt lock-btn" data-act="lockOffer" data-arg="${i}" aria-pressed="${locked}">${svgIcon("lock",13)}${locked ? "已锁定" : "锁定"}</button>
      </div>
    </article>`;
  }).join("");
  return `<section class="station-stock" aria-label="武器货架">
    ${stockSwitch(false, "每波限购 1 把 · 同型号可双挂或强化")}
    ${offers ? `<div class="shop-offers">${offers}</div>` :
      `<div class="empty-rack"><b>${purchased ? "本波武器已购入" : "已装备所有已解锁型号"}</b><p>${purchased ? "下一波结束后可再次购入武器。" : "达到下一目标后，补给站将开放新型号。"}升级时选择改装卡强化已有武器。</p></div>`}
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
  const home = view === "home" || view === "support" || view === "tail";
  const destination = r.pendingRift ? POCKETS[r.pendingRift].name : r.route ? ROUTES[r.route].name : CHAPTERS[chapterOf(r.wave)].name;
  const slot = view === "bench" ? r.segs[g.shopSel] : undefined;
  const sale = slot?.weaponId && !slot.trial && g.armoryUsed() > 1 ? `<button class="alt sale-btn" data-act="sell">卖出武器 +${saleRefund(slot.weaponLv)} 金币</button>` : "";
  const quote = shopRerollQuote({ heat: r.heat, paidCount: r.shopRerollN, free: r.shopFreeRefresh, protocol: g.protocolMods() });
  const reroll = shopRerollButtonParts(quote);
  const body = home ? stationLinks(g) + (view === "tail" ? tailRack(g, stockSwitch("tail", "尾武专位 · 同时装备 1 件")) : view === "support" ? supportStock(g) : stockHtml(g))
    : view === "service" ? serviceHtml(g)
    : view === "fusion" ? fusionHtml(g)
    : workshopHtml(r.segs, g.shopSel, r.chips);
  return `<div class="panel shop-panel ${view === "bench" ? "workbench" : "station-" + view}">
    <div class="shop-title-row">
      <div><h2>${titles[view]}</h2>${home ? `<span class="next-zone">下一区 · ${destination}${r.pendingRift ? " · " + POCKET_GOAL[r.pendingRift] : isBossWave(r.wave) ? " · 首领战" : ""}</span>` : ""}</div>
      <div class="shop-head">
        <span>${svgIcon("gold",16)} 金币 ${r.gold}</span>
        <span class="${g.armoryFull() ? "alert" : ""}">主武器位 ${g.armoryUsed()}/${g.armorySlots()}</span>
        <span class="${g.canMountBody() ? "" : "alert"}" title="主武器与辅助装备共用蛇节。普通节可直接改装，缺节时自动补节。">蛇节占用 ${g.armoryUsed() + r.segs.filter(s => s.kind === "support").length}/${g.bodySlots()}</span>
        ${view === "home" ? `<span class="lock-count">锁定 ${r.shopLocked.filter(Boolean).length}</span>` : ""}
      </div>
    </div>
    <div class="shop-body">${body}</div>
    <div class="shop-footer">
      ${view === "home" ? `<button class="alt" data-act="rerollShop" ${g.canRerollShop() && (quote.free || quote.cost <= r.gold) ? "" : "disabled"}>${reroll.text}${reroll.showGold ? " " + svgIcon("gold", 14) + " " + reroll.cost : ""}<span class="hotkey-cap inline">R</span></button>` : ""}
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
  dialog.showModal();
}
