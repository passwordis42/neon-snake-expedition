import { CHIP_IDS, CHIPS, type ChipId } from "../config/chips";
import { RARITY } from "../config/perks";
import type { Game } from "../engine/Game";
import { chipMaterials, stackOf } from "../gameplay/chipFusion";
import { chipEffect, traitCapacity, type Grade } from "../gameplay/chipKit";
import { syncTraitLoadout } from "../gameplay/superTraits";
import type { SaveData } from "../save/migrate";
import { chipIcon } from "./chipIcons";
import { playBayMotion } from "./bayMotion";

const shortName = (id: ChipId) => CHIPS[id].name.replace(/芯片$/, "");

export function chipFusionControl(d: SaveData, id: ChipId, grade: Grade): string {
  if (!d.meta.bag || d.chipVault[id] !== grade) return "";
  const stack = stackOf(d,id);
  const counts = stack.reduce((n,k) => n+k,0) > 1
    ? '<div class="chip-link">库存 · ' + stack.flatMap((n,i) => n ? [RARITY[i].name + " × " + n] : []).join("　") + '</div>' : "";
  const options = ([2,1,0] as const).filter(tier => stack[tier] > 0).map(tier => {
    const available = chipMaterials(d,id,tier).reduce((sum,row) => sum + row.count,0);
    const label = available >= 2 ? RARITY[tier].name + " → " + RARITY[tier+1].name
      : "还缺 " + (2-available) + " 枚" + RARITY[tier].name + "芯片";
    return `<button type="button" class="chip-fuse alt" data-act="chipFuseOpen" data-arg="${id}.${tier}"
      data-grade="${tier}" ${available < 2 ? "disabled" : ""}>三合一 · ${label}</button>`;
  });
  return counts + (grade === 3 ? '<div class="chip-link">已达最高品质</div>' : "") + options.join("");
}

function fusionPanel(d: SaveData, id: ChipId, grade: Grade) {
  const next = (grade+1) as Grade;
  const spareResult = d.chipVault[id]! > grade;
  // 只需两枚，副本分别点选。优先展示不影响当前最高品质的材料。
  const items = chipMaterials(d,id,grade).sort((a,b) => Number(b.spare) - Number(a.spare))
    .flatMap(row => Array.from({length:Math.min(2,row.count)},(_,i) => {
      const spare = row.spare || row.count-i>1;
      return `<button type="button" class="alt" data-act="chipMaterial" data-arg="${row.id}.${i}" aria-pressed="false">
        ${chipIcon(row.id,26)}<span>${shortName(row.id)}<small>${spare ? "副本" : "当前最高品质"}</small></span></button>`;
    })).join("");
  return `<div class="inspect-title">${chipIcon(id,42)}<div><b>${shortName(id)}</b>
    <div class="inspect-kicker">${RARITY[grade].name} → <strong style="color:${RARITY[next].color}">${RARITY[next].name}</strong></div></div></div>
    <div class="inspect-line">${chipEffect(id,next)}</div>
    <div class="chip-fuse-note">另选两枚${RARITY[grade].name}芯片，确认后消耗。<br>${spareResult ? "产物存为副本，当前装配保持不变。" : "其他已装配的型号不会列入材料。"}</div>
    <div class="chip-materials">${items}</div>
    <div class="chip-fuse-status" role="status">已选材料 0 / 2</div>
    <button type="button" class="chip-fuse gold" data-act="chipFuseConfirm" data-arg="${id}" data-grade="${grade}" disabled>确认合成 · ${RARITY[next].name}${shortName(id)}</button>`;
}

/** 选择仅在当前详情弹窗保留，关闭即取消。暂停、悬停和替换槽位时不能执行合成。 */
export function handleChipFusion(g: Game, act: string, arg: string) {
  if (!g.inspectPinned || g.range || g.chipTarget) return;
  const lab = g.state === "menu" && document.querySelector(".lab-panel .chip-kit");
  const shop = g.state === "ui" && g.phase === "rest"
    && document.querySelector(".station-service .chip-kit") && g.run;
  const card = document.querySelector<HTMLElement>("#inspectLayer.inspect-pinned [data-inspect=chip]");
  if ((!lab && !shop) || !card) return;
  const button = Array.from(card.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"))
    .find(b => b.dataset.act === act && b.dataset.arg === arg);
  if (!button) return;
  const d = g.save.data;
  const id = arg.split(".")[0] as ChipId;
  const grade = Number(button.dataset.grade) as Grade;
  if (act === "chipFuseOpen") {
    if (!CHIP_IDS.includes(id) || ![0,1,2].includes(grade) || !stackOf(d,id)[grade]) return;
    const sheet = lab ? card.closest<HTMLElement>(".inspect-layer") : null;
    const top = sheet?.getBoundingClientRect().top;
    card.innerHTML = fusionPanel(d,id,grade);
    if (sheet && top !== undefined) {
      const delta = top - sheet.getBoundingClientRect().top;
      playBayMotion(sheet,[{transform:`translateY(${delta}px)`,opacity:.65},{transform:"none",opacity:1}],210);
    }
    card.scrollTop = 0;
    card.querySelector<HTMLButtonElement>(".chip-materials button")?.focus({preventScroll:true});
    return;
  }
  const status = card.querySelector<HTMLElement>(".chip-fuse-status");
  const confirm = card.querySelector<HTMLButtonElement>("[data-act=chipFuseConfirm]");
  if (!status || !confirm) return;
  const items = Array.from(card.querySelectorAll<HTMLButtonElement>(".chip-materials button"));
  if (act === "chipMaterial") button.ariaPressed = button.ariaPressed === "true" ? "false" : "true";
  const materials = items.filter(b => b.ariaPressed === "true").map(b => b.dataset.arg!.split(".")[0] as ChipId);
  if (act === "chipMaterial") {
    for (const b of items) b.disabled = materials.length === 2 && b.ariaPressed !== "true";
    confirm.disabled = materials.length !== 2;
    status.textContent = materials.length === 2 ? "将消耗 · " + materials.map(shortName).join("、") : "已选材料 " + materials.length + " / 2";
    return;
  }
  if (button !== confirm || ![0,1,2].includes(grade) ||
      (shop && (shop.chipInUse?.[id] !== undefined || materials.some(m => m !== id && shop.chips.includes(m))))) return;
  const spareResult = d.chipVault[id]! > grade;
  const result = g.save.upgradeChip(id,grade,materials);
  if (result !== "upgraded") {
    status.textContent = result === "unsaved" ? "保存失败，材料未扣除。请重试。" : "库存已变化，请重新选择材料。";
    return;
  }
  g.audio.confirm();
  if (shop) {
    shop.chipBag = { ...d.chipVault };
    if (id === "trait_core" && shop.chips.includes(id)) syncTraitLoadout(shop, traitCapacity(shop));
    shop.chipFinds = [...d.chipUnread];
    shop.shopUndo = null;
    g.chipTip = null;
    g.renderShop();
  } else g.showMeta("chips");
  const tile = document.querySelector<HTMLButtonElement>(`.chip-kit [data-inspect-c="${id}"]`);
  tile?.focus({preventScroll:true});
  g.showInspect("chip",id);
  document.querySelector("#inspectLayer .inspect-title")?.insertAdjacentHTML("afterend",
    `<div class="chip-fuse-status" role="status">合成成功 · ${spareResult ? "新增" + RARITY[grade+1].name + "副本" : "已升至" + RARITY[grade+1].name}</div>`);
}
